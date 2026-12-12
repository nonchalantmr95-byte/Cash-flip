import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Bell,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  Gift,
  HelpCircle,
  History,
  Home,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  MessageCircle,
  Moon,
  RefreshCw,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sun,
  Tv,
  Upload,
  Users,
  Wallet as WalletIcon,
  Wifi,
  X,
  Zap,
} from 'lucide-react';
import {
  CABLE_PROVIDERS,
  compressImageToDataUrl,
  DATA_PLANS,
  ELECTRICITY_PROVIDERS,
  FAQ_ITEMS,
  GIFT_CARD_CATALOG,
  NIGERIAN_BANKS,
  TELECOM_PROVIDERS,
} from '../lib/constants';
import {
  createServiceOrder,
  createSupportTicket,
  markNotificationRead,
  submitDepositRequest,
  submitTaskProof,
  submitWithdrawalRequest,
  toMillis,
  updateUserPreferences,
} from '../lib/firestoreService';
import { COUNTRIES, formatMoney, formatNgn, LANGUAGES, TRANSLATIONS } from '../lib/i18n';
import type {
  DepositRequest,
  EarningTask,
  LanguageCode,
  NotificationItem,
  ReferralRecord,
  ServiceCategory,
  ServiceOrder,
  SupportTicket,
  TaskSubmission,
  TransactionRecord,
  UserAccount,
  Wallet,
  WebsiteSettings,
  WithdrawalRequest,
} from '../types/platform';

type DashboardTab =
  | 'overview'
  | 'tasks'
  | 'wallet'
  | 'services'
  | 'referrals'
  | 'transactions'
  | 'support';

interface UserDashboardProps {
  user: UserAccount;
  wallet: Wallet;
  settings: WebsiteSettings;
  tasks: EarningTask[];
  deposits: DepositRequest[];
  withdrawals: WithdrawalRequest[];
  transactions: TransactionRecord[];
  submissions: TaskSubmission[];
  referrals: ReferralRecord[];
  serviceOrders: ServiceOrder[];
  notifications: NotificationItem[];
  tickets: SupportTicket[];
  isAdmin: boolean;
  darkMode: boolean;
  onToggleDark: () => void;
  onRefresh: () => Promise<void>;
  onGoHome: () => void;
  onOpenAdmin: () => void;
  onLogout: () => Promise<void>;
  onPreferencesChanged: (countryCode: string, language: LanguageCode) => void;
}

