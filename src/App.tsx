import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomePage } from './components/HomePage';
import { AuthView } from './components/AuthView';
import { UserDashboard } from './components/UserDashboard';
import { AdminDashboard } from './components/AdminDashboard';
import { auth } from './lib/firebase';
import { DEFAULT_SETTINGS, DEFAULT_TASKS_SEED } from './lib/constants';
import { LANGUAGES } from './lib/i18n';
import {
  checkIsAdmin,
  fetchTasksCatalog,
  fetchUserDashboardData,
  fetchWebsiteSettings,
  getUserAndWallet,
  seedPlatformDefaultsIfAdmin,
} from './lib/firestoreService';
import type {
  DepositRequest,
  EarningTask,
  LanguageCode,
  NotificationItem,
  ReferralRecord,
  ServiceOrder,
  SupportTicket,
  TaskSubmission,
  TransactionRecord,
  UserAccount,
  Wallet,
  WebsiteSettings,
  WithdrawalRequest,
} from './types/platform';

type ViewMode = 'home' | 'auth' | 'dashboard' | 'admin';

export default function App() {
  const [view, setView] = useState<ViewMode>('home');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('cashflip_dark') === 'true';
    } catch {
      return false;
    }
  });
  const [countryCode, setCountryCode] = useState<string>('NG');
  const [language, setLanguage] = useState<LanguageCode>('en');
  const [refCodeFromUrl] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    return (params.get('ref') || '').toUpperCase();
  });

  const [authReady, setAuthReady] = useState(false);
  const [fbUser, setFbUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const [settings, setSettings] = useState<WebsiteSettings>(DEFAULT_SETTINGS);
  const [tasks, setTasks] = useState<EarningTask[]>(
    DEFAULT_TASKS_SEED.map((t) => ({ ...t, createdAt: null, updatedAt: null }))
  );

  const [userAccount, setUserAccount] = useState<UserAccount | null>(null);
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [deposits, setDeposits] = useState<DepositRequest[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [submissions, setSubmissions] = useState<TaskSubmission[]>([]);
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [serviceOrders, setServiceOrders] = useState<ServiceOrder[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);

  // Apply dark mode class & RTL direction & dynamic document title
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('cashflip_dark', String(darkMode));
    } catch {
      // ignore
    }
  }, [darkMode]);

  useEffect(() => {
    const langCfg = LANGUAGES.find((l) => l.code === language);
    document.documentElement.dir = langCfg?.dir === 'rtl' ? 'rtl' : 'ltr';
  }, [language]);

  useEffect(() => {
    document.title = `${settings.siteName} — Digital Services & Verified Social Earning Platform`;
  }, [settings.siteName]);

  const loadPublicData = useCallback(async () => {
    const [s, t] = await Promise.all([fetchWebsiteSettings(), fetchTasksCatalog()]);
    setSettings(s);
    setTasks(t);
  }, []);

  const loadAuthenticatedData = useCallback(
    async (currentUser: User) => {
      const adminFlag = await checkIsAdmin(
        currentUser.uid,
        currentUser.email,
        currentUser.emailVerified
      );
      setIsAdmin(adminFlag);

      if (adminFlag) {
        await seedPlatformDefaultsIfAdmin();
        await loadPublicData();
      }

      const [{ user, wallet: w }, dash] = await Promise.all([
        getUserAndWallet(currentUser.uid),
        fetchUserDashboardData(currentUser.uid),
      ]);

      setUserAccount(user);
      setWallet(w);
      if (user) {
        setCountryCode(user.countryCode || 'NG');
        setLanguage((user.language as LanguageCode) || 'en');
      }
      setDeposits(dash.deposits);
      setWithdrawals(dash.withdrawals);
      setTransactions(dash.transactions);
      setSubmissions(dash.submissions);
      setReferrals(dash.referrals);
      setServiceOrders(dash.serviceOrders);
      setNotifications(dash.notifications);
      setTickets(dash.tickets);
    },
    [loadPublicData]
  );

  useEffect(() => {
    void loadPublicData();
  }, [loadPublicData]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setFbUser(u);
      if (u) {
        await loadAuthenticatedData(u);
      } else {
        setIsAdmin(false);
        setUserAccount(null);
        setWallet(null);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [loadAuthenticatedData]);

  const handleRefresh = async () => {
    await loadPublicData();
    if (fbUser) {
      await loadAuthenticatedData(fbUser);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    setView('home');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-50 dark:bg-neutral-950">
        <div className="text-sm font-semibold text-neutral-600 dark:text-neutral-300">
          Loading {settings.siteName}...
        </div>
      </div>
    );
  }

  if (view === 'auth') {
    return (
      <ErrorBoundary>
        <AuthView
          initialMode={authMode}
          initialReferralCode={refCodeFromUrl}
          settings={settings}
          countryCode={countryCode}
          language={language}
          onBackHome={() => setView('home')}
          onAuthSuccess={() => {
            if (auth.currentUser) {
              void loadAuthenticatedData(auth.currentUser).then(() => setView('dashboard'));
            }
          }}
        />
      </ErrorBoundary>
    );
  }

  if (view === 'admin' && fbUser && isAdmin) {
    return (
      <ErrorBoundary>
        <AdminDashboard
          adminEmail={fbUser.email || ''}
          settings={settings}
          darkMode={darkMode}
          onToggleDark={() => setDarkMode((d) => !d)}
          onBackToUser={() => setView(userAccount && wallet ? 'dashboard' : 'home')}
          onGoHome={() => setView('home')}
          onSettingsUpdated={loadPublicData}
          onLogout={handleLogout}
        />
      </ErrorBoundary>
    );
  }

  if (view === 'dashboard' && fbUser) {
    if (!userAccount || !wallet) {
      return (
        <ErrorBoundary>
          <AuthView
            initialMode="register"
            initialReferralCode={refCodeFromUrl}
            settings={settings}
            countryCode={countryCode}
            language={language}
            onBackHome={() => setView('home')}
            onAuthSuccess={() => {
              if (auth.currentUser) {
                void loadAuthenticatedData(auth.currentUser);
              }
            }}
          />
        </ErrorBoundary>
      );
    }

    return (
      <ErrorBoundary>
        <UserDashboard
          user={userAccount}
          wallet={wallet}
          settings={settings}
          tasks={tasks}
          deposits={deposits}
          withdrawals={withdrawals}
          transactions={transactions}
          submissions={submissions}
          referrals={referrals}
          serviceOrders={serviceOrders}
          notifications={notifications}
          tickets={tickets}
          isAdmin={isAdmin}
          darkMode={darkMode}
          onToggleDark={() => setDarkMode((d) => !d)}
          onRefresh={handleRefresh}
          onGoHome={() => setView('home')}
          onOpenAdmin={() => setView('admin')}
          onLogout={handleLogout}
          onPreferencesChanged={(c, l) => {
            setCountryCode(c);
            setLanguage(l);
          }}
        />
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <HomePage
        settings={settings}
        tasks={tasks}
        isAuthenticated={Boolean(fbUser && userAccount)}
        isAdmin={isAdmin}
        countryCode={countryCode}
        language={language}
        darkMode={darkMode}
        onChangeCountry={setCountryCode}
        onChangeLanguage={setLanguage}
        onToggleDark={() => setDarkMode((d) => !d)}
        onOpenAuth={(mode) => {
          setAuthMode(mode);
          setView('auth');
        }}
        onOpenDashboard={() => setView('dashboard')}
        onOpenAdmin={() => setView('admin')}
      />
    </ErrorBoundary>
  );
}
