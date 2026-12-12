import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Gift,
  Globe,
  Menu,
  MessageCircle,
  Moon,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sun,
  Tv,
  Users,
  Wallet,
  Wifi,
  X,
  Zap,
} from 'lucide-react';
import { FAQ_ITEMS } from '../lib/constants';
import { COUNTRIES, formatMoney, LANGUAGES, TRANSLATIONS } from '../lib/i18n';
import type { EarningTask, LanguageCode, WebsiteSettings } from '../types/platform';

interface HomePageProps {
  settings: WebsiteSettings;
  tasks: EarningTask[];
  isAuthenticated: boolean;
  isAdmin: boolean;
  countryCode: string;
  language: LanguageCode;
  darkMode: boolean;
  onChangeCountry: (code: string) => void;
  onChangeLanguage: (lang: LanguageCode) => void;
  onToggleDark: () => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onOpenDashboard: () => void;
  onOpenAdmin: () => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  settings,
  tasks,
  isAuthenticated,
  isAdmin,
  countryCode,
  language,
  darkMode,
  onChangeCountry,
  onChangeLanguage,
  onToggleDark,
  onOpenAuth,
  onOpenDashboard,
  onOpenAdmin,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [platformFilter, setPlatformFilter] = useState<'all' | 'tiktok' | 'instagram' | 'facebook' | 'other'>('all');

  const t = TRANSLATIONS[language] ?? TRANSLATIONS.en;
  const currentCountry = COUNTRIES.find((c) => c.code === countryCode) ?? COUNTRIES[0];
  const filteredTasks = tasks.filter(
    (task) => task.status === 'active' && (platformFilter === 'all' || task.platform === platformFilter)
  );

  const whatsappUrl = `https://wa.me/${(settings.whatsappNumber || '2347013282319').replace(/\D/g, '')}?text=${encodeURIComponent(`Hello ${settings.siteName} Support, I need assistance with my account.`)}`;

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100">
      {/* Announcement strip if set */}
      {settings.announcementBanner && (
        <div className="bg-neutral-900 dark:bg-emerald-950/60 text-neutral-100 border-b border-neutral-800 px-4 py-2 text-center text-xs">
          <span className="font-medium">{settings.announcementBanner}</span>
        </div>
      )}

      {/* Top Bar Contract: Exactly 3 zones */}
      <header className="sticky top-0 z-40 border-b border-neutral-200 dark:border-neutral-800 bg-white/95 dark:bg-neutral-950/95 backdrop-blur">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <a
            href="#top"
            className="flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-neutral-900 dark:text-white whitespace-nowrap shrink-0"
          >
            {settings.logoUrl ? (
              <img
                src={settings.logoUrl}
                alt={settings.siteName}
                referrerPolicy="no-referrer"
                className="h-7 w-7 rounded-md object-cover"
              />
            ) : null}
            <span>{settings.siteName}</span>
          </a>