export const UserDashboard: React.FC<UserDashboardProps> = ({
  user,
  wallet,
  settings,
  tasks,
  deposits,
  withdrawals,
  transactions,
  submissions,
  referrals,
  serviceOrders,
  notifications,
  tickets,
  isAdmin,
  darkMode,
  onToggleDark,
  onRefresh,
  onGoHome,
  onOpenAdmin,
  onLogout,
  onPreferencesChanged,
}) => {
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [walletMode, setWalletMode] = useState<'deposit' | 'withdraw'>('deposit');
  const [serviceTab, setServiceTab] = useState<ServiceCategory>('airtime');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [showNotifPanel, setShowNotifPanel] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // Task Proof Modal
  const [selectedTask, setSelectedTask] = useState<EarningTask | null>(null);
  const [taskPlatformFilter, setTaskPlatformFilter] = useState<'all' | 'tiktok' | 'instagram' | 'facebook' | 'other'>('all');
  const [proofHandle, setProofHandle] = useState('');
  const [proofNote, setProofNote] = useState('');
  const [proofImage, setProofImage] = useState('');

  // Deposit Form
  const [depAmount, setDepAmount] = useState('1000');
  const [depSender, setDepSender] = useState(user.fullName);
  const [depRef, setDepRef] = useState('');
  const [depReceipt, setDepReceipt] = useState('');
  const [copiedAccount, setCopiedAccount] = useState(false);

  // Withdraw Form
  const [witAmount, setWitAmount] = useState('');
  const [witBank, setWitBank] = useState(NIGERIAN_BANKS[0]);
  const [witAcctNum, setWitAcctNum] = useState('');
  const [witAcctName, setWitAcctName] = useState(user.fullName);

  // Service Form
  const countryCode = user.countryCode || 'NG';
  const language = (user.language as LanguageCode) || 'en';
  const t = TRANSLATIONS[language] ?? TRANSLATIONS.en;
  const currentCountry = COUNTRIES.find((c) => c.code === countryCode) ?? COUNTRIES[0];
  const localProviders = TELECOM_PROVIDERS[countryCode] ?? TELECOM_PROVIDERS.NG;

  const [srvProvider, setSrvProvider] = useState(localProviders[0]);
  const [srvRecipient, setSrvRecipient] = useState(user.phoneNumber || '');
  const [srvAmount, setSrvAmount] = useState('500');
  const [srvPlanId, setSrvPlanId] = useState('');
  const [latestOrder, setLatestOrder] = useState<ServiceOrder | null>(null);

  // Referrals
  const [copiedRef, setCopiedRef] = useState(false);

  // Transactions filter
  const [txFilter, setTxFilter] = useState('all');
  const [txSearch, setTxSearch] = useState('');

  // Support & Profile
  const [tktSubject, setTktSubject] = useState('');
  const [tktCategory, setTktCategory] = useState('Deposit / Withdrawal');
  const [tktMessage, setTktMessage] = useState('');
  const [prefName, setPrefName] = useState(user.fullName);
  const [prefPhone, setPrefPhone] = useState(user.phoneNumber);
  const [prefCountry, setPrefCountry] = useState(countryCode);
  const [prefLang, setPrefLang] = useState<LanguageCode>(language);

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const completedTasksCount = submissions.filter((s) => s.status === 'approved').length;
  const pendingTasksCount = submissions.filter((s) => s.status === 'pending').length;

  const submissionByTaskId = useMemo(() => {
    const map = new Map<string, TaskSubmission>();
    for (const s of submissions) {
      map.set(s.taskId, s);
    }
    return map;
  }, [submissions]);

  const referralUrl = `${window.location.origin}/?ref=${user.referralCode}`;
  const successfulReferrals = referrals.filter((r) => r.status === 'credited').length;
  const pendingReferrals = referrals.filter((r) => r.status === 'pending').length;

  const showMsg = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 6000);
  };

  const handleCopy = async (text: string, which: 'acct' | 'ref') => {
    try {
      await navigator.clipboard.writeText(text);
      if (which === 'acct') {
        setCopiedAccount(true);
        setTimeout(() => setCopiedAccount(false), 2000);
      } else {
        setCopiedRef(true);
        setTimeout(() => setCopiedRef(false), 2000);
      }
    } catch {
      showMsg('error', 'Could not copy to clipboard.');
    }
  };

  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (val: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file);
      setter(compressed);
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Image upload failed.');
    }
  };

  const handleSubmitTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTask) return;
    if (user.status === 'suspended') {
      showMsg('error', 'Your account is currently suspended. Contact support.');
      return;
    }
    setBusy(true);
    try {
      await submitTaskProof({
        user,
        task: selectedTask,
        proofHandle,
        proofNote,
        proofImage: proofImage || undefined,
      });
      setSelectedTask(null);
      setProofHandle('');
      setProofNote('');
      setProofImage('');
      await onRefresh();
      showMsg('success', 'Task proof submitted! Reward will be credited once verified by an admin.');
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Failed to submit proof.');
    } finally {
      setBusy(false);
    }
  };

  const handleDepositSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(depAmount);
    if (!Number.isFinite(num) || num <= 0) {
      showMsg('error', 'Enter a valid deposit amount.');
      return;
    }
    if (!depReceipt) {
      showMsg('error', 'Please upload your payment receipt screenshot.');
      return;
    }
    if (!depRef.trim()) {
      showMsg('error', 'Enter your bank transfer reference or session ID.');
      return;
    }
    setBusy(true);
    try {
      await submitDepositRequest({
        user,
        amount: num,
        senderName: depSender,
        paymentReference: depRef,
        receiptData: depReceipt,
        settings,
      });
      setDepRef('');
      setDepReceipt('');
      await onRefresh();
      showMsg('success', 'Deposit submitted! An admin will verify your receipt before crediting your wallet.');
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Failed to submit deposit.');
    } finally {
      setBusy(false);
    }
  };

  const handleWithdrawSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const num = Number(witAmount);
    if (!Number.isFinite(num) || num < settings.minWithdrawal) {
      showMsg('error', `Minimum withdrawal is ₦${settings.minWithdrawal.toLocaleString()}.`);
      return;
    }
    if (num > wallet.availableBalance) {
      showMsg('error', 'You cannot withdraw more than your available wallet balance.');
      return;
    }
    if (!wallet.isWithdrawalEligible) {
      showMsg(
        'error',
        `You must complete at least ₦${settings.minQualifyingDeposit.toLocaleString()} in verified deposits before withdrawing.`
      );
      return;
    }
    if (witAcctNum.trim().length < 6) {
      showMsg('error', 'Enter a valid bank account number.');
      return;
    }

    setBusy(true);
    try {
      await submitWithdrawalRequest({
        user,
        amount: num,
        bankName: witBank,
        accountNumber: witAcctNum,
        accountName: witAcctName,
      });
      setWitAmount('');
      await onRefresh();
      showMsg('success', 'Withdrawal request submitted and queued for admin payout approval.');
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Withdrawal failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleServicePurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentCountry.supportedServices.includes(serviceTab)) {
      showMsg('error', `This service is not active in ${currentCountry.name}. Switch to Nigeria (NG) to use local Nigerian providers.`);
      return;
    }

    let provider = srvProvider;
    let planName = 'Instant Top-Up';
    let amount = Number(srvAmount) || 0;
    let payableAmount = amount;

    if (serviceTab === 'data') {
      const plans = DATA_PLANS[srvProvider] ?? DATA_PLANS['MTN Nigeria'];
      const chosen = plans.find((p) => p.id === srvPlanId) ?? plans[0];
      planName = chosen.label;
      amount = chosen.price;
      payableAmount = chosen.price;
    } else if (serviceTab === 'airtime_to_cash') {
      if (amount < 500) {
        showMsg('error', 'Minimum airtime conversion is ₦500.');
        return;
      }
      planName = 'Airtime-to-Cash (82% Payout Rate)';
      payableAmount = Math.round(amount * 0.82);
    } else if (serviceTab === 'electricity') {
      provider = ELECTRICITY_PROVIDERS.includes(srvProvider) ? srvProvider : ELECTRICITY_PROVIDERS[0];
      if (amount < 500) {
        showMsg('error', 'Minimum electricity payment is ₦500.');
        return;
      }
      planName = 'Prepaid Meter Token';
    } else if (serviceTab === 'cable_tv') {
      const cabProv = CABLE_PROVIDERS[srvProvider] ? srvProvider : 'DStv';
      provider = cabProv;
      const bouquets = CABLE_PROVIDERS[cabProv];
      const chosen = bouquets.find((b) => b.id === srvPlanId) ?? bouquets[0];
      planName = chosen.label;
      amount = chosen.price;
      payableAmount = chosen.price;
    } else if (serviceTab === 'gift_card') {
      const gc = GIFT_CARD_CATALOG.find((g) => g.provider === srvProvider) ?? GIFT_CARD_CATALOG[0];
      provider = gc.provider;
      const denom = gc.denominations.includes(Number(srvAmount)) ? Number(srvAmount) : gc.denominations[0];
      planName = `${gc.provider} (₦${denom.toLocaleString()} Value)`;
      amount = denom;
      payableAmount = denom;
    }

    if (serviceTab !== 'airtime_to_cash' && payableAmount > wallet.availableBalance) {
      showMsg('error', 'Insufficient wallet balance. Please fund your wallet first.');
      return;
    }

    setBusy(true);
    try {
      const order = await createServiceOrder({
        user,
        serviceType: serviceTab,
        provider,
        recipient: srvRecipient,
        planName,
        amount,
        payableAmount,
        countryCode,
        currency: currentCountry.currency,
      });
      setLatestOrder(order);
      await onRefresh();
      showMsg(
        'success',
        serviceTab === 'airtime_to_cash'
          ? `Airtime conversion order (${order.reference}) submitted for verification!`
          : `${provider} order completed! Reference: ${order.reference}`
      );
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Service request failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSupportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tktSubject.trim() || !tktMessage.trim()) return;
    setBusy(true);
    try {
      await createSupportTicket({
        user,
        subject: tktSubject,
        category: tktCategory,
        message: tktMessage,
      });
      setTktSubject('');
      setTktMessage('');
      await onRefresh();
      showMsg('success', 'Support ticket opened. Our team will respond shortly.');
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Failed to open ticket.');
    } finally {
      setBusy(false);
    }
  };

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosenCountry = COUNTRIES.find((c) => c.code === prefCountry) ?? COUNTRIES[0];
    setBusy(true);
    try {
      await updateUserPreferences(user.uid, {
        fullName: prefName.trim(),
        phoneNumber: prefPhone.trim(),
        countryCode: prefCountry,
        currency: chosenCountry.currency,
        language: prefLang,
      });
      onPreferencesChanged(prefCountry, prefLang);
      await onRefresh();
      showMsg('success', 'Account preferences updated.');
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Failed to save preferences.');
    } finally {
      setBusy(false);
    }
  };

  const filteredTx = transactions.filter((tx) => {
    const matchesType = txFilter === 'all' || tx.type === txFilter;
    const q = txSearch.toLowerCase().trim();
    const matchesSearch =
      !q ||
      tx.title.toLowerCase().includes(q) ||
      tx.reference.toLowerCase().includes(q) ||
      tx.description.toLowerCase().includes(q);
    return matchesType && matchesSearch;
  });

  const navItems: { id: DashboardTab; label: string; icon: React.ElementType }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'tasks', label: t.earnMoney, icon: ListChecks },
    { id: 'wallet', label: 'Wallet & Payouts', icon: WalletIcon },
    { id: 'services', label: 'Digital Services', icon: Smartphone },
    { id: 'referrals', label: t.referrals, icon: Users },
    { id: 'transactions', label: t.transactions, icon: History },
    { id: 'support', label: 'Support & Settings', icon: HelpCircle },
  ];

  const whatsappUrl = `https://wa.me/${(settings.whatsappNumber || '2347013282319').replace(/\D/g, '')}?text=${encodeURIComponent(`Hello ${settings.siteName} Support, my account email is ${user.email}.`)}`;

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col border-r border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shrink-0">
        <div className="h-16 px-6 flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800">
          <button
            type="button"
            onClick={onGoHome}
            className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-neutral-900 dark:text-white cursor-pointer"
          >
            {settings.logoUrl ? (
              <img src={settings.logoUrl} alt={settings.siteName} referrerPolicy="no-referrer" className="h-6 w-6 rounded object-cover" />
            ) : null}
            <span>{settings.siteName}</span>
          </button>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-emerald-600 text-white'
                    : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}

          {isAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer mt-4 border border-emerald-200 dark:border-emerald-900"
            >
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>{t.adminPanel}</span>
            </button>
          )}
        </nav>

        <div className="p-4 border-t border-neutral-200 dark:border-neutral-800 space-y-2">
          <button
            type="button"
            onClick={onGoHome}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
          >
            <Home className="h-4 w-4" />
            <span>Homepage</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>{t.logout}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileNavOpen(false)} />
          <div className="relative w-72 max-w-[85vw] bg-white dark:bg-neutral-900 h-full p-5 flex flex-col justify-between z-10 border-r border-neutral-200 dark:border-neutral-800">
            <div>
              <div className="flex items-center justify-between mb-6">
                <span className="text-lg font-extrabold">{settings.siteName}</span>
                <button type="button" onClick={() => setMobileNavOpen(false)} className="p-1.5 cursor-pointer">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setMobileNavOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
                        activeTab === item.id
                          ? 'bg-emerald-600 text-white'
                          : 'text-neutral-700 dark:text-neutral-300'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
                {isAdmin && (
                  <button
                    type="button"
                    onClick={onOpenAdmin}
                    className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-semibold text-emerald-600 mt-3 cursor-pointer"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    <span>{t.adminPanel}</span>
                  </button>
                )}
              </nav>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="flex items-center gap-2 text-sm font-medium text-red-600 py-2 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span>{t.logout}</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Workspace Header */}
        <header className="h-16 border-b border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-neutral-200 dark:border-neutral-800 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="truncate text-sm font-medium text-neutral-500 dark:text-neutral-400">
              <span>{settings.siteName}</span>
              <span className="mx-2">/</span>
              <span className="text-neutral-900 dark:text-white font-semibold capitalize">
                {navItems.find((n) => n.id === activeTab)?.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline text-xs font-medium text-neutral-500 dark:text-neutral-400">
              {currentCountry.flag} {currentCountry.currency}
            </span>
            <button
              type="button"
              onClick={onToggleDark}
              className="p-2 rounded-lg border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
              aria-label="Toggle theme"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowNotifPanel((v) => !v)}
                className="relative p-2 rounded-lg border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 h-4 min-w-4 px-1 rounded-full bg-emerald-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {showNotifPanel && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-lg z-40 p-4 max-h-96 overflow-y-auto">
                  <div className="flex items-center justify-between pb-3 mb-3 border-b border-neutral-200 dark:border-neutral-800">
                    <span className="text-sm font-bold">Notifications</span>
                    <button type="button" onClick={() => setShowNotifPanel(false)} className="text-xs text-neutral-500 cursor-pointer">
                      Close
                    </button>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="text-xs text-neutral-500 py-4 text-center">No notifications yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {notifications.map((n) => (
                        <div
                          key={n.id}
                          onClick={() => !n.isRead && void markNotificationRead(n.id).then(onRefresh)}
                          className={`p-3 rounded-lg border text-xs cursor-pointer transition-colors ${
                            n.isRead
                              ? 'border-neutral-100 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/30'
                              : 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/30'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 font-semibold text-neutral-900 dark:text-white mb-1">
                            <span>{n.title}</span>
                            {!n.isRead && <span className="text-[10px] text-emerald-700 dark:text-emerald-400">New</span>}
                          </div>
                          <p className="text-neutral-600 dark:text-neutral-400">{n.message}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="hidden md:flex flex-col text-right">
              <span className="text-xs font-semibold text-neutral-900 dark:text-white truncate max-w-[140px]">
                {user.fullName}
              </span>
              <span className="text-[11px] text-neutral-500 truncate max-w-[140px]">{user.email}</span>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto space-y-6">
          {/* Suspension warning */}
          {user.status === 'suspended' && (
            <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-4 flex items-center gap-3 text-sm text-red-700 dark:text-red-300">
              <ShieldAlert className="h-5 w-5 shrink-0" />
              <span>Your account has been suspended by an administrator. Please open a support ticket for review.</span>
            </div>
          )}

          {/* Announcement banner */}
          {settings.announcementBanner && (
            <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-4 py-3 text-xs text-neutral-700 dark:text-neutral-300 flex items-center justify-between gap-4">
              <span>{settings.announcementBanner}</span>
            </div>
          )}

          {/* Global Toast */}
          {feedback && (
            <div
              className={`rounded-xl border px-4 py-3 text-sm font-medium ${
                feedback.type === 'success'
                  ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                  : 'border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-300'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-8">
              {/* Primary Balance + 8 Metrics */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-5 rounded-2xl bg-neutral-900 text-white p-6 sm:p-7 flex flex-col justify-between border border-neutral-800">
                  <div>
                    <div className="flex items-center justify-between text-xs text-neutral-400 mb-2">
                      <span>{t.availableBalance}</span>
                      <span className="font-mono">{user.referralCode}</span>
                    </div>
                    <div className="text-3xl sm:text-4xl font-extrabold font-mono-num text-white mb-2">
                      {formatMoney(wallet.availableBalance, countryCode)}
                    </div>
                    {countryCode !== 'NG' && (
                      <div className="text-xs text-neutral-400 font-mono-num">
                        Base Ledger: {formatNgn(wallet.availableBalance)}
                      </div>
                    )}
                  </div>

                  <div className="mt-6 pt-5 border-t border-neutral-800 flex items-center justify-between text-xs">
                    <div>
                      <span className="text-neutral-400 block">{t.pendingBalance}</span>
                      <span className="font-mono-num font-bold text-amber-400 text-sm">
                        {formatMoney(wallet.pendingBalance, countryCode)}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-neutral-400 block">Withdrawal Status</span>
                      <span className={`font-semibold ${wallet.isWithdrawalEligible ? 'text-emerald-400' : 'text-amber-300'}`}>
                        {wallet.isWithdrawalEligible
                          ? 'Eligible'
                          : `Deposit ₦${Math.max(0, settings.minQualifyingDeposit - wallet.qualifyingDepositTotal).toLocaleString()} more`}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-4">
                  {[
                    { label: t.totalEarnings, val: formatMoney(wallet.totalEarnings, countryCode) },
                    { label: t.referralEarnings, val: formatMoney(wallet.referralEarnings, countryCode) },
                    { label: t.completedTasks, val: String(completedTasksCount) },
                    { label: t.pendingTasks, val: String(pendingTasksCount) },
                    { label: t.totalDeposits, val: formatMoney(wallet.totalDeposits, countryCode) },
                    { label: t.totalWithdrawals, val: formatMoney(wallet.totalWithdrawals, countryCode) },
                  ].map((stat) => (
                    <div
                      key={stat.label}
                      className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 flex flex-col justify-between"
                    >
                      <span className="text-xs text-neutral-500 dark:text-neutral-400">{stat.label}</span>
                      <span className="text-xl font-bold font-mono-num text-neutral-900 dark:text-white mt-2">
                        {stat.val}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Quick Action Buttons */}
              <div>
                <h2 className="text-sm font-bold text-neutral-900 dark:text-white mb-3">Quick Actions</h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
                  {[
                    {
                      label: t.deposit,
                      icon: ArrowDownLeft,
                      onClick: () => { setWalletMode('deposit'); setActiveTab('wallet'); },
                    },
                    {
                      label: t.withdraw,
                      icon: ArrowUpRight,
                      onClick: () => { setWalletMode('withdraw'); setActiveTab('wallet'); },
                    },
                    {
                      label: t.earnMoney,
                      icon: ListChecks,
                      onClick: () => setActiveTab('tasks'),
                    },
                    {
                      label: t.buyAirtime,
                      icon: Smartphone,
                      onClick: () => { setServiceTab('airtime'); setActiveTab('services'); },
                    },
                    {
                      label: t.buyData,
                      icon: Wifi,
                      onClick: () => { setServiceTab('data'); setActiveTab('services'); },
                    },
                    {
                      label: t.convertAirtime,
                      icon: RefreshCw,
                      onClick: () => { setServiceTab('airtime_to_cash'); setActiveTab('services'); },
                    },
                    {
                      label: t.referrals,
                      icon: Users,
                      onClick: () => setActiveTab('referrals'),
                    },
                    {
                      label: t.transactions,
                      icon: History,
                      onClick: () => setActiveTab('transactions'),
                    },
                  ].map((btn) => {
                    const Icon = btn.icon;
                    return (
                      <button
                        key={btn.label}
                        type="button"
                        onClick={btn.onClick}
                        className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:border-emerald-600 dark:hover:border-emerald-500 p-3.5 flex flex-col items-center justify-center gap-2 text-center transition-colors cursor-pointer"
                      >
                        <Icon className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                        <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 whitespace-nowrap">
                          {btn.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Recent Transactions */}
              <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-base font-bold">Recent Activity</h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('transactions')}
                    className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    View all
                  </button>
                </div>
                {transactions.length === 0 ? (
                  <div className="text-center py-8 text-xs text-neutral-500">
                    No transactions recorded yet. Complete a task or fund your wallet to get started.
                  </div>
                ) : (
                  <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
                    {transactions.slice(0, 6).map((tx) => (
                      <div key={tx.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                        <div className="min-w-0">
                          <div className="font-semibold text-neutral-900 dark:text-white truncate">{tx.title}</div>
                          <div className="text-xs text-neutral-500 truncate">
                            {tx.reference} · {tx.status}
                          </div>
                        </div>
                        <div
                          className={`font-mono-num font-bold shrink-0 ${
                            tx.direction === 'credit'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-neutral-900 dark:text-neutral-200'
                          }`}
                        >
                          {tx.direction === 'credit' ? '+' : '-'}
                          {formatNgn(tx.amount)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: EARNING TASKS */}
          {activeTab === 'tasks' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-xl font-bold">Social Media Earning Tasks</h1>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                    Follow accounts or like posts, then submit accurate proof. Rewards are credited after admin verification.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1 p-1 bg-neutral-200/70 dark:bg-neutral-900 rounded-lg">
                  {(['all', 'tiktok', 'instagram', 'facebook', 'other'] as const).map((plat) => (
                    <button
                      key={plat}
                      type="button"
                      onClick={() => setTaskPlatformFilter(plat)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md capitalize cursor-pointer ${
                        taskPlatformFilter === plat
                          ? 'bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white shadow-sm'
                          : 'text-neutral-600 dark:text-neutral-400'
                      }`}
                    >
                      {plat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {tasks
                  .filter((task) => task.status === 'active' && (taskPlatformFilter === 'all' || task.platform === taskPlatformFilter))
                  .map((task) => {
                    const sub = submissionByTaskId.get(task.id);
                    return (
                      <div
                        key={task.id}
                        className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5 flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center justify-between text-xs mb-3">
                            <span className="capitalize font-semibold text-neutral-600 dark:text-neutral-300">
                              {task.platform} · {task.taskType}
                            </span>
                            <span className="font-mono-num font-bold text-emerald-700 dark:text-emerald-400 text-sm">
                              {formatNgn(task.rewardAmount)}
                            </span>
                          </div>
                          <h3 className="text-base font-bold text-neutral-900 dark:text-white mb-2">
                            {task.title}
                          </h3>
                          <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed mb-4">
                            {task.instructions}
                          </p>
                        </div>

                        <div className="pt-4 border-t border-neutral-100 dark:border-neutral-800 space-y-3">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-neutral-500">Task Status</span>
                            <span
                              className={`font-semibold capitalize ${
                                sub?.status === 'approved'
                                  ? 'text-emerald-600'
                                  : sub?.status === 'rejected'
                                    ? 'text-red-600'
                                    : sub?.status === 'pending'
                                      ? 'text-amber-600'
                                      : 'text-neutral-700 dark:text-neutral-300'
                              }`}
                            >
                              {sub ? `Submission ${sub.status}` : 'Available'}
                            </span>
                          </div>
                          {sub?.adminNote && (
                            <p className="text-[11px] text-neutral-500">Admin note: {sub.adminNote}</p>
                          )}
                          <div className="flex items-center justify-between gap-2">
                            <a
                              href={task.socialLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-semibold text-neutral-700 dark:text-neutral-300 hover:text-emerald-600"
                            >
                              Open Link
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                            <button
                              type="button"
                              disabled={Boolean(sub)}
                              onClick={() => setSelectedTask(task)}
                              className={`rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                                sub
                                  ? 'bg-neutral-100 dark:bg-neutral-800 text-neutral-400 cursor-not-allowed'
                                  : 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
                              }`}
                            >
                              {sub ? 'Submitted' : t.submitProof}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* TAB 3: WALLET, DEPOSIT & WITHDRAWAL */}
          {activeTab === 'wallet' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-xl font-bold">Wallet, Deposits & Withdrawals</h1>
                  <p className="text-xs text-neutral-500 mt-1">
                    Available: <span className="font-mono-num font-bold text-neutral-900 dark:text-white">{formatNgn(wallet.availableBalance)}</span> · Pending: <span className="font-mono-num font-bold text-amber-600">{formatNgn(wallet.pendingBalance)}</span>
                  </p>
                </div>
                <div className="flex items-center gap-1 p-1 bg-neutral-200/70 dark:bg-neutral-900 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setWalletMode('deposit')}
                    className={`px-4 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                      walletMode === 'deposit' ? 'bg-white dark:bg-neutral-800 shadow-sm' : 'text-neutral-500'
                    }`}
                  >
                    Deposit Funds
                  </button>
                  <button
                    type="button"
                    onClick={() => setWalletMode('withdraw')}
                    className={`px-4 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                      walletMode === 'withdraw' ? 'bg-white dark:bg-neutral-800 shadow-sm' : 'text-neutral-500'
                    }`}
                  >
                    Withdraw Funds
                  </button>
                </div>
              </div>

              {walletMode === 'deposit' ? (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-5 space-y-5">
                    <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 p-5 text-xs space-y-2">
                      <div className="font-bold text-emerald-900 dark:text-emerald-300 text-sm">
                        Deposit Eligibility Notice
                      </div>
                      <p className="text-emerald-800 dark:text-emerald-200 leading-relaxed">
                        Users must complete a minimum verified qualifying deposit of <strong>₦{settings.minQualifyingDeposit.toLocaleString()}</strong> before becoming eligible for bank withdrawals. Transfers are verified manually—receipts do not auto-credit wallets.
                      </p>
                    </div>

                    <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6 space-y-4">
                      <h2 className="text-base font-bold">Official Payment Account</h2>
                      <div className="space-y-3 text-sm">
                        <div className="flex justify-between py-2 border-b border-neutral-100 dark:border-neutral-800">
                          <span className="text-neutral-500">Bank</span>
                          <span className="font-bold">{settings.depositBank}</span>
                        </div>
                        <div className="flex justify-between items-center py-2 border-b border-neutral-100 dark:border-neutral-800">
                          <span className="text-neutral-500">Account Number</span>
                          <div className="flex items-center gap-2">
                            <span className="font-mono-num font-bold text-base">{settings.depositAccountNumber}</span>
                            <button
                              type="button"
                              onClick={() => void handleCopy(settings.depositAccountNumber, 'acct')}
                              className="p-1.5 rounded-md border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                              aria-label="Copy account number"
                            >
                              {copiedAccount ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                            </button>
                          </div>
                        </div>
                        <div className="flex justify-between py-2">
                          <span className="text-neutral-500">Account Name</span>
                          <span className="font-bold">{settings.depositAccountName}</span>
                        </div>
                      </div>
                      <ol className="text-xs text-neutral-600 dark:text-neutral-400 space-y-1.5 list-decimal list-inside pt-2">
                        <li>Transfer your deposit amount to the PalmPay account above.</li>
                        <li>Take a clear screenshot of the successful transfer receipt.</li>
                        <li>Submit the form with your sender name, reference, and receipt.</li>
                      </ol>
                    </div>
                  </div>

                  <div className="lg:col-span-7 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6">
                    <h2 className="text-base font-bold mb-4">Submit Deposit Proof</h2>
                    <form onSubmit={handleDepositSubmit} className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold mb-1.5">Amount Transferred (NGN)</label>
                          <input
                            type="number"
                            min={100}
                            required
                            value={depAmount}
                            onChange={(e) => setDepAmount(e.target.value)}
                            className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3.5 py-2.5 text-sm font-mono-num"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold mb-1.5">Sender Account Name</label>
                          <input
                            type="text"
                            required
                            value={depSender}
                            onChange={(e) => setDepSender(e.target.value)}
                            className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3.5 py-2.5 text-sm"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold mb-1.5">Transaction Reference / Session ID</label>
                        <input
                          type="text"
                          required
                          value={depRef}
                          onChange={(e) => setDepRef(e.target.value)}
                          placeholder="e.g. PALM-90283716"
                          className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3.5 py-2.5 text-sm font-mono"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold mb-1.5">Upload Payment Receipt</label>
                        <label className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-neutral-300 dark:border-neutral-700 p-5 cursor-pointer hover:border-emerald-600 transition-colors text-xs text-neutral-600 dark:text-neutral-400">
                          <Upload className="h-4 w-4" />
                          <span>{depReceipt ? 'Receipt attached (click to replace)' : 'Choose receipt image (PNG/JPG)'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => void handleFileUpload(e, setDepReceipt)}
                            className="hidden"
                          />
                        </label>
                        {depReceipt && (
                          <img src={depReceipt} alt="Receipt preview" className="mt-3 max-h-40 rounded-lg border border-neutral-200 dark:border-neutral-800 object-contain" />
                        )}
                      </div>

                      <button
                        type="submit"
                        disabled={busy}
                        className="rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 px-5 py-2.5 text-sm font-semibold text-white cursor-pointer"
                      >
                        {busy ? 'Submitting...' : 'Submit Deposit Request'}
                      </button>
                    </form>
                  </div>

                  {/* Deposit History */}
                  <div className="lg:col-span-12 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6">
                    <h3 className="text-base font-bold mb-4">Deposit History</h3>
                    {deposits.length === 0 ? (
                      <p className="text-xs text-neutral-500">No deposits submitted yet.</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-neutral-200 dark:border-neutral-800 text-neutral-500">
                            <tr>
                              <th className="py-2.5 pr-4">Reference</th>
                              <th className="py-2.5 pr-4">Sender</th>
                              <th className="py-2.5 pr-4 text-right">Amount</th>
                              <th className="py-2.5 pr-4">Status</th>
                              <th className="py-2.5">Note</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                            {deposits.map((d) => (
                              <tr key={d.id}>
                                <td className="py-3 pr-4 font-mono">{d.paymentReference}</td>
                                <td className="py-3 pr-4">{d.senderName}</td>
                                <td className="py-3 pr-4 text-right font-mono-num font-bold">{formatNgn(d.amount)}</td>
                                <td className="py-3 pr-4 capitalize font-semibold">
                                  <span className={d.status === 'approved' ? 'text-emerald-600' : d.status === 'rejected' ? 'text-red-600' : 'text-amber-600'}>
                                    {d.status}
                                  </span>
                                </td>
                                <td className="py-3 text-neutral-500">{d.adminNote || '—'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-5 space-y-4">
                    <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6 space-y-4">
                      <h2 className="text-base font-bold">Withdrawal Eligibility</h2>
                      <div className="space-y-2.5 text-xs">
                        <div className="flex justify-between">
                          <span className="text-neutral-500">Available Balance</span>
                          <span className="font-mono-num font-bold">{formatNgn(wallet.availableBalance)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-neutral-500">Minimum Withdrawal</span>
                          <span className="font-mono-num font-bold">{formatNgn(settings.minWithdrawal)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-neutral-500">Qualifying Deposits</span>
                          <span className="font-mono-num font-bold">
                            {formatNgn(wallet.qualifyingDepositTotal)} / {formatNgn(settings.minQualifyingDeposit)}
                          </span>
                        </div>
                        <div className="flex justify-between pt-2 border-t border-neutral-100 dark:border-neutral-800">
                          <span className="text-neutral-500">Account Status</span>
                          <span className={`font-bold ${wallet.isWithdrawalEligible ? 'text-emerald-600' : 'text-amber-600'}`}>
                            {wallet.isWithdrawalEligible ? 'Eligible for Withdrawal' : 'Deposit Required'}
                          </span>
                        </div>
                      </div>
                      {!wallet.isWithdrawalEligible && (
                        <button
                          type="button"
                          onClick={() => setWalletMode('deposit')}
                          className="w-full rounded-lg border border-emerald-600 text-emerald-700 dark:text-emerald-400 py-2 text-xs font-semibold cursor-pointer"
                        >
                          Make Qualifying Deposit (₦{settings.minQualifyingDeposit.toLocaleString()})
                        </button>
                      )}
                    </div>

                    <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5 grid grid-cols-3 gap-3 text-center">
                      <div>
                        <div className="text-[11px] text-neutral-500">Pending</div>
                        <div className="text-base font-bold font-mono-num text-amber-600">
                          {withdrawals.filter((w) => w.status === 'pending').length}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-neutral-500">Approved / Paid</div>
                        <div className="text-base font-bold font-mono-num text-emerald-600">
                          {withdrawals.filter((w) => w.status === 'approved' || w.status === 'completed').length}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-neutral-500">Rejected</div>
                        <div className="text-base font-bold font-mono-num text-red-600">
                          {withdrawals.filter((w) => w.status === 'rejected').length}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-7 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6">
                    <h2 className="text-base font-bold mb-4">Request Bank Transfer Payout</h2>
                    <form onSubmit={handleWithdrawSubmit} className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold mb-1.5">
                            Amount (Min ₦{settings.minWithdrawal.toLocaleString()})
                          </label>
                          <input
                            type="number"
                            min={settings.minWithdrawal}
                            max={wallet.availableBalance}
                            required
                            value={witAmount}
                            onChange={(e) => setWitAmount(e.target.value)}
                            placeholder="1000"
                            className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3.5 py-2.5 text-sm font-mono-num"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold mb-1.5">Bank Name</label>
                          <select
                            value={witBank}
                            onChange={(e) => setWitBank(e.target.value)}
                            className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3.5 py-2.5 text-sm"
                          >
                            {NIGERIAN_BANKS.map((b) => (
                              <option key={b} value={b}>{b}</option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold mb-1.5">Account Number</label>
                          <input
                            type="text"
                            required
                            maxLength={12}
                            value={witAcctNum}
                            onChange={(e) => setWitAcctNum(e.target.value)}
                            placeholder="0123456789"
                            className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3.5 py-2.5 text-sm font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold mb-1.5">Account Name</label>
                          <input
                            type="text"
                            required
                            value={witAcctName}
                            onChange={(e) => setWitAcctName(e.target.value)}
                            className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3.5 py-2.5 text-sm"
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={busy || !wallet.isWithdrawalEligible}
                        className="rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 px-5 py-2.5 text-sm font-semibold text-white cursor-pointer"
                      >
                        {busy ? 'Processing...' : 'Submit Withdrawal Request'}
                      </button>
                    </form>
                  </div>

                  {/* Withdrawal History */}
                  <div className="lg:col-span-12 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6">
                    <h3 className="text-base font-bold mb-4">Withdrawal History</h3>
                    {withdrawals.length === 0 ? (
                      <p className="text-xs text-neutral-500">No withdrawals requested yet.</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-neutral-200 dark:border-neutral-800 text-neutral-500">
                            <tr>
                              <th className="py-2.5 pr-4">Bank & Account</th>
                              <th className="py-2.5 pr-4 text-right">Amount</th>
                              <th className="py-2.5 pr-4">Status</th>
                              <th className="py-2.5">Note</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                            {withdrawals.map((w) => (
                              <tr key={w.id}>
                                <td className="py-3 pr-4">
                                  <div className="font-semibold">{w.bankName}</div>
                                  <div className="text-neutral-500 font-mono">{w.accountNumber} · {w.accountName}</div>
                                </td>
                                <td className="py-3 pr-4 text-right font-mono-num font-bold">{formatNgn(w.amount)}</td>
                                <td className="py-3 pr-4 capitalize font-semibold">
                                  <span
                                    className={
                                      w.status === 'completed' || w.status === 'approved'
                                        ? 'text-emerald-600'
                                        : w.status === 'rejected'
                                          ? 'text-red-600'
                                          : 'text-amber-600'
                                    }
                                  >
                                    {w.status}
                                  </span>
                                </td>
                                <td className="py-3 text-neutral-500">{w.adminNote || '—'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: DIGITAL SERVICES */}
          {activeTab === 'services' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-xl font-bold">Digital Utility & Airtime Flip Services</h1>
                  <p className="text-xs text-neutral-500 mt-1">
                    Active region: {currentCountry.flag} {currentCountry.name} · {currentCountry.providerNote}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5 p-1 bg-neutral-200/70 dark:bg-neutral-900 rounded-lg w-fit">
                {(
                  [
                    { id: 'airtime', label: 'Buy Airtime', icon: Smartphone },
                    { id: 'data', label: 'Buy Data', icon: Wifi },
                    { id: 'airtime_to_cash', label: 'Airtime-to-Cash', icon: RefreshCw },
                    { id: 'electricity', label: 'Electricity', icon: Zap },
                    { id: 'cable_tv', label: 'Cable TV', icon: Tv },
                    { id: 'gift_card', label: 'Gift Cards', icon: Gift },
                  ] as const
                ).map((s) => {
                  const Icon = s.icon;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setServiceTab(s.id);
                        setLatestOrder(null);
                        if (s.id === 'electricity') setSrvProvider(ELECTRICITY_PROVIDERS[0]);
                        else if (s.id === 'cable_tv') setSrvProvider('DStv');
                        else if (s.id === 'gift_card') setSrvProvider(GIFT_CARD_CATALOG[0].provider);
                        else setSrvProvider(localProviders[0]);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap ${
                        serviceTab === s.id
                          ? 'bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white shadow-sm'
                          : 'text-neutral-600 dark:text-neutral-400'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{s.label}</span>
                    </button>
                  );
                })}
              </div>

              {!currentCountry.supportedServices.includes(serviceTab) ? (
                <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 p-6 text-sm space-y-3">
                  <div className="font-bold text-amber-900 dark:text-amber-300">
                    Service Not Active in {currentCountry.name}
                  </div>
                  <p className="text-xs text-amber-800 dark:text-amber-200">
                    Local financial providers for {serviceTab.replace('_', ' ')} are currently active in Nigeria (NG). Switch your account region to Nigeria in Support & Settings or use Gift Cards.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6">
                    <form onSubmit={handleServicePurchase} className="space-y-4">
                      <div>
                        <label className="block text-xs font-semibold mb-1.5">Provider / Network</label>
                        <select
                          value={srvProvider}
                          onChange={(e) => setSrvProvider(e.target.value)}
                          className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3.5 py-2.5 text-sm"
                        >
                          {(serviceTab === 'electricity'
                            ? ELECTRICITY_PROVIDERS
                            : serviceTab === 'cable_tv'
                              ? Object.keys(CABLE_PROVIDERS)
                              : serviceTab === 'gift_card'
                                ? GIFT_CARD_CATALOG.map((g) => g.provider)
                                : localProviders
                          ).map((p) => (
                            <option key={p} value={p}>{p}</option>
                          ))}
                        </select>
                      </div>

                      {serviceTab === 'data' && (
                        <div>
                          <label className="block text-xs font-semibold mb-1.5">Select Data Bundle</label>
                          <select
                            value={srvPlanId}
                            onChange={(e) => setSrvPlanId(e.target.value)}
                            className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3.5 py-2.5 text-sm"
                          >
                            {(DATA_PLANS[srvProvider] ?? DATA_PLANS['MTN Nigeria']).map((plan) => (
                              <option key={plan.id} value={plan.id}>
                                {plan.label} — ₦{plan.price.toLocaleString()}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      {serviceTab === 'cable_tv' && (
                        <div>
                          <label className="block text-xs font-semibold mb-1.5">Select Bouquet</label>
                          <select
                            value={srvPlanId}
                            onChange={(e) => setSrvPlanId(e.target.value)}
                            className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3.5 py-2.5 text-sm"
                          >
                            {(CABLE_PROVIDERS[srvProvider] ?? CABLE_PROVIDERS.DStv).map((b) => (
                              <option key={b.id} value={b.id}>
                                {b.label} — ₦{b.price.toLocaleString()}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      {serviceTab === 'gift_card' && (
                        <div>
                          <label className="block text-xs font-semibold mb-1.5">Voucher Denomination (NGN)</label>
                          <select
                            value={srvAmount}
                            onChange={(e) => setSrvAmount(e.target.value)}
                            className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3.5 py-2.5 text-sm font-mono-num"
                          >
                            {(GIFT_CARD_CATALOG.find((g) => g.provider === srvProvider) ?? GIFT_CARD_CATALOG[0]).denominations.map((d) => (
                              <option key={d} value={d}>₦{d.toLocaleString()}</option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div>
                        <label className="block text-xs font-semibold mb-1.5">
                          {serviceTab === 'electricity'
                            ? 'Prepaid Meter Number'
                            : serviceTab === 'cable_tv'
                              ? 'Smartcard / IUC Number'
                              : serviceTab === 'gift_card'
                                ? 'Delivery Email Address'
                                : serviceTab === 'airtime_to_cash'
                                  ? 'Sender Phone Number'
                                  : 'Recipient Phone Number'}
                        </label>
                        <input
                          type="text"
                          required
                          value={srvRecipient}
                          onChange={(e) => setSrvRecipient(e.target.value)}
                          placeholder={serviceTab === 'gift_card' ? user.email : '08012345678'}
                          className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3.5 py-2.5 text-sm font-mono"
                        />
                      </div>

                      {(serviceTab === 'airtime' || serviceTab === 'airtime_to_cash' || serviceTab === 'electricity') && (
                        <div>
                          <label className="block text-xs font-semibold mb-1.5">Amount (NGN)</label>
                          <input
                            type="number"
                            min={100}
                            required
                            value={srvAmount}
                            onChange={(e) => setSrvAmount(e.target.value)}
                            className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3.5 py-2.5 text-sm font-mono-num"
                          />
                        </div>
                      )}

                      {serviceTab === 'airtime_to_cash' && (
                        <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-3.5 text-xs space-y-1">
                          <div>Conversion Rate: <strong>82%</strong></div>
                          <div>
                            Estimated Wallet Credit:{' '}
                            <strong className="font-mono-num">
                              {formatNgn(Math.round((Number(srvAmount) || 0) * 0.82))}
                            </strong>
                          </div>
                          <div className="text-neutral-600 dark:text-neutral-400">
                            Transfer airtime to 07013282319 after submitting; wallet is credited upon network receipt confirmation.
                          </div>
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={busy}
                        className="w-full rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 px-5 py-2.5 text-sm font-semibold text-white cursor-pointer"
                      >
                        {busy
                          ? 'Processing order...'
                          : serviceTab === 'airtime_to_cash'
                            ? 'Submit Airtime-to-Cash Request'
                            : 'Complete Purchase from Wallet'}
                      </button>
                    </form>

                    {latestOrder && (
                      <div className="mt-5 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 p-4 text-xs space-y-1.5">
                        <div className="font-bold text-emerald-800 dark:text-emerald-300">
                          Order Receipt · {latestOrder.status.toUpperCase()}
                        </div>
                        <div>Reference: <span className="font-mono">{latestOrder.reference}</span></div>
                        <div>Provider: {latestOrder.provider} · {latestOrder.planName}</div>
                        {latestOrder.tokenOrPin && (
                          <div className="font-mono font-bold text-sm text-neutral-900 dark:text-white pt-1">
                            Token / PIN: {latestOrder.tokenOrPin}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="lg:col-span-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6">
                    <h3 className="text-base font-bold mb-4">Service Orders History</h3>
                    {serviceOrders.length === 0 ? (
                      <p className="text-xs text-neutral-500">No service orders placed yet.</p>
                    ) : (
                      <div className="divide-y divide-neutral-100 dark:divide-neutral-800 max-h-[420px] overflow-y-auto">
                        {serviceOrders.map((o) => (
                          <div key={o.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                            <div className="min-w-0">
                              <div className="font-semibold text-neutral-900 dark:text-white truncate">
                                {o.provider} · {o.planName}
                              </div>
                              <div className="text-neutral-500 truncate">
                                {o.recipient} · {o.reference}
                                {o.tokenOrPin ? ` · Code: ${o.tokenOrPin}` : ''}
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="font-mono-num font-bold">{formatNgn(o.payableAmount)}</div>
                              <div className={`capitalize font-semibold ${o.status === 'completed' ? 'text-emerald-600' : 'text-amber-600'}`}>
                                {o.status}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 5: REFERRALS */}
          {activeTab === 'referrals' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-xl font-bold">Referral Program</h1>
                <p className="text-xs text-neutral-500 mt-1">
                  Earn {formatNgn(settings.referralReward)} for every friend who signs up with your link and completes their qualifying deposit of {formatNgn(settings.minQualifyingDeposit)}.
                </p>
              </div>

              <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6 space-y-4">
                <div className="text-xs font-semibold text-neutral-500">Your Unique Referral Link</div>
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    readOnly
                    value={referralUrl}
                    className="flex-1 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-950 px-3.5 py-2.5 text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => void handleCopy(referralUrl, 'ref')}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                  >
                    {copiedRef ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    {copiedRef ? 'Copied Link' : 'Copy Referral Link'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (navigator.share) {
                        void navigator.share({
                          title: `Join ${settings.siteName}`,
                          text: `Earn from verified social tasks and flip airtime on ${settings.siteName}.`,
                          url: referralUrl,
                        });
                      } else {
                        void handleCopy(referralUrl, 'ref');
                      }
                    }}
                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-neutral-200 dark:border-neutral-700 px-4 py-2.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    <Share2 className="h-4 w-4" />
                    Share Link
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Total Referrals', value: String(referrals.length) },
                  { label: 'Successful Referrals', value: String(successfulReferrals) },
                  { label: 'Pending Referrals', value: String(pendingReferrals) },
                  { label: 'Referral Earnings', value: formatNgn(wallet.referralEarnings) },
                ].map((stat) => (
                  <div key={stat.label} className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5">
                    <div className="text-xs text-neutral-500">{stat.label}</div>
                    <div className="text-2xl font-bold font-mono-num mt-2">{stat.value}</div>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6">
                <h3 className="text-base font-bold mb-4">Invited Users</h3>
                {referrals.length === 0 ? (
                  <p className="text-xs text-neutral-500">No referrals yet. Share your link above to start earning.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-neutral-200 dark:border-neutral-800 text-neutral-500">
                        <tr>
                          <th className="py-2.5 pr-4">User</th>
                          <th className="py-2.5 pr-4">Eligibility</th>
                          <th className="py-2.5 pr-4">Status</th>
                          <th className="py-2.5 text-right">Reward</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                        {referrals.map((r) => (
                          <tr key={r.id}>
                            <td className="py-3 pr-4 font-semibold">{r.referredName}</td>
                            <td className="py-3 pr-4">{r.eligibilityMet ? 'Verified Deposit Met' : 'Awaiting Qualifying Deposit'}</td>
                            <td className="py-3 pr-4 capitalize font-semibold">{r.status}</td>
                            <td className="py-3 text-right font-mono-num font-bold">{formatNgn(r.rewardAmount)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 6: TRANSACTIONS */}
          {activeTab === 'transactions' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h1 className="text-xl font-bold">Transaction History</h1>
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="text"
                    value={txSearch}
                    onChange={(e) => setTxSearch(e.target.value)}
                    placeholder="Search reference or title..."
                    className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-3 py-1.5 text-xs"
                  />
                  <select
                    value={txFilter}
                    onChange={(e) => setTxFilter(e.target.value)}
                    className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-3 py-1.5 text-xs"
                  >
                    <option value="all">All Types</option>
                    <option value="deposit">Deposits</option>
                    <option value="withdrawal">Withdrawals</option>
                    <option value="task_reward">Task Rewards</option>
                    <option value="referral_reward">Referral Bonuses</option>
                    <option value="service_purchase">Digital Services</option>
                    <option value="airtime_to_cash">Airtime-to-Cash</option>
                  </select>
                </div>
              </div>

              <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6">
                {filteredTx.length === 0 ? (
                  <p className="text-xs text-neutral-500 text-center py-6">No matching transactions found.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-neutral-200 dark:border-neutral-800 text-neutral-500">
                        <tr>
                          <th className="py-2.5 pr-4">Date</th>
                          <th className="py-2.5 pr-4">Transaction</th>
                          <th className="py-2.5 pr-4">Reference</th>
                          <th className="py-2.5 pr-4">Status</th>
                          <th className="py-2.5 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                        {filteredTx.map((tx) => {
                          const ms = toMillis(tx.createdAt);
                          return (
                            <tr key={tx.id}>
                              <td className="py-3 pr-4 text-neutral-500 whitespace-nowrap">
                                {ms ? new Date(ms).toLocaleDateString() : 'Just now'}
                              </td>
                              <td className="py-3 pr-4">
                                <div className="font-semibold text-neutral-900 dark:text-white">{tx.title}</div>
                                <div className="text-neutral-500">{tx.description}</div>
                              </td>
                              <td className="py-3 pr-4 font-mono">{tx.reference}</td>
                              <td className="py-3 pr-4 capitalize font-semibold">{tx.status}</td>
                              <td
                                className={`py-3 text-right font-mono-num font-bold whitespace-nowrap ${
                                  tx.direction === 'credit' ? 'text-emerald-600' : 'text-neutral-900 dark:text-white'
                                }`}
                              >
                                {tx.direction === 'credit' ? '+' : '-'}
                                {formatNgn(tx.amount)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 7: SUPPORT & PREFERENCES */}
          {activeTab === 'support' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-6 space-y-6">
                <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-base font-bold">Open Support Ticket</h2>
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                    >
                      <MessageCircle className="h-4 w-4" />
                      WhatsApp Support
                    </a>
                  </div>
                  <form onSubmit={handleSupportSubmit} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold mb-1.5">Category</label>
                      <select
                        value={tktCategory}
                        onChange={(e) => setTktCategory(e.target.value)}
                        className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3.5 py-2.5 text-sm"
                      >
                        <option value="Deposit / Withdrawal">Deposit / Withdrawal</option>
                        <option value="Task Verification">Task Verification</option>
                        <option value="Digital Services">Digital Services</option>
                        <option value="Account & Security">Account & Security</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1.5">Subject</label>
                      <input
                        type="text"
                        required
                        value={tktSubject}
                        onChange={(e) => setTktSubject(e.target.value)}
                        placeholder="Summarize your request"
                        className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1.5">Message</label>
                      <textarea
                        rows={4}
                        required
                        value={tktMessage}
                        onChange={(e) => setTktMessage(e.target.value)}
                        placeholder="Include transaction references or task details..."
                        className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={busy}
                      className="rounded-lg bg-emerald-600 hover:bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white cursor-pointer"
                    >
                      Submit Ticket
                    </button>
                  </form>
                </div>

                <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6">
                  <h3 className="text-base font-bold mb-4">Your Support Tickets</h3>
                  {tickets.length === 0 ? (
                    <p className="text-xs text-neutral-500">No support tickets yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {tickets.map((tk) => (
                        <div key={tk.id} className="rounded-lg border border-neutral-200 dark:border-neutral-800 p-4 text-xs space-y-1.5">
                          <div className="flex items-center justify-between font-bold">
                            <span>{tk.subject}</span>
                            <span className="capitalize text-emerald-600">{tk.status.replace('_', ' ')}</span>
                          </div>
                          <p className="text-neutral-600 dark:text-neutral-400">{tk.message}</p>
                          {tk.adminReply && (
                            <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 text-emerald-700 dark:text-emerald-400">
                              <strong>Admin Reply:</strong> {tk.adminReply}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="lg:col-span-6 space-y-6">
                <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6">
                  <h2 className="text-base font-bold mb-4">Profile & Regional Settings</h2>
                  <form onSubmit={handleSavePreferences} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold mb-1.5">Full Name</label>
                      <input
                        type="text"
                        required
                        value={prefName}
                        onChange={(e) => setPrefName(e.target.value)}
                        className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1.5">Phone Number</label>
                      <input
                        type="tel"
                        required
                        value={prefPhone}
                        onChange={(e) => setPrefPhone(e.target.value)}
                        className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold mb-1.5">Country & Currency</label>
                        <select
                          value={prefCountry}
                          onChange={(e) => setPrefCountry(e.target.value)}
                          className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3.5 py-2.5 text-sm"
                        >
                          {COUNTRIES.map((c) => (
                            <option key={c.code} value={c.code}>
                              {c.flag} {c.name} ({c.currency})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1.5">Language</label>
                        <select
                          value={prefLang}
                          onChange={(e) => setPrefLang(e.target.value as LanguageCode)}
                          className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3.5 py-2.5 text-sm"
                        >
                          {LANGUAGES.map((l) => (
                            <option key={l.code} value={l.code}>
                              {l.label} ({l.native})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={busy}
                      className="rounded-lg bg-emerald-600 hover:bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white cursor-pointer"
                    >
                      Save Preferences
                    </button>
                  </form>
                </div>

                <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6">
                  <h3 className="text-base font-bold mb-3">Frequently Asked Questions</h3>
                  <div className="space-y-3 text-xs">
                    {FAQ_ITEMS.map((faq) => (
                      <div key={faq.q} className="pb-3 border-b border-neutral-100 dark:border-neutral-800 last:border-0 last:pb-0">
                        <div className="font-semibold text-neutral-900 dark:text-white mb-1">{faq.q}</div>
                        <p className="text-neutral-600 dark:text-neutral-400">{faq.a}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Task Proof Submission Modal */}
      {selectedTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
          <div className="max-w-lg w-full rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">Submit Task Proof</h3>
              <button type="button" onClick={() => setSelectedTask(null)} className="p-1 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="text-xs text-neutral-600 dark:text-neutral-400">
              <strong>{selectedTask.title}</strong> · Reward: <span className="font-mono-num font-bold text-emerald-600">{formatNgn(selectedTask.rewardAmount)}</span>
            </div>
            <form onSubmit={handleSubmitTask} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1.5">Your Social Media Handle / Username</label>
                <input
                  type="text"
                  required
                  value={proofHandle}
                  onChange={(e) => setProofHandle(e.target.value)}
                  placeholder="@your_username"
                  className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">Confirmation Note</label>
                <textarea
                  rows={3}
                  required
                  value={proofNote}
                  onChange={(e) => setProofNote(e.target.value)}
                  placeholder="Describe completed action (e.g., followed and liked pinned post)"
                  className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">Screenshot Proof (Optional)</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleFileUpload(e, setProofImage)}
                  className="text-xs"
                />
                {proofImage && (
                  <img src={proofImage} alt="Proof preview" className="mt-2 max-h-32 rounded border border-neutral-200" />
                )}
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedTask(null)}
                  className="rounded-lg border border-neutral-200 dark:border-neutral-700 px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-emerald-600 hover:bg-emerald-700 px-5 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  {busy ? 'Submitting...' : 'Submit for Admin Review'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
