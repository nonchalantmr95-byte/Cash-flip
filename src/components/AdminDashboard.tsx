import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  DollarSign,
  Edit3,
  Eye,
  FileText,
  HelpCircle,
  Home,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  Sun,
  Trash2,
  Users,
  Wallet as WalletIcon,
  X,
  XCircle,
} from 'lucide-react';
import {
  adminAdjustWallet,
  adminBroadcastAnnouncement,
  adminDeleteTask,
  adminProcessDeposit,
  adminProcessReferral,
  adminProcessTaskSubmission,
  adminProcessWithdrawal,
  adminReplyTicket,
  adminSaveTask,
  adminSaveWebsiteSettings,
  adminSettleAirtimeToCash,
  adminToggleUserStatus,
  fetchAdminDashboardData,
  toMillis,
} from '../lib/firestoreService';
import { formatNgn } from '../lib/i18n';
import type {
  AuditLogEntry,
  DepositRequest,
  EarningTask,
  ReferralRecord,
  ServiceOrder,
  SupportTicket,
  TaskPlatform,
  TaskSubmission,
  TaskType,
  TransactionRecord,
  UserAccount,
  Wallet,
  WebsiteSettings,
  WithdrawalRequest,
} from '../types/platform';

type AdminTab =
  | 'overview'
  | 'users'
  | 'deposits'
  | 'withdrawals'
  | 'tasks'
  | 'referrals'
  | 'wallets'
  | 'tickets'
  | 'settings'
  | 'audit';