          {/* Zone 2: 4 single-line nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-neutral-600 dark:text-neutral-300">
            <a
              href="#top"
              className="hover:text-neutral-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {t.navHome}
            </a>
            <a
              href="#earn-tasks"
              className="hover:text-neutral-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {t.navEarn}
            </a>
            <a
              href="#services"
              className="hover:text-neutral-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {t.navServices}
            </a>
            <a
              href="#support"
              className="hover:text-neutral-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {t.navSupport}
            </a>
          </nav>

          {/* Zone 3: 1 Primary CTA */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={isAuthenticated ? onOpenDashboard : () => onOpenAuth('register')}
              style={{ backgroundColor: settings.primaryColor || '#059669' }}
              className="hidden sm:inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold text-white hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isAuthenticated ? t.navDashboard : t.getStarted}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden p-2 rounded-lg border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 cursor-pointer"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-4 py-4 space-y-3">
            <a href="#earn-tasks" onClick={() => setMobileMenuOpen(false)} className="block text-sm font-medium py-1.5">
              {t.navEarn}
            </a>
            <a href="#services" onClick={() => setMobileMenuOpen(false)} className="block text-sm font-medium py-1.5">
              {t.navServices}
            </a>
            <a href="#support" onClick={() => setMobileMenuOpen(false)} className="block text-sm font-medium py-1.5">
              {t.navSupport}
            </a>
            <div className="pt-2 flex flex-col gap-2">
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={onOpenDashboard}
                  className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white cursor-pointer"
                >
                  {t.navDashboard}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('register')}
                    className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white cursor-pointer"
                  >
                    {t.getStarted}
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('login')}
                    className="w-full rounded-lg border border-neutral-200 dark:border-neutral-800 px-4 py-2.5 text-sm font-semibold cursor-pointer"
                  >
                    {t.signIn}
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section id="top" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-14">
        {/* Regional & Theme Utility Bar (outside header per Top Bar Contract) */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-8 mb-8 border-b border-neutral-200 dark:border-neutral-800 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-neutral-500 dark:text-neutral-400 font-medium flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5" />
              Region & Currency:
            </span>
            <select
              value={countryCode}
              onChange={(e) => onChangeCountry(e.target.value)}
              className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-2.5 py-1.5 text-xs font-medium text-neutral-800 dark:text-neutral-200"
              aria-label="Select country"
            >
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.flag} {c.name} ({c.currency})
                </option>
              ))}
            </select>

            <select
              value={language}
              onChange={(e) => onChangeLanguage(e.target.value as LanguageCode)}
              className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-2.5 py-1.5 text-xs font-medium text-neutral-800 dark:text-neutral-200"
              aria-label="Select language"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label} · {l.native}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-3">
            {!isAuthenticated ? (
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer whitespace-nowrap"
              >
                Already have an account? Sign In
              </button>
            ) : isAdmin ? (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap"
              >
                Open Admin Console
              </button>
            ) : null}
            <button
              type="button"
              onClick={onToggleDark}
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-3 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
              aria-label="Toggle color theme"
            >
              {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              <span>{darkMode ? 'Light' : 'Dark'}</span>
            </button>
          </div>
        </div>

        {/* 2-Column Hero Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 mb-4">
              Verified Social Earning · Digital Utility Wallet · {currentCountry.flag} {currentCountry.name}
            </p>
            <h1
              className="font-display font-extrabold tracking-tight text-neutral-900 dark:text-white leading-[1.1] mb-5 text-balance"
              style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)' }}
            >
              {t.heroTitle}
            </h1>
            <p className="text-base text-neutral-600 dark:text-neutral-300 leading-relaxed max-w-xl mb-8">
              {t.heroSubtitle}
            </p>

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={isAuthenticated ? onOpenDashboard : () => onOpenAuth('register')}
                style={{ backgroundColor: settings.primaryColor || '#059669' }}
                className="inline-flex items-center gap-2 rounded-lg px-6 py-3 text-sm font-semibold text-white hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
              >
                {isAuthenticated ? 'Go to Dashboard' : 'Create Free Account'}
                <ArrowRight className="h-4 w-4" />
              </button>
              <a
                href="#earn-tasks"
                className="inline-flex items-center gap-2 rounded-lg border border-neutral-300 dark:border-neutral-700 px-5 py-3 text-sm font-semibold text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors whitespace-nowrap shrink-0"
              >
                View Active Tasks
              </a>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[300px] lg:min-h-[420px] rounded-2xl overflow-hidden border border-neutral-200 dark:border-neutral-800 bg-neutral-900">
              <img
                src="/src/assets/images/hero_fintech_workspace_1797103228539.jpg"
                alt="CASHFLIP wallet and fintech workspace"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover lg:h-full"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent flex items-end p-6">
                <div className="w-full flex flex-wrap items-end justify-between gap-4 text-white">
                  <div>
                    <div className="text-xs text-emerald-300 font-medium mb-1">
                      Direct Nigerian Bank Settlement
                    </div>
                    <div className="text-lg font-bold">
                      Verified task payouts & instant VTU fulfillment
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-neutral-300">Max Task Reward</div>
                    <div className="text-2xl font-bold font-mono-num text-emerald-400">
                      {formatMoney(2000, countryCode)}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Full-Width 4-Column Proof Strip */}
        <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-4 border-t border-b border-neutral-200 dark:border-neutral-800 py-6">
          <div className="px-2">
            <div className="text-xs text-neutral-500 dark:text-neutral-400 mb-1">Social Task Rewards</div>
            <div className="text-xl sm:text-2xl font-bold font-mono-num text-neutral-900 dark:text-white">
              {formatMoney(500, countryCode)} – {formatMoney(2000, countryCode)}
            </div>
            <div className="text-xs text-emerald-700 dark:text-emerald-400 mt-0.5">Per verified proof</div>
          </div>
          <div className="px-2">
            <div className="text-xs text-neutral-500 dark:text-neutral-400 mb-1">Referral Commission</div>
            <div className="text-xl sm:text-2xl font-bold font-mono-num text-neutral-900 dark:text-white">
              {formatMoney(settings.referralReward, countryCode)}
            </div>
            <div className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">Per qualified invite</div>
          </div>
          <div className="px-2">
            <div className="text-xs text-neutral-500 dark:text-neutral-400 mb-1">Qualifying Deposit</div>
            <div className="text-xl sm:text-2xl font-bold font-mono-num text-neutral-900 dark:text-white">
              {formatMoney(settings.minQualifyingDeposit, countryCode)}
            </div>
            <div className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">Required for withdrawals</div>
          </div>
          <div className="px-2">
            <div className="text-xs text-neutral-500 dark:text-neutral-400 mb-1">Minimum Withdrawal</div>
            <div className="text-xl sm:text-2xl font-bold font-mono-num text-neutral-900 dark:text-white">
              {formatMoney(settings.minWithdrawal, countryCode)}
            </div>
            <div className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">Direct to local bank</div>
          </div>
        </div>
      </section>

      {/* Section 1: Earning Tasks */}
      <section id="earn-tasks" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-b border-neutral-200 dark:border-neutral-800">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center mb-10">
          <div className="lg:col-span-7">
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 mb-2">
              01. Verified Social Campaigns
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900 dark:text-white mb-3 text-balance">
              Complete TikTok, Instagram, and Facebook tasks for verified cash rewards.
            </h2>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 max-w-2xl leading-relaxed">
              Follow official accounts or like campaign posts, then submit your social handle and screenshot proof. Every submission is manually verified by an administrator to protect platform integrity.
            </p>
          </div>
          <div className="lg:col-span-5">
            <div className="rounded-2xl overflow-hidden border border-neutral-200 dark:border-neutral-800 aspect-[4/3] bg-neutral-100 dark:bg-neutral-900">
              <img
                src="/src/assets/images/creator_tasks_studio_1797103229641.jpg"
                alt="Creator recording social campaign task"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        {/* Platform Filter */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-neutral-200/70 dark:bg-neutral-900 rounded-lg">
            {(['all', 'tiktok', 'instagram', 'facebook', 'other'] as const).map((plat) => (
              <button
                key={plat}
                type="button"
                onClick={() => setPlatformFilter(plat)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors capitalize cursor-pointer whitespace-nowrap ${
                  platformFilter === plat
                    ? 'bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white shadow-sm'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                }`}
              >
                {plat === 'all' ? 'All Platforms' : plat}
              </button>
            ))}
          </div>
          <span className="text-xs text-neutral-500 dark:text-neutral-400 tabular-nums">
            {filteredTasks.length} active tasks available
          </span>
        </div>

        {/* Task Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredTasks.map((task) => (
            <div
              key={task.id}
              className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-neutral-500 dark:text-neutral-400 mb-3">
                  <span className="capitalize font-medium text-neutral-700 dark:text-neutral-300">
                    {task.platform} · {task.taskType}
                  </span>
                  <span className="font-mono-num font-bold text-emerald-700 dark:text-emerald-400 text-sm">
                    {formatMoney(task.rewardAmount, countryCode)}
                  </span>
                </div>
                <h3 className="text-base font-bold text-neutral-900 dark:text-white mb-2">
                  {task.title}
                </h3>
                <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed mb-5">
                  {task.instructions}
                </p>
              </div>

              <div className="flex items-center justify-between gap-3 pt-4 border-t border-neutral-100 dark:border-neutral-800">
                <a
                  href={task.socialLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-300 hover:text-emerald-600 transition-colors"
                >
                  Open Link
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <button
                  type="button"
                  onClick={isAuthenticated ? onOpenDashboard : () => onOpenAuth('register')}
                  className="rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  {t.submitProof}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Section 2: Digital Services */}
      <section id="services" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-b border-neutral-200 dark:border-neutral-800">
        <div className="mb-10 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 mb-2">
              02. Instant Utility & Airtime Flip
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900 dark:text-white text-balance">
              Digital services powered by your {settings.siteName} wallet.
            </h2>
          </div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 max-w-md">
            Active region: {currentCountry.flag} {currentCountry.name} — {currentCountry.providerNote}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Featured visual card */}
          <div className="lg:col-span-5 rounded-2xl overflow-hidden border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 flex flex-col justify-between">
            <div className="aspect-[4/3] w-full overflow-hidden bg-neutral-900">
              <img
                src="/src/assets/images/service_bills_giftcards_1797103228485.jpg"
                alt="Digital utility and gift card payment services"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6">
              <h3 className="text-lg font-bold text-neutral-900 dark:text-white mb-2">
                Airtime-to-Cash & Instant Bill Settlement
              </h3>
              <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed mb-5">
                Convert excess MTN, Airtel, Glo, or 9mobile airtime straight to wallet cash, or settle prepaid electricity meters and DStv/GOtv subscriptions with live status tracking.
              </p>
              <button
                type="button"
                onClick={isAuthenticated ? onOpenDashboard : () => onOpenAuth('register')}
                className="inline-flex items-center gap-2 rounded-lg bg-neutral-900 dark:bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:opacity-90 transition-opacity cursor-pointer"
              >
                Open Services Desk
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* 6 Services Grid */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              {
                icon: Smartphone,
                key: 'airtime' as const,
                title: 'Buy Airtime (VTU)',
                desc: 'Instant top-up for MTN, Airtel, Glo, and 9mobile numbers with zero convenience markup.',
              },
              {
                icon: Wifi,
                key: 'data' as const,
                title: 'Buy Mobile Data',
                desc: 'SME & Corporate gifting bundles from 1GB to 10GB delivered within seconds.',
              },
              {
                icon: RefreshCw,
                key: 'airtime_to_cash' as const,
                title: 'Airtime-to-Cash Flip',
                desc: 'Turn surplus airtime into withdrawable wallet funds at transparent conversion rates.',
              },
              {
                icon: Zap,
                key: 'electricity' as const,
                title: 'Electricity Bill Payments',
                desc: 'Generate prepaid meter tokens for IKEDC, EKEDC, AEDC, IBEDC, EEDC, and PHED.',
              },
              {
                icon: Tv,
                key: 'cable_tv' as const,
                title: 'Cable TV Subscriptions',
                desc: 'Instant bouquet renewals for DStv, GOtv, and Startimes smartcards.',
              },
              {
                icon: Gift,
                key: 'gift_card' as const,
                title: 'Gift Card Services',
                desc: 'Purchase verified digital vouchers for Apple, Amazon, Steam, and PlayStation.',
              },
            ].map((item) => {
              const Icon = item.icon;
              const supported = currentCountry.supportedServices.includes(item.key);
              return (
                <div
                  key={item.key}
                  className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className="h-9 w-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
                        <Icon className="h-4 w-4" />
                      </div>
                      <span className={`text-xs font-medium ${supported ? 'text-emerald-700 dark:text-emerald-400' : 'text-neutral-400'}`}>
                        {supported ? `Active in ${currentCountry.code}` : 'Nigeria only'}
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-neutral-900 dark:text-white mb-1.5">
                      {item.title}
                    </h4>
                    <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section 3: Wallet Rules, PalmPay Deposit & Referral Program */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-b border-neutral-200 dark:border-neutral-800">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6">
            <div className="h-10 w-10 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 flex items-center justify-center mb-4">
              <Wallet className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold text-neutral-900 dark:text-white mb-2">
              Transparent Deposit Verification
            </h3>
            <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed mb-4">
              Fund your wallet by transferring to our official {settings.depositBank} account and uploading your payment receipt. All deposits are manually verified before crediting.
            </p>
            <div className="rounded-lg bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 p-3.5 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-neutral-500">Bank</span>
                <span className="font-semibold">{settings.depositBank}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Account No</span>
                <span className="font-mono-num font-bold">{settings.depositAccountNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Account Name</span>
                <span className="font-semibold">{settings.depositAccountName}</span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6">
            <div className="h-10 w-10 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 flex items-center justify-center mb-4">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold text-neutral-900 dark:text-white mb-2">
              Clear Withdrawal Eligibility
            </h3>
            <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed mb-4">
              To prevent automated abuse and keep payouts reliable, accounts require a one-time verified qualifying deposit before requesting bank withdrawals.
            </p>
            <ul className="space-y-2 text-xs text-neutral-700 dark:text-neutral-300">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>Minimum qualifying deposit: {formatMoney(settings.minQualifyingDeposit, countryCode)}</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>Minimum bank withdrawal: {formatMoney(settings.minWithdrawal, countryCode)}</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>Duplicate & overdraw protection enforced</span>
              </li>
            </ul>
          </div>

          <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6">
            <div className="h-10 w-10 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 flex items-center justify-center mb-4">
              <Users className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold text-neutral-900 dark:text-white mb-2">
              {formatMoney(settings.referralReward, countryCode)} Referral Program
            </h3>
            <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed mb-4">
              Every member receives a unique referral link. Share it with friends and earn a verified bonus once they activate their account with a qualifying deposit.
            </p>
            <button
              type="button"
              onClick={isAuthenticated ? onOpenDashboard : () => onOpenAuth('register')}
              className="w-full rounded-lg border border-emerald-600 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer"
            >
              Get Your Referral Link
            </button>
          </div>
        </div>
      </section>

      {/* Section 4: FAQ & Customer Support */}
      <section id="support" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 mb-2">
              03. Customer Support
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900 dark:text-white mb-3">
              Questions or payout inquiries?
            </h2>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed mb-6">
              Reach our verification desk directly on WhatsApp or open a tracked support ticket inside your dashboard.
            </p>
            <div className="flex flex-wrap gap-3">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-5 py-2.5 text-xs font-semibold text-white transition-colors"
              >
                <MessageCircle className="h-4 w-4" />
                Chat on WhatsApp
              </a>
              <button
                type="button"
                onClick={isAuthenticated ? onOpenDashboard : () => onOpenAuth('login')}
                className="inline-flex items-center gap-2 rounded-lg border border-neutral-300 dark:border-neutral-700 px-5 py-2.5 text-xs font-semibold text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors cursor-pointer"
              >
                Open Support Ticket
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 divide-y divide-neutral-200 dark:divide-neutral-800 border-t border-b border-neutral-200 dark:border-neutral-800">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="py-4">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full flex items-center justify-between gap-4 text-left text-sm font-semibold text-neutral-900 dark:text-white cursor-pointer"
                  >
                    <span>{item.q}</span>
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4 text-neutral-400 shrink-0" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-neutral-400 shrink-0" />
                    )}
                  </button>
                  {isOpen && (
                    <p className="mt-2.5 text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                      {item.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-neutral-500 dark:text-neutral-400">
          <div className="font-semibold text-neutral-900 dark:text-white">
            {settings.siteName} · Digital Earning & Utility Platform
          </div>
          <div className="flex items-center gap-6">
            <a href="#earn-tasks" className="hover:text-neutral-900 dark:hover:text-white">Tasks</a>
            <a href="#services" className="hover:text-neutral-900 dark:hover:text-white">Services</a>
            <a href="#support" className="hover:text-neutral-900 dark:hover:text-white">Support</a>
            <span>© {new Date().getFullYear()} {settings.siteName}</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