interface AdminDashboardProps {
  adminEmail: string;
  settings: WebsiteSettings;
  darkMode: boolean;
  onToggleDark: () => void;
  onBackToUser: () => void;
  onGoHome: () => void;
  onSettingsUpdated: () => Promise<void>;
  onLogout: () => Promise<void>;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  adminEmail,
  settings,
  darkMode,
  onToggleDark,
  onBackToUser,
  onGoHome,
  onSettingsUpdated,
  onLogout,
}) => {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [users, setUsers] = useState<UserAccount[]>([]);
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [deposits, setDeposits] = useState<DepositRequest[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [tasks, setTasks] = useState<EarningTask[]>([]);
  const [submissions, setSubmissions] = useState<TaskSubmission[]>([]);
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [serviceOrders, setServiceOrders] = useState<ServiceOrder[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  // Filters & Modals
  const [userQuery, setUserQuery] = useState('');
  const [inspectedUser, setInspectedUser] = useState<UserAccount | null>(null);
  const [depFilter, setDepFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('pending');
  const [previewReceipt, setPreviewReceipt] = useState<string | null>(null);
  const [witFilter, setWitFilter] = useState<'all' | 'pending' | 'approved' | 'completed' | 'rejected'>('pending');
  const [subFilter, setSubFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('pending');
  const [taskView, setTaskView] = useState<'submissions' | 'catalog'>('submissions');

  // Task Editor Modal
  const [editingTask, setEditingTask] = useState<Partial<EarningTask> | null>(null);

  // Wallet Adjustment Form
  const [adjUid, setAdjUid] = useState('');
  const [adjDir, setAdjDir] = useState<'credit' | 'debit'>('credit');
  const [adjAmount, setAdjAmount] = useState('');
  const [adjReason, setAdjReason] = useState('');

  // Support reply state
  const [replyMap, setReplyMap] = useState<Record<string, string>>({});

  // Website Settings Form
  const [formSettings, setFormSettings] = useState<WebsiteSettings>(settings);
  const [announceTitle, setAnnounceTitle] = useState('');
  const [announceMsg, setAnnounceMsg] = useState('');

  useEffect(() => {
    setFormSettings(settings);
  }, [settings]);

  const notify = (type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 5000);
  };

  const loadAll = async () => {
    setLoading(true);
    try {
      const data = await fetchAdminDashboardData();
      setUsers(data.users);
      setWallets(data.wallets);
      setDeposits(data.deposits);
      setWithdrawals(data.withdrawals);
      setTransactions(data.transactions);
      setTasks(data.tasks);
      setSubmissions(data.submissions);
      setReferrals(data.referrals);
      setServiceOrders(data.serviceOrders);
      setTickets(data.tickets);
      setAuditLogs(data.auditLogs);
      if (!adjUid && data.users.length > 0) {
        setAdjUid(data.users[0].uid);
      }
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to load admin data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const walletByUid = useMemo(() => {
    const map = new Map<string, Wallet>();
    for (const w of wallets) map.set(w.uid, w);
    return map;
  }, [wallets]);

  // Platform Stats
  const stats = useMemo(() => {
    const activeUsers = users.filter((u) => u.status === 'active').length;
    const suspendedUsers = users.filter((u) => u.status === 'suspended').length;
    const approvedDepositsSum = deposits
      .filter((d) => d.status === 'approved')
      .reduce((acc, d) => acc + d.amount, 0);
    const completedWithdrawalsSum = withdrawals
      .filter((w) => w.status === 'completed' || w.status === 'approved')
      .reduce((acc, w) => acc + w.amount, 0);
    const pendingDepositsCount = deposits.filter((d) => d.status === 'pending').length;
    const pendingWithdrawalsCount = withdrawals.filter((w) => w.status === 'pending').length;
    const totalTaskRewards = wallets.reduce((acc, w) => acc + (w.totalTaskRewards || 0), 0);
    const totalReferralRewards = wallets.reduce((acc, w) => acc + (w.referralEarnings || 0), 0);
    const pendingSubsCount = submissions.filter((s) => s.status === 'pending').length;

    return {
      totalUsers: users.length,
      activeUsers,
      suspendedUsers,
      approvedDepositsSum,
      completedWithdrawalsSum,
      pendingDepositsCount,
      pendingWithdrawalsCount,
      totalTaskRewards,
      totalReferralRewards,
      pendingSubsCount,
    };
  }, [users, wallets, deposits, withdrawals, submissions]);

  const txStatsByType = useMemo(() => {
    const counts: Record<string, { count: number; volume: number }> = {};
    for (const tx of transactions) {
      if (!counts[tx.type]) counts[tx.type] = { count: 0, volume: 0 };
      counts[tx.type].count += 1;
      counts[tx.type].volume += tx.amount;
    }
    return Object.entries(counts);
  }, [transactions]);

  const filteredUsers = useMemo(() => {
    const q = userQuery.toLowerCase().trim();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.phoneNumber.toLowerCase().includes(q) ||
        u.referralCode.toLowerCase().includes(q)
    );
  }, [users, userQuery]);

  const runAction = async (fn: () => Promise<void>, successText: string) => {
    setBusy(true);
    try {
      await fn();
      await loadAll();
      notify('success', successText);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveTaskModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTask) return;
    await runAction(async () => {
      await adminSaveTask(
        {
          id: editingTask.id,
          title: editingTask.title || 'New Social Task',
          platform: (editingTask.platform as TaskPlatform) || 'tiktok',
          taskType: (editingTask.taskType as TaskType) || 'follow',
          instructions: editingTask.instructions || '',
          rewardAmount: Number(editingTask.rewardAmount) || 500,
          socialLink: editingTask.socialLink || 'https://',
          status: editingTask.status || 'active',
        },
        adminEmail
      );
      setEditingTask(null);
    }, 'Task saved successfully.');
  };

  const handleWalletAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(adjAmount);
    if (!adjUid || !Number.isFinite(num) || num <= 0 || !adjReason.trim()) {
      notify('error', 'Select a user, enter a positive amount, and state the audit reason.');
      return;
    }
    await runAction(async () => {
      await adminAdjustWallet({
        targetUid: adjUid,
        direction: adjDir,
        amount: num,
        reason: adjReason,
        adminEmail,
      });
      setAdjAmount('');
      setAdjReason('');
    }, 'Wallet balance adjusted and logged in audit trail.');
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await runAction(async () => {
      await adminSaveWebsiteSettings(formSettings, adminEmail);
      await onSettingsUpdated();
    }, 'Website settings updated across platform.');
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!announceTitle.trim() || !announceMsg.trim()) return;
    await runAction(async () => {
      await adminBroadcastAnnouncement(
        announceTitle,
        announceMsg,
        users.map((u) => u.uid),
        adminEmail
      );
      setAnnounceTitle('');
      setAnnounceMsg('');
    }, `Announcement sent to ${users.length} users.`);
  };

  const navItems: { id: AdminTab; label: string; icon: React.ElementType; badge?: number }[] = [
    { id: 'overview', label: 'Admin Overview', icon: LayoutDashboard },
    { id: 'users', label: 'User Management', icon: Users },
    { id: 'deposits', label: 'Deposits', icon: DollarSign, badge: stats.pendingDepositsCount },
    { id: 'withdrawals', label: 'Withdrawals', icon: WalletIcon, badge: stats.pendingWithdrawalsCount },
    { id: 'tasks', label: 'Tasks & Proofs', icon: ListChecks, badge: stats.pendingSubsCount },
    { id: 'referrals', label: 'Referrals', icon: ClipboardList },
    { id: 'wallets', label: 'Wallets & Services', icon: RefreshCw },
    { id: 'tickets', label: 'Support Tickets', icon: HelpCircle, badge: tickets.filter((t) => t.status === 'open').length },
    { id: 'settings', label: 'Website Settings', icon: Settings },
    { id: 'audit', label: 'Audit Logs', icon: FileText },
  ];

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 flex">
      {/* Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col border-r border-neutral-200 dark:border-neutral-800 bg-neutral-900 text-neutral-100 shrink-0">
        <div className="h-16 px-6 flex items-center justify-between border-b border-neutral-800">
          <span className="text-base font-extrabold tracking-tight text-emerald-400">
            {settings.siteName} Admin
          </span>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-emerald-600 text-white'
                    : 'text-neutral-400 hover:bg-neutral-800 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge && item.badge > 0 ? (
                  <span className="font-mono-num text-[11px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-neutral-800 space-y-1">
          <button
            type="button"
            onClick={onBackToUser}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-neutral-300 hover:bg-neutral-800 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>User Dashboard</span>
          </button>
          <button
            type="button"
            onClick={onGoHome}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-neutral-300 hover:bg-neutral-800 cursor-pointer"
          >
            <Home className="h-4 w-4" />
            <span>Homepage</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-red-400 hover:bg-red-950/40 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
          <div className="relative w-72 bg-neutral-900 text-neutral-100 h-full p-4 z-10 flex flex-col justify-between overflow-y-auto">
            <div>
              <div className="flex items-center justify-between pb-4 mb-4 border-b border-neutral-800">
                <span className="font-extrabold text-emerald-400">{settings.siteName} Admin</span>
                <button type="button" onClick={() => setMobileOpen(false)} className="cursor-pointer">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setTab(item.id);
                        setMobileOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        tab === item.id ? 'bg-emerald-600 text-white' : 'text-neutral-300'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="h-4 w-4" />
                        {item.label}
                      </span>
                      {item.badge ? <span className="font-mono-num">{item.badge}</span> : null}
                    </button>
                  );
                })}
              </div>
            </div>
            <button type="button" onClick={onBackToUser} className="mt-4 text-xs font-semibold text-emerald-400 py-2 cursor-pointer">
              Switch to User Dashboard
            </button>
          </div>
        </div>
      )}

      {/* Main Viewport */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 border-b border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-neutral-200 dark:border-neutral-800 cursor-pointer"
              aria-label="Open admin menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="text-sm font-semibold">
              {navItems.find((n) => n.id === tab)?.label}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => void loadAll()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 dark:border-neutral-800 px-3 py-1.5 text-xs font-semibold cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={onToggleDark}
              className="p-2 rounded-lg border border-neutral-200 dark:border-neutral-800 cursor-pointer"
              aria-label="Toggle theme"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <span className="hidden sm:inline text-xs text-neutral-500">{adminEmail}</span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto space-y-6">
          {toast && (
            <div
              className={`rounded-xl border px-4 py-3 text-sm font-medium ${
                toast.type === 'success'
                  ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                  : 'border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-300'
              }`}
            >
              {toast.text}
            </div>
          )}

          {/* 1. OVERVIEW */}
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
                {[
                  { label: 'Total Registered Users', value: String(stats.totalUsers) },
                  { label: 'Active Users', value: String(stats.activeUsers) },
                  { label: 'Suspended Users', value: String(stats.suspendedUsers) },
                  { label: 'Total Deposits', value: formatNgn(stats.approvedDepositsSum) },
                  { label: 'Total Withdrawals', value: formatNgn(stats.completedWithdrawalsSum) },
                  { label: 'Pending Deposits', value: String(stats.pendingDepositsCount) },
                  { label: 'Pending Withdrawals', value: String(stats.pendingWithdrawalsCount) },
                  { label: 'Total Task Rewards', value: formatNgn(stats.totalTaskRewards) },
                  { label: 'Total Referral Rewards', value: formatNgn(stats.totalReferralRewards) },
                  { label: 'Pending Task Proofs', value: String(stats.pendingSubsCount) },
                ].map((m) => (
                  <div
                    key={m.label}
                    className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4"
                  >
                    <div className="text-xs text-neutral-500 dark:text-neutral-400">{m.label}</div>
                    <div className="text-xl font-bold font-mono-num mt-1.5">{m.value}</div>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6">
                <h2 className="text-base font-bold mb-4">Platform Transaction Statistics</h2>
                {txStatsByType.length === 0 ? (
                  <p className="text-xs text-neutral-500">No platform transactions recorded yet.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {txStatsByType.map(([type, info]) => (
                      <div key={type} className="rounded-lg border border-neutral-200 dark:border-neutral-800 p-4 text-xs">
                        <div className="capitalize font-semibold text-neutral-600 dark:text-neutral-400">
                          {type.replace(/_/g, ' ')}
                        </div>
                        <div className="text-lg font-bold font-mono-num mt-1">{formatNgn(info.volume)}</div>
                        <div className="text-neutral-500 mt-0.5 tabular-nums">{info.count} records</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 2. USER MANAGEMENT */}
          {tab === 'users' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="h-4 w-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={userQuery}
                    onChange={(e) => setUserQuery(e.target.value)}
                    placeholder="Search by name, email, phone, or referral code..."
                    className="w-full rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 pl-9 pr-4 py-2 text-xs"
                  />
                </div>
                <span className="text-xs text-neutral-500 tabular-nums">{filteredUsers.length} users</span>
              </div>

              <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-neutral-200 dark:border-neutral-800 text-neutral-500">
                    <tr>
                      <th className="py-2.5 pr-4">User</th>
                      <th className="py-2.5 pr-4">Phone & Country</th>
                      <th className="py-2.5 pr-4 text-right">Available</th>
                      <th className="py-2.5 pr-4">Status</th>
                      <th className="py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                    {filteredUsers.map((u) => {
                      const w = walletByUid.get(u.uid);
                      return (
                        <tr key={u.uid}>
                          <td className="py-3 pr-4">
                            <div className="font-semibold">{u.fullName}</div>
                            <div className="text-neutral-500">{u.email} · {u.referralCode}</div>
                          </td>
                          <td className="py-3 pr-4">
                            <div>{u.phoneNumber}</div>
                            <div className="text-neutral-500">{u.countryCode} ({u.currency})</div>
                          </td>
                          <td className="py-3 pr-4 text-right font-mono-num font-bold">
                            {formatNgn(w?.availableBalance || 0)}
                          </td>
                          <td className="py-3 pr-4 capitalize font-semibold">
                            <span className={u.status === 'active' ? 'text-emerald-600' : 'text-red-600'}>
                              {u.status}
                            </span>
                          </td>
                          <td className="py-3 text-right space-x-2 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setInspectedUser(u)}
                              className="rounded border border-neutral-200 dark:border-neutral-700 px-2.5 py-1 text-xs font-semibold cursor-pointer"
                            >
                              Profile
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void runAction(
                                  () =>
                                    adminToggleUserStatus(
                                      u.uid,
                                      u.status === 'active' ? 'suspended' : 'active',
                                      adminEmail
                                    ),
                                  `Account ${u.status === 'active' ? 'suspended' : 'activated'}.`
                                )
                              }
                              className={`rounded px-2.5 py-1 text-xs font-semibold text-white cursor-pointer ${
                                u.status === 'active' ? 'bg-red-600 hover:bg-red-700' : 'bg-emerald-600 hover:bg-emerald-700'
                              }`}
                            >
                              {u.status === 'active' ? 'Suspend' : 'Activate'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 3. DEPOSIT MANAGEMENT */}
          {tab === 'deposits' && (
            <div className="space-y-4">
              <div className="flex gap-1 p-1 bg-neutral-200/70 dark:bg-neutral-900 rounded-lg w-fit">
                {(['pending', 'approved', 'rejected', 'all'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setDepFilter(f)}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-md capitalize cursor-pointer ${
                      depFilter === f ? 'bg-white dark:bg-neutral-800 shadow-sm' : 'text-neutral-500'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>

              <div className="space-y-3">
                {deposits
                  .filter((d) => depFilter === 'all' || d.status === depFilter)
                  .map((d) => (
                    <div
                      key={d.id}
                      className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div className="space-y-1 text-xs">
                        <div className="flex items-center gap-3">
                          <span className="text-sm font-bold">{d.userName}</span>
                          <span className="font-mono-num font-bold text-emerald-600 text-base">
                            {formatNgn(d.amount)}
                          </span>
                          <span className="capitalize font-semibold text-neutral-500">{d.status}</span>
                        </div>
                        <div className="text-neutral-500">
                          {d.userEmail} · Sender: {d.senderName} · Ref: <span className="font-mono">{d.paymentReference}</span>
                        </div>
                        <div className="text-neutral-400">
                          Destination: {d.bankName} {d.accountNumber} ({d.accountName})
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setPreviewReceipt(d.receiptData)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 px-3 py-2 text-xs font-semibold cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Inspect Receipt
                        </button>
                        {d.status === 'pending' && (
                          <>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void runAction(
                                  () =>
                                    adminProcessDeposit({
                                      depositId: d.id,
                                      decision: 'approved',
                                      adminNote: 'Verified PalmPay payment receipt.',
                                      adminEmail,
                                    }),
                                  `Approved ₦${d.amount.toLocaleString()} deposit.`
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Approve & Credit
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void runAction(
                                  () =>
                                    adminProcessDeposit({
                                      depositId: d.id,
                                      decision: 'rejected',
                                      adminNote: 'Transfer reference not found on bank statement.',
                                      adminEmail,
                                    }),
                                  'Deposit rejected.'
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-red-600 hover:bg-red-700 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Reject
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                {deposits.filter((d) => depFilter === 'all' || d.status === depFilter).length === 0 && (
                  <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-8 text-center text-xs text-neutral-500">
                    No deposits in this filter.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 4. WITHDRAWAL MANAGEMENT */}
          {tab === 'withdrawals' && (
            <div className="space-y-4">
              <div className="flex gap-1 p-1 bg-neutral-200/70 dark:bg-neutral-900 rounded-lg w-fit">
                {(['pending', 'approved', 'completed', 'rejected', 'all'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setWitFilter(f)}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-md capitalize cursor-pointer ${
                      witFilter === f ? 'bg-white dark:bg-neutral-800 shadow-sm' : 'text-neutral-500'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>

              <div className="space-y-3">
                {withdrawals
                  .filter((w) => witFilter === 'all' || w.status === witFilter)
                  .map((w) => (
                    <div
                      key={w.id}
                      className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div className="space-y-1 text-xs">
                        <div className="flex items-center gap-3">
                          <span className="text-sm font-bold">{w.userName}</span>
                          <span className="font-mono-num font-bold text-base">{formatNgn(w.amount)}</span>
                          <span className="capitalize font-semibold text-neutral-500">{w.status}</span>
                        </div>
                        <div className="font-semibold text-neutral-700 dark:text-neutral-300">
                          {w.bankName} · <span className="font-mono">{w.accountNumber}</span> · {w.accountName}
                        </div>
                        <div className="text-neutral-500">{w.userEmail}</div>
                      </div>

                      <div className="flex flex-wrap gap-2 shrink-0">
                        {w.status === 'pending' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void runAction(
                                () =>
                                  adminProcessWithdrawal({
                                    withdrawalId: w.id,
                                    decision: 'approved',
                                    adminNote: 'Queued for bank transfer.',
                                    adminEmail,
                                  }),
                                'Withdrawal approved.'
                              )
                            }
                            className="rounded-lg border border-emerald-600 text-emerald-700 dark:text-emerald-400 px-3 py-2 text-xs font-semibold cursor-pointer"
                          >
                            Approve
                          </button>
                        )}
                        {(w.status === 'pending' || w.status === 'approved') && (
                          <>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void runAction(
                                  () =>
                                    adminProcessWithdrawal({
                                      withdrawalId: w.id,
                                      decision: 'completed',
                                      adminNote: 'Bank payout completed.',
                                      adminEmail,
                                    }),
                                  'Marked withdrawal payment as completed.'
                                )
                              }
                              className="rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                            >
                              Mark Paid
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void runAction(
                                  () =>
                                    adminProcessWithdrawal({
                                      withdrawalId: w.id,
                                      decision: 'rejected',
                                      adminNote: 'Bank verification failed; funds returned to available balance.',
                                      adminEmail,
                                    }),
                                  'Withdrawal rejected and refunded to wallet.'
                                )
                              }
                              className="rounded-lg bg-red-600 hover:bg-red-700 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                            >
                              Reject & Refund
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* 5. TASK MANAGEMENT & PROOF REVIEW */}
          {tab === 'tasks' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex gap-1 p-1 bg-neutral-200/70 dark:bg-neutral-900 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setTaskView('submissions')}
                    className={`px-4 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                      taskView === 'submissions' ? 'bg-white dark:bg-neutral-800 shadow-sm' : 'text-neutral-500'
                    }`}
                  >
                    Submitted Proofs ({submissions.filter((s) => s.status === 'pending').length} pending)
                  </button>
                  <button
                    type="button"
                    onClick={() => setTaskView('catalog')}
                    className={`px-4 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                      taskView === 'catalog' ? 'bg-white dark:bg-neutral-800 shadow-sm' : 'text-neutral-500'
                    }`}
                  >
                    Manage Tasks ({tasks.length})
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setEditingTask({
                      title: '',
                      platform: 'tiktok',
                      taskType: 'follow',
                      instructions: '',
                      rewardAmount: settings.tiktokFollowReward,
                      socialLink: 'https://',
                      status: 'active',
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  Create New Task
                </button>
              </div>

              {taskView === 'submissions' ? (
                <div className="space-y-4">
                  <div className="flex gap-1 p-1 bg-neutral-200/70 dark:bg-neutral-900 rounded-lg w-fit">
                    {(['pending', 'approved', 'rejected', 'all'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setSubFilter(f)}
                        className={`px-3 py-1 text-xs font-semibold rounded-md capitalize cursor-pointer ${
                          subFilter === f ? 'bg-white dark:bg-neutral-800 shadow-sm' : 'text-neutral-500'
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>

                  {submissions
                    .filter((s) => subFilter === 'all' || s.status === subFilter)
                    .map((s) => (
                      <div
                        key={s.id}
                        className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                      >
                        <div className="space-y-1 text-xs">
                          <div className="flex items-center gap-3">
                            <span className="text-sm font-bold">{s.taskTitle}</span>
                            <span className="font-mono-num font-bold text-emerald-600">{formatNgn(s.rewardAmount)}</span>
                            <span className="capitalize font-semibold text-neutral-500">{s.status}</span>
                          </div>
                          <div>
                            User: <strong>{s.userName}</strong> ({s.userEmail}) · Handle: <span className="font-mono">{s.proofHandle}</span>
                          </div>
                          <div className="text-neutral-500">Note: {s.proofNote}</div>
                        </div>

                        <div className="flex flex-wrap gap-2 shrink-0">
                          {s.proofImage && (
                            <button
                              type="button"
                              onClick={() => setPreviewReceipt(s.proofImage!)}
                              className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 dark:border-neutral-700 px-3 py-2 text-xs font-semibold cursor-pointer"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              View Screenshot
                            </button>
                          )}
                          {s.status === 'pending' && (
                            <>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void runAction(
                                    () =>
                                      adminProcessTaskSubmission({
                                        submissionId: s.id,
                                        decision: 'approved',
                                        adminNote: 'Verified completion.',
                                        adminEmail,
                                      }),
                                    `Approved & credited ₦${s.rewardAmount.toLocaleString()}.`
                                  )
                                }
                                className="rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                              >
                                Approve & Credit
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void runAction(
                                    () =>
                                      adminProcessTaskSubmission({
                                        submissionId: s.id,
                                        decision: 'rejected',
                                        adminNote: 'Proof did not match task requirements.',
                                        adminEmail,
                                      }),
                                    'Submission rejected.'
                                  )
                                }
                                className="rounded-lg bg-red-600 hover:bg-red-700 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                              >
                                Reject
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {tasks.map((task) => (
                    <div
                      key={task.id}
                      className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-1.5 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="capitalize font-semibold text-neutral-500">
                            {task.platform} · {task.taskType} · {task.status}
                          </span>
                          <span className="font-mono-num font-bold text-emerald-600 text-sm">
                            {formatNgn(task.rewardAmount)}
                          </span>
                        </div>
                        <div className="text-sm font-bold text-neutral-900 dark:text-white">{task.title}</div>
                        <p className="text-neutral-500">{task.instructions}</p>
                        <div className="text-neutral-400 truncate">{task.socialLink}</div>
                      </div>
                      <div className="flex items-center justify-between pt-3 border-t border-neutral-100 dark:border-neutral-800 text-xs">
                        <span className="text-neutral-500 tabular-nums">{task.completionCount || 0} completions</span>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingTask(task)}
                            className="inline-flex items-center gap-1 rounded border border-neutral-200 dark:border-neutral-700 px-2.5 py-1 font-semibold cursor-pointer"
                          >
                            <Edit3 className="h-3 w-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void runAction(() => adminDeleteTask(task.id, adminEmail), 'Task deleted.')
                            }
                            className="inline-flex items-center gap-1 rounded bg-red-600 text-white px-2.5 py-1 font-semibold cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 6. REFERRAL MANAGEMENT */}
          {tab === 'referrals' && (
            <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6 overflow-x-auto">
              <h2 className="text-base font-bold mb-4">Referral Records & Fraud Investigation</h2>
              {referrals.length === 0 ? (
                <p className="text-xs text-neutral-500">No referral records yet.</p>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-neutral-200 dark:border-neutral-800 text-neutral-500">
                    <tr>
                      <th className="py-2.5 pr-4">Referrer</th>
                      <th className="py-2.5 pr-4">Invited User</th>
                      <th className="py-2.5 pr-4">Eligibility</th>
                      <th className="py-2.5 pr-4">Status</th>
                      <th className="py-2.5 pr-4 text-right">Bonus</th>
                      <th className="py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                    {referrals.map((r) => (
                      <tr key={r.id}>
                        <td className="py-3 pr-4 font-semibold">{r.referrerName}</td>
                        <td className="py-3 pr-4">
                          <div>{r.referredName}</div>
                          <div className="text-neutral-500">{r.referredEmail}</div>
                        </td>
                        <td className="py-3 pr-4">{r.eligibilityMet ? 'Met' : 'Pending'}</td>
                        <td className="py-3 pr-4 capitalize font-semibold">{r.status}</td>
                        <td className="py-3 pr-4 text-right font-mono-num font-bold">{formatNgn(r.rewardAmount)}</td>
                        <td className="py-3 text-right space-x-2 whitespace-nowrap">
                          {r.status !== 'credited' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void runAction(
                                  () =>
                                    adminProcessReferral({
                                      referralId: r.id,
                                      action: 'credited',
                                      reason: 'Verified legitimate referral.',
                                      adminEmail,
                                    }),
                                  'Referral reward credited.'
                                )
                              }
                              className="rounded bg-emerald-600 text-white px-2.5 py-1 font-semibold cursor-pointer"
                            >
                              Credit
                            </button>
                          )}
                          {r.status !== 'flagged' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void runAction(
                                  () =>
                                    adminProcessReferral({
                                      referralId: r.id,
                                      action: 'flagged',
                                      reason: 'Flagged for suspicious duplicate activity.',
                                      adminEmail,
                                    }),
                                  'Referral flagged.'
                                )
                              }
                              className="rounded bg-amber-600 text-white px-2.5 py-1 font-semibold cursor-pointer"
                            >
                              Flag
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* 7. WALLET MANAGEMENT & AIRTIME SETTLEMENT */}
          {tab === 'wallets' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6">
                <h2 className="text-base font-bold mb-2">Audited Wallet Adjustment</h2>
                <p className="text-xs text-neutral-500 mb-4">
                  Correct verified transaction discrepancies. Every adjustment writes an immutable transaction and audit log entry.
                </p>
                <form onSubmit={handleWalletAdjust} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Select User</label>
                    <select
                      value={adjUid}
                      onChange={(e) => setAdjUid(e.target.value)}
                      className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-xs"
                    >
                      {users.map((u) => (
                        <option key={u.uid} value={u.uid}>
                          {u.fullName} ({u.email}) — {formatNgn(walletByUid.get(u.uid)?.availableBalance || 0)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold mb-1.5">Action</label>
                      <select
                        value={adjDir}
                        onChange={(e) => setAdjDir(e.target.value as 'credit' | 'debit')}
                        className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-xs"
                      >
                        <option value="credit">Credit (+)</option>
                        <option value="debit">Debit (-)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1.5">Amount (NGN)</label>
                      <input
                        type="number"
                        min={1}
                        required
                        value={adjAmount}
                        onChange={(e) => setAdjAmount(e.target.value)}
                        className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-xs font-mono-num"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Audit Reason</label>
                    <input
                      type="text"
                      required
                      value={adjReason}
                      onChange={(e) => setAdjReason(e.target.value)}
                      placeholder="e.g. Verified bank reversal correction"
                      className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full rounded-lg bg-emerald-600 hover:bg-emerald-700 py-2.5 text-xs font-semibold text-white cursor-pointer"
                  >
                    Apply Audited Adjustment
                  </button>
                </form>
              </div>

              <div className="lg:col-span-7 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6">
                <h2 className="text-base font-bold mb-4">Pending Airtime-to-Cash Conversions</h2>
                {serviceOrders.filter((o) => o.serviceType === 'airtime_to_cash' && o.status === 'pending').length === 0 ? (
                  <p className="text-xs text-neutral-500">No pending airtime conversions.</p>
                ) : (
                  <div className="space-y-3">
                    {serviceOrders
                      .filter((o) => o.serviceType === 'airtime_to_cash' && o.status === 'pending')
                      .map((o) => (
                        <div key={o.id} className="rounded-lg border border-neutral-200 dark:border-neutral-800 p-4 flex items-center justify-between gap-4 text-xs">
                          <div>
                            <div className="font-bold">{o.provider} · {o.recipient}</div>
                            <div className="text-neutral-500">{o.userEmail} · Credit: {formatNgn(o.payableAmount)}</div>
                          </div>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void runAction(
                                  () => adminSettleAirtimeToCash({ orderId: o.id, decision: 'completed', adminEmail }),
                                  'Airtime conversion credited.'
                                )
                              }
                              className="rounded bg-emerald-600 text-white px-3 py-1.5 font-semibold cursor-pointer"
                            >
                              Credit Wallet
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void runAction(
                                  () => adminSettleAirtimeToCash({ orderId: o.id, decision: 'failed', adminEmail }),
                                  'Order marked failed.'
                                )
                              }
                              className="rounded bg-red-600 text-white px-3 py-1.5 font-semibold cursor-pointer"
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 8. SUPPORT TICKETS */}
          {tab === 'tickets' && (
            <div className="space-y-4">
              {tickets.length === 0 ? (
                <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-8 text-center text-xs text-neutral-500">
                  No support tickets yet.
                </div>
              ) : (
                tickets.map((tk) => (
                  <div key={tk.id} className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5 space-y-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-sm font-bold">{tk.subject}</span>
                        <span className="ml-2 text-neutral-500">by {tk.userName} ({tk.userEmail})</span>
                      </div>
                      <span className="capitalize font-bold text-emerald-600">{tk.status.replace('_', ' ')}</span>
                    </div>
                    <p className="text-neutral-600 dark:text-neutral-300">{tk.message}</p>
                    <div className="flex flex-col sm:flex-row gap-2 pt-2">
                      <input
                        type="text"
                        value={replyMap[tk.id] ?? tk.adminReply ?? ''}
                        onChange={(e) => setReplyMap((prev) => ({ ...prev, [tk.id]: e.target.value }))}
                        placeholder="Type admin response..."
                        className="flex-1 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-xs"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void runAction(
                            () =>
                              adminReplyTicket({
                                ticketId: tk.id,
                                userId: tk.userId,
                                status: 'resolved',
                                adminReply: replyMap[tk.id] || 'Resolved by support.',
                                adminEmail,
                              }),
                            'Ticket reply sent and marked resolved.'
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-4 py-2 font-semibold text-white cursor-pointer"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        Reply & Resolve
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* 9. WEBSITE SETTINGS & ANNOUNCEMENTS */}
          {tab === 'settings' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={handleSaveSettings}
                className="lg:col-span-8 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6 space-y-5"
              >
                <h2 className="text-base font-bold">Platform Identity, Limits & Rewards</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Website Name</label>
                    <input
                      type="text"
                      required
                      value={formSettings.siteName}
                      onChange={(e) => setFormSettings({ ...formSettings, siteName: e.target.value })}
                      className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3.5 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Website Logo URL (Optional)</label>
                    <input
                      type="text"
                      value={formSettings.logoUrl || ''}
                      onChange={(e) => setFormSettings({ ...formSettings, logoUrl: e.target.value })}
                      placeholder="https://..."
                      className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3.5 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Primary Brand Color</label>
                    <input
                      type="color"
                      value={formSettings.primaryColor}
                      onChange={(e) => setFormSettings({ ...formSettings, primaryColor: e.target.value })}
                      className="h-10 w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 p-1"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Accent Color</label>
                    <input
                      type="color"
                      value={formSettings.accentColor}
                      onChange={(e) => setFormSettings({ ...formSettings, accentColor: e.target.value })}
                      className="h-10 w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 p-1"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Minimum Withdrawal (NGN)</label>
                    <input
                      type="number"
                      min={0}
                      value={formSettings.minWithdrawal}
                      onChange={(e) => setFormSettings({ ...formSettings, minWithdrawal: Number(e.target.value) })}
                      className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3.5 py-2 text-sm font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Qualifying Deposit Requirement (NGN)</label>
                    <input
                      type="number"
                      min={0}
                      value={formSettings.minQualifyingDeposit}
                      onChange={(e) =>
                        setFormSettings({ ...formSettings, minQualifyingDeposit: Number(e.target.value) })
                      }
                      className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3.5 py-2 text-sm font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Referral Reward (NGN)</label>
                    <input
                      type="number"
                      min={0}
                      value={formSettings.referralReward}
                      onChange={(e) => setFormSettings({ ...formSettings, referralReward: Number(e.target.value) })}
                      className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3.5 py-2 text-sm font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">WhatsApp Support Number</label>
                    <input
                      type="text"
                      value={formSettings.whatsappNumber || ''}
                      onChange={(e) => setFormSettings({ ...formSettings, whatsappNumber: e.target.value })}
                      className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3.5 py-2 text-sm font-mono"
                    />
                  </div>
                </div>

                <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800">
                  <h3 className="text-xs font-bold mb-3">Default Task Rewards (NGN)</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    {[
                      { k: 'tiktokFollowReward', label: 'TikTok Follow' },
                      { k: 'tiktokLikeReward', label: 'TikTok Like' },
                      { k: 'instagramFollowReward', label: 'IG Follow' },
                      { k: 'instagramLikeReward', label: 'IG Like' },
                      { k: 'facebookFollowReward', label: 'FB Follow' },
                      { k: 'facebookLikeReward', label: 'FB Like' },
                      { k: 'otherFollowReward', label: 'Other Follow' },
                    ].map((field) => (
                      <div key={field.k}>
                        <label className="block font-medium mb-1">{field.label}</label>
                        <input
                          type="number"
                          value={Number(formSettings[field.k as keyof WebsiteSettings] ?? 0)}
                          onChange={(e) =>
                            setFormSettings({ ...formSettings, [field.k]: Number(e.target.value) })
                          }
                          className="w-full rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2.5 py-1.5 font-mono-num"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800">
                  <label className="block text-xs font-semibold mb-1.5">Sitewide Announcement Banner</label>
                  <input
                    type="text"
                    value={formSettings.announcementBanner || ''}
                    onChange={(e) => setFormSettings({ ...formSettings, announcementBanner: e.target.value })}
                    className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3.5 py-2 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-emerald-600 hover:bg-emerald-700 px-6 py-2.5 text-sm font-semibold text-white cursor-pointer"
                >
                  Save Website Settings
                </button>
              </form>

              <form
                onSubmit={handleBroadcast}
                className="lg:col-span-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6 space-y-4 h-fit"
              >
                <h2 className="text-base font-bold">Send Broadcast Notification</h2>
                <p className="text-xs text-neutral-500">
                  Notify all registered users immediately inside their notification feed.
                </p>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Title</label>
                  <input
                    type="text"
                    required
                    value={announceTitle}
                    onChange={(e) => setAnnounceTitle(e.target.value)}
                    placeholder="New High-Reward Tasks Live"
                    className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Message</label>
                  <textarea
                    rows={4}
                    required
                    value={announceMsg}
                    onChange={(e) => setAnnounceMsg(e.target.value)}
                    placeholder="Write your announcement..."
                    className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-lg bg-neutral-900 dark:bg-emerald-600 py-2.5 text-xs font-semibold text-white cursor-pointer"
                >
                  Send to {users.length} Users
                </button>
              </form>
            </div>
          )}

          {/* 10. AUDIT LOGS */}
          {tab === 'audit' && (
            <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6 overflow-x-auto">
              <h2 className="text-base font-bold mb-4">Admin Audit Logs</h2>
              {auditLogs.length === 0 ? (
                <p className="text-xs text-neutral-500">No audit entries yet.</p>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-neutral-200 dark:border-neutral-800 text-neutral-500">
                    <tr>
                      <th className="py-2 pr-4">Time</th>
                      <th className="py-2 pr-4">Admin</th>
                      <th className="py-2 pr-4">Action</th>
                      <th className="py-2">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                    {auditLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="py-2.5 pr-4 text-neutral-500 whitespace-nowrap">
                          {toMillis(log.createdAt) ? new Date(toMillis(log.createdAt)).toLocaleString() : 'Now'}
                        </td>
                        <td className="py-2.5 pr-4">{log.adminEmail}</td>
                        <td className="py-2.5 pr-4 font-mono font-semibold">{log.action}</td>
                        <td className="py-2.5 text-neutral-600 dark:text-neutral-400">{log.details}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Receipt / Proof Image Lightbox */}
      {previewReceipt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setPreviewReceipt(null)}
        >
          <div className="max-w-2xl w-full rounded-2xl bg-white dark:bg-neutral-900 p-4 space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center">
              <span className="text-sm font-bold">Uploaded Verification Image</span>
              <button type="button" onClick={() => setPreviewReceipt(null)} className="cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <img src={previewReceipt} alt="Verification attachment" className="w-full max-h-[75vh] object-contain rounded-lg" />
          </div>
        </div>
      )}

      {/* User Profile Inspector Modal */}
      {inspectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="max-w-2xl w-full rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-6 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold">{inspectedUser.fullName}</h3>
              <button type="button" onClick={() => setInspectedUser(null)} className="cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs bg-neutral-50 dark:bg-neutral-950 p-4 rounded-xl border border-neutral-200 dark:border-neutral-800">
              <div><span className="text-neutral-500">Email:</span> {inspectedUser.email}</div>
              <div><span className="text-neutral-500">Phone:</span> {inspectedUser.phoneNumber}</div>
              <div><span className="text-neutral-500">Available:</span> {formatNgn(walletByUid.get(inspectedUser.uid)?.availableBalance || 0)}</div>
              <div><span className="text-neutral-500">Total Deposits:</span> {formatNgn(walletByUid.get(inspectedUser.uid)?.totalDeposits || 0)}</div>
              <div><span className="text-neutral-500">Earnings:</span> {formatNgn(walletByUid.get(inspectedUser.uid)?.totalEarnings || 0)}</div>
              <div><span className="text-neutral-500">Status:</span> {inspectedUser.status}</div>
            </div>
            <h4 className="text-xs font-bold">Recent Transactions</h4>
            <div className="divide-y divide-neutral-100 dark:divide-neutral-800 text-xs">
              {transactions
                .filter((tx) => tx.userId === inspectedUser.uid)
                .slice(0, 10)
                .map((tx) => (
                  <div key={tx.id} className="py-2 flex justify-between">
                    <span>{tx.title} ({tx.status})</span>
                    <span className="font-mono-num font-bold">
                      {tx.direction === 'credit' ? '+' : '-'}{formatNgn(tx.amount)}
                    </span>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Task Editor Modal */}
      {editingTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="max-w-lg w-full rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-6 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold">{editingTask.id ? 'Edit Task' : 'Create Earning Task'}</h3>
              <button type="button" onClick={() => setEditingTask(null)} className="cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveTaskModal} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Task Title</label>
                <input
                  type="text"
                  required
                  value={editingTask.title || ''}
                  onChange={(e) => setEditingTask({ ...editingTask, title: e.target.value })}
                  className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Platform</label>
                  <select
                    value={editingTask.platform || 'tiktok'}
                    onChange={(e) => setEditingTask({ ...editingTask, platform: e.target.value as TaskPlatform })}
                    className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2.5 py-2"
                  >
                    <option value="tiktok">TikTok</option>
                    <option value="instagram">Instagram</option>
                    <option value="facebook">Facebook</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Type</label>
                  <select
                    value={editingTask.taskType || 'follow'}
                    onChange={(e) => setEditingTask({ ...editingTask, taskType: e.target.value as TaskType })}
                    className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2.5 py-2"
                  >
                    <option value="follow">Follow</option>
                    <option value="like">Like</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Reward (NGN)</label>
                  <input
                    type="number"
                    min={50}
                    required
                    value={editingTask.rewardAmount ?? 500}
                    onChange={(e) => setEditingTask({ ...editingTask, rewardAmount: Number(e.target.value) })}
                    className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2.5 py-2 font-mono-num"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Social Media Link</label>
                <input
                  type="url"
                  required
                  value={editingTask.socialLink || ''}
                  onChange={(e) => setEditingTask({ ...editingTask, socialLink: e.target.value })}
                  className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Instructions</label>
                <textarea
                  rows={3}
                  required
                  value={editingTask.instructions || ''}
                  onChange={(e) => setEditingTask({ ...editingTask, instructions: e.target.value })}
                  className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Status</label>
                <select
                  value={editingTask.status || 'active'}
                  onChange={(e) => setEditingTask({ ...editingTask, status: e.target.value as 'active' | 'paused' })}
                  className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2"
                >
                  <option value="active">Active</option>
                  <option value="paused">Paused</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingTask(null)}
                  className="rounded-lg border border-neutral-200 dark:border-neutral-700 px-4 py-2 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-emerald-600 hover:bg-emerald-700 px-5 py-2 font-semibold text-white cursor-pointer"
                >
                  Save Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
