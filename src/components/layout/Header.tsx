// DevMeDoAnDrOiD
import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  PhoneCall,
  PlusCircle,
  Droplet,
  Heart,
  Moon,
  Sun,
  ShieldCheck,
  LogIn,
  LogOut,
  Menu,
  X,
  Crown,
  ChevronLeft,
  Home,
  LayoutGrid,
  Megaphone,
  Smartphone,
  Search,
  Newspaper,
  Loader2,
  Store,
  Building,
  Briefcase,
  ShoppingBag,
  User,
  TrainFront,
  Wallet,
  Info,
  Layers,
  Eye,
  type LucideIcon
} from 'lucide-react';
import { useDirectory } from '../../context/DirectoryContext';
import { BrandMark } from '../common/BrandMark';
import { HorizontalScrollStrip } from '../common/HorizontalScrollStrip';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { notify } from '../../lib/notify';
import { getSeniorMode, setSeniorMode } from '../../utils/seniorMode';

interface HeaderProps {
  onOpenAddService: () => void;
  onOpenAdminLogin: () => void;
  onNavigateTab: (tab: string) => void;
  onOpenSpotlightSearch?: () => void;
  activeTab: string;
}

interface NavItem {
  tab: string;
  label: string;
  icon: LucideIcon;
  accent: string;
}

const PRIMARY_NAV: NavItem[] = [
  { tab: 'home', label: 'الرئيسية', icon: Home, accent: 'text-slate-700 dark:text-slate-200' },
  { tab: 'categories', label: 'أقسام الخدمات', icon: LayoutGrid, accent: 'text-slate-700 dark:text-slate-200' },
  { tab: 'trains', label: 'القطارات', icon: TrainFront, accent: 'text-emerald-700 dark:text-emerald-300' },
  { tab: 'marketplace', label: 'السوق', icon: Store, accent: 'text-amber-700 dark:text-amber-300' },
  { tab: 'realestate', label: 'العقارات', icon: Building, accent: 'text-emerald-700 dark:text-emerald-300' },
  { tab: 'jobs', label: 'الوظائف', icon: Briefcase, accent: 'text-sky-700 dark:text-sky-300' },
  { tab: 'orders', label: 'الطلبات', icon: ShoppingBag, accent: 'text-emerald-700 dark:text-emerald-300' },
  { tab: 'news', label: 'أخبار شها', icon: Newspaper, accent: 'text-emerald-700 dark:text-emerald-300' },
  { tab: 'emergency', label: 'طوارئ شها', icon: PhoneCall, accent: 'text-red-700 dark:text-red-300' },
  { tab: 'blood', label: 'بنك الدم', icon: Droplet, accent: 'text-rose-700 dark:text-rose-300' },
  { tab: 'sadaqah', label: 'صدقة جارية', icon: Heart, accent: 'text-emerald-700 dark:text-emerald-300' },
  { tab: 'charity', label: 'تواصل الخيرية', icon: Heart, accent: 'text-emerald-700 dark:text-emerald-300' },
  { tab: 'ads', label: 'عروض شها', icon: Megaphone, accent: 'text-amber-700 dark:text-amber-300' },
  { tab: 'account', label: 'حسابي', icon: User, accent: 'text-slate-700 dark:text-slate-200' }
];

export const Header: React.FC<HeaderProps> = ({
  onOpenAddService,
  onOpenAdminLogin,
  onNavigateTab,
  onOpenSpotlightSearch,
  activeTab
}) => {
  const {
    currentUser,
    adminSession,
    isAdmin,
    theme,
    toggleTheme,
    signInWithGoogle,
    signOut,
    adminLogout,
    serviceRequests,
    isInstallable,
    installApp,
    categories
  } = useDirectory();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [logoutConfirmMode, setLogoutConfirmMode] = useState<'user' | 'admin' | null>(null);
  const [seniorMode, setSeniorModeState] = useState<boolean>(() => getSeniorMode());

  const handleToggleSeniorMode = () => {
    const next = !seniorMode;
    setSeniorModeState(next);
    setSeniorMode(next);
    notify(
      next
        ? 'تم تفعيل وضع كبار السن (خط أكبر وتباين أعلى وأزرار أوضح)'
        : 'تم الرجوع إلى العرض القياسي للمنصة',
      'info'
    );
  };

  const handleNav = (tab: string) => {
    onNavigateTab(tab);
    setSidebarOpen(false);
  };

  const handleOpenFavorites = () => {
    setSidebarOpen(false);
    onNavigateTab('home');
    window.setTimeout(() => {
      document.getElementById('favorites-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 350);
  };

  const pendingRequestsCount = serviceRequests.filter(r => r.status === 'pending').length;

  const handleGoogleSignIn = async () => {
    if (googleLoading) return;
    setSidebarOpen(false);
    setGoogleLoading(true);
    let redirected = false;
    try {
      const result = await signInWithGoogle();
      if (result.redirected) {
        redirected = true;
        notify('جارٍ تحويلك إلى صفحة تسجيل الدخول من Google…', 'info');
        return;
      }
      if (result.user) {
        notify(`أهلاً ${result.user.displayName || 'بك'}! تم تسجيل الدخول بنجاح.`, 'success');
      }
    } catch (err) {
      notify(
        err instanceof Error && err.message
          ? err.message
          : 'تعذر إكمال تسجيل الدخول. تحقق من اتصالك وحاول مرة أخرى.',
        'error'
      );
    } finally {
      if (!redirected) setGoogleLoading(false);
    }
  };

  // Lock background scrolling and support Escape while the drawer is open.
  useEffect(() => {
    if (!sidebarOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSidebarOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [sidebarOpen]);

  const navButtonClass = (active: boolean, accent: string) =>
    `group inline-flex min-h-[38px] items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[13px] font-bold transition-all duration-200 xl:gap-2 xl:px-3.5 xl:text-sm cursor-pointer ${
      active
        ? 'bg-gradient-to-l from-emerald-800 via-emerald-700 to-teal-700 text-white shadow-[0_6px_16px_-4px_rgba(6,78,59,0.45),inset_0_1px_1px_rgba(255,255,255,0.35)]'
        : `${accent} hover:bg-white/75 hover:text-emerald-800 hover:shadow-2xs dark:hover:bg-white/10 dark:hover:text-emerald-200`
    }`;

  const drawerItemClass = (active: boolean, activeClass: string, idleClass: string) =>
    `flex min-h-[52px] w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-right text-[15px] font-bold transition-colors ${
      active ? activeClass : idleClass
    }`;

  return (
    <>
      <header className="liquid-glass-nav sticky top-0 z-40 w-full transition-all">
        <div className="h-[2.5px] w-full bg-gradient-to-r from-[#064e3b] via-emerald-500 to-amber-400" aria-hidden="true" />
        <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-2 py-2 sm:gap-4 sm:py-2.5">
            <button
              type="button"
              onClick={() => handleNav('home')}
              className="group flex min-h-[52px] min-w-0 shrink items-center gap-2.5 rounded-2xl text-right transition-opacity hover:opacity-95 sm:gap-3"
              aria-label="العودة إلى الصفحة الرئيسية"
            >
              <BrandMark size="md" withRing className="transition-transform duration-300 group-hover:scale-105" />

              <span className="block min-w-0 text-right leading-tight">
                <span className="block font-display text-[15px] font-black tracking-tight text-slate-900 dark:text-white sm:truncate sm:whitespace-nowrap sm:text-[20px] lg:text-[21px]">
                  <span className="block leading-[1.15] sm:inline">SHAHA ONE</span>
                  <span className="hidden text-blue-600 dark:text-blue-400 sm:inline"> | </span>
                  <span className="mt-0.5 block leading-[1.15] sm:mt-0 sm:inline">شها ون</span>
                </span>
                <span className="mt-0.5 hidden max-w-[250px] truncate text-[13px] font-semibold text-slate-600 dark:text-slate-300 sm:block lg:max-w-none">
                  شها كلها.. أقرب وأسهل في مكان واحد
                </span>
              </span>
            </button>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              {/* Universal search */}
              {onOpenSpotlightSearch && (
                <button
                  type="button"
                  onClick={onOpenSpotlightSearch}
                  className="inline-flex h-10 min-w-10 items-center justify-center gap-2 rounded-xl border border-slate-200/90 bg-white px-2.5 text-[13px] font-bold text-slate-700 shadow-2xs transition-all hover:border-emerald-400 hover:bg-emerald-50/70 active:scale-95 dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-200 dark:hover:border-emerald-700 dark:hover:bg-slate-800 sm:px-3 cursor-pointer"
                  title="بحث فوري شامل في كل خدمات وأرقام شها (Ctrl+K)"
                  aria-label="بحث شامل"
                >
                  <Search className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                  <span className="hidden xl:inline">بحث شامل</span>
                  <kbd className="hidden rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 2xl:inline-block">
                    Ctrl K
                  </kbd>
                </button>
              )}

              {/* Favorites */}
              <button
                type="button"
                onClick={handleOpenFavorites}
                className="hidden h-10 w-10 items-center justify-center rounded-xl border border-slate-200/90 bg-white text-rose-600 shadow-2xs transition-all hover:border-rose-300 hover:bg-rose-50 active:scale-95 dark:border-slate-700 dark:bg-slate-800/90 dark:text-rose-400 dark:hover:border-rose-800 dark:hover:bg-slate-800 sm:inline-flex cursor-pointer"
                title="المفضلة والمحفوظات"
                aria-label="المفضلة والمحفوظات"
              >
                <Heart className="h-4 w-4" aria-hidden="true" />
              </button>

              {/* Theme */}
              <button
                type="button"
                onClick={(e) => toggleTheme(e)}
                className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/90 bg-white text-slate-700 shadow-2xs transition-all hover:bg-slate-100 active:scale-90 dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer overflow-hidden"
                title={theme === 'dark' ? 'التحويل للوضع النهاري' : 'التحويل للوضع الليلي'}
                aria-label="تبديل المظهر النهاري والليلي"
              >
                <Sun
                  className={`h-4 w-4 text-amber-400 absolute transition-all duration-300 ${
                    theme === 'dark' ? 'scale-100 rotate-0 opacity-100' : 'scale-0 -rotate-90 opacity-0'
                  }`}
                  aria-hidden="true"
                />
                <Moon
                  className={`h-4 w-4 text-slate-700 dark:text-slate-200 absolute transition-all duration-300 ${
                    theme === 'light' ? 'scale-100 rotate-0 opacity-100' : 'scale-0 rotate-90 opacity-0'
                  }`}
                  aria-hidden="true"
                />
              </button>

              {/* Primary add CTA (bottom nav covers phones) */}
              <button
                type="button"
                onClick={onOpenAddService}
                className="hidden h-10 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-3.5 text-[13px] font-black text-white shadow-sm shadow-emerald-950/20 transition-all hover:bg-emerald-800 active:scale-95 dark:bg-emerald-600 dark:hover:bg-emerald-500 md:inline-flex xl:px-4 xl:text-sm cursor-pointer"
              >
                <PlusCircle className="h-4 w-4" aria-hidden="true" />
                <span className="hidden xl:inline">أضف رقم أو خدمة</span>
                <span className="xl:hidden">إضافة</span>
              </button>

              {/* Signed-in avatar or quick Google Sign-In */}
              {currentUser ? (
                <button
                  type="button"
                  onClick={() => setSidebarOpen(true)}
                  className="hidden h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-2 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 sm:inline-flex cursor-pointer"
                  title="حسابي والقائمة الشخصية"
                  aria-label="فتح القائمة الشخصية"
                >
                  {currentUser.photoURL ? (
                    <img
                      src={currentUser.photoURL}
                      alt={currentUser.displayName || 'صورة المستخدم'}
                      className="h-7 w-7 rounded-lg border border-blue-400 object-cover"
                    />
                  ) : (
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-xs font-bold text-white">
                      {currentUser.displayName ? currentUser.displayName[0] : 'م'}
                    </span>
                  )}
                  <span className="hidden max-w-[96px] truncate text-xs font-bold text-slate-700 dark:text-slate-200 2xl:inline">
                    {currentUser.displayName?.split(' ')[0] || 'حسابي'}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleGoogleSignIn()}
                  disabled={googleLoading}
                  className="hidden h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-[13px] font-bold text-slate-700 shadow-xs transition-all hover:border-blue-400 hover:bg-blue-50/60 active:scale-95 disabled:cursor-wait disabled:opacity-70 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-blue-600 sm:inline-flex cursor-pointer"
                  title="تسجيل الدخول بحساب Google"
                >
                  {googleLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin text-blue-600" aria-hidden="true" />
                  ) : (
                    <LogIn className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                  )}
                  <span className="hidden lg:inline">{googleLoading ? 'جارٍ الدخول...' : 'دخول'}</span>
                </button>
              )}

              {/* Drawer menu */}
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="relative inline-flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-xs transition-all hover:bg-slate-100 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                aria-label="فتح القائمة الجانبية"
                aria-expanded={sidebarOpen}
                aria-controls="main-navigation-drawer"
                title="القائمة الجانبية"
              >
                <Menu className="h-6 w-6" aria-hidden="true" />
                {isAdmin && pendingRequestsCount > 0 && (
                  <span className="absolute -left-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-black text-white">
                    {pendingRequestsCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Desktop / tablet navigation rail */}
          <div className="hidden md:block border-t border-slate-200/70 pb-1 dark:border-slate-800/80">
            <HorizontalScrollStrip
              contentClassName="no-scrollbar py-1"
              ariaLabel="التنقل الرئيسي"
            >
              <nav className="flex items-center gap-0.5 xl:gap-1 xl:justify-center w-max min-w-full">
                {PRIMARY_NAV.map(item => {
                  const Icon = item.icon;
                  const active = activeTab === item.tab;
                  return (
                    <button
                      key={item.tab}
                      type="button"
                      onClick={() => handleNav(item.tab)}
                      aria-current={active ? 'page' : undefined}
                      className={navButtonClass(active, item.accent)}
                    >
                      <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </HorizontalScrollStrip>
          </div>
        </div>
      </header>

      {/* Slide-over navigation drawer */}
      <AnimatePresence>
        {sidebarOpen && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-slate-950/60"
              onClick={() => setSidebarOpen(false)}
              aria-hidden="true"
            />

            <motion.aside
              id="main-navigation-drawer"
              role="dialog"
              aria-modal="true"
              aria-labelledby="mobile-menu-title"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 380, damping: 36 }}
              className="relative z-10 flex h-full w-full max-w-[21.5rem] flex-col justify-between overflow-y-auto bg-white text-right shadow-2xl dark:bg-slate-900 will-change-transform"
            >
              <div>
                <div className="h-1 w-full bg-gradient-to-r from-emerald-500 via-teal-500 to-amber-500" />
                {/* Drawer header */}
                <div className="flex items-center justify-between gap-3 border-b border-slate-100 p-4 dark:border-slate-800 sm:p-5">
                <div className="flex min-w-0 items-center gap-3">
                  <BrandMark size="sm" />
                  <div className="min-w-0">
                    <h2 id="mobile-menu-title" className="font-display text-lg font-black text-slate-900 dark:text-white">
                      SHAHA ONE | شها ون
                    </h2>
                    <p className="truncate text-[13px] font-medium text-slate-600 dark:text-slate-300">
                      شها كلها.. أقرب وأسهل في مكان واحد
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                  aria-label="إغلاق القائمة"
                >
                  <X className="h-6 w-6" aria-hidden="true" />
                </button>
              </div>

              {/* User card */}
              {currentUser && (
                <div className="mx-4 mt-4 rounded-2xl border border-slate-200/80 bg-slate-50 p-4 dark:border-slate-700/80 dark:bg-slate-800/60">
                  <div className="flex items-center gap-3">
                    {currentUser.photoURL ? (
                      <img
                        src={currentUser.photoURL}
                        alt={currentUser.displayName || ''}
                        className="h-12 w-12 shrink-0 rounded-xl border-2 border-blue-500 object-cover"
                      />
                    ) : (
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-base font-bold text-white">
                        {currentUser.displayName ? currentUser.displayName[0] : 'م'}
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-[15px] font-black text-slate-900 dark:text-white">
                          {currentUser.displayName || 'أحد أهالي شها'}
                        </span>
                        {adminSession?.role === 'owner' && (
                          <span className="flex shrink-0 items-center gap-1 rounded-full bg-amber-500 px-2 py-0.5 text-[11px] font-black text-slate-950">
                            <Crown className="h-3.5 w-3.5" aria-hidden="true" /> مالك
                          </span>
                        )}
                        {isAdmin && adminSession?.role !== 'owner' && (
                          <span className="shrink-0 rounded-full bg-blue-600 px-2 py-0.5 text-[11px] font-black text-white">
                            مشرف
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-[13px] text-slate-500 dark:text-slate-400">{currentUser.email}</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Organized Drawer Navigation */}
              <div className="space-y-4 p-4 text-sm font-bold">
                {isInstallable &&
                  typeof window !== 'undefined' &&
                  !window.matchMedia?.('(display-mode: standalone)').matches &&
                  !window.matchMedia?.('(display-mode: fullscreen)').matches &&
                  !document.referrer.startsWith('android-app://') &&
                  localStorage.getItem('shaha_pwa_installed') !== '1' && (
                    <button
                      type="button"
                      onClick={() => {
                        setSidebarOpen(false);
                        installApp();
                      }}
                      className="flex min-h-[52px] w-full items-center justify-between rounded-2xl bg-gradient-to-l from-[#062823] via-[#0d3e37] to-emerald-800 px-4 py-3 text-right font-black text-white shadow-md border border-emerald-500/30 cursor-pointer active:scale-[0.99] transition-all"
                    >
                      <span className="flex items-center gap-2.5">
                        <Smartphone className="h-5 w-5 text-amber-300" aria-hidden="true" />
                        <span>تثبيت تطبيق شها ون</span>
                      </span>
                      <span className="rounded-lg bg-amber-400 text-slate-950 px-2 py-0.5 text-[10px] font-black">تثبيت</span>
                    </button>
                  )}

                {/* Group 1: Core Navigation */}
                <div className="space-y-1">
                  <div className="px-2.5 pb-1 text-[11px] font-black text-emerald-700 dark:text-emerald-400">
                    التنقل الأساسي
                  </div>
                  {[
                    { tab: 'home', label: 'الرئيسية والبحث', icon: Home, color: 'text-emerald-700 dark:text-emerald-400' },
                    { tab: 'categories', label: `أقسام الخدمات (${categories.length})`, icon: LayoutGrid, color: 'text-emerald-700 dark:text-emerald-400' },
                    { tab: 'trains', label: 'مواعيد القطارات', icon: TrainFront, color: 'text-amber-600 dark:text-amber-400' },
                    { tab: 'news', label: 'أخبار وتنويهات شها', icon: Newspaper, color: 'text-sky-600 dark:text-sky-400' }
                  ].map(item => {
                    const Icon = item.icon;
                    const active = activeTab === item.tab;
                    return (
                      <button
                        key={item.tab}
                        type="button"
                        onClick={() => handleNav(item.tab)}
                        className={drawerItemClass(
                          active,
                          'bg-emerald-50 font-black text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200',
                          'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800'
                        )}
                      >
                        <span className="flex items-center gap-3">
                          <Icon className={`h-5 w-5 ${item.color}`} aria-hidden="true" />
                          <span>{item.label}</span>
                        </span>
                        <ChevronLeft className="h-4 w-4 text-slate-400" aria-hidden="true" />
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={handleOpenFavorites}
                    className="flex min-h-[48px] w-full items-center justify-between gap-3 rounded-2xl px-4 py-2.5 text-right text-sm font-bold text-rose-700 transition-colors hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/40 cursor-pointer"
                  >
                    <span className="flex items-center gap-3">
                      <Heart className="h-5 w-5 fill-rose-500 text-rose-500" aria-hidden="true" />
                      <span>المفضلة والمحفوظات</span>
                    </span>
                    <ChevronLeft className="h-4 w-4 text-rose-400" aria-hidden="true" />
                  </button>
                </div>

                {/* Group 2: Commerce & Opportunities (Compact 2-Col Grid) */}
                <div className="space-y-1.5 border-t border-slate-100 dark:border-slate-800 pt-3">
                  <div className="px-2.5 text-[11px] font-black text-amber-700 dark:text-amber-400">
                    السوق والفرص والعروض
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { tab: 'marketplace', label: 'سوق شها', icon: Store, color: 'text-amber-600 dark:text-amber-400' },
                      { tab: 'realestate', label: 'العقارات', icon: Building, color: 'text-emerald-600 dark:text-emerald-400' },
                      { tab: 'jobs', label: 'الوظائف', icon: Briefcase, color: 'text-sky-600 dark:text-sky-400' },
                      { tab: 'orders', label: 'السلة والطلبات', icon: ShoppingBag, color: 'text-emerald-600 dark:text-emerald-400' },
                      { tab: 'ads', label: 'عروض شها', icon: Megaphone, color: 'text-amber-600 dark:text-amber-400' }
                    ].map(item => {
                      const Icon = item.icon;
                      const active = activeTab === item.tab;
                      return (
                        <button
                          key={item.tab}
                          type="button"
                          onClick={() => handleNav(item.tab)}
                          className={`flex items-center gap-2 rounded-2xl px-3 py-2.5 text-right text-xs font-black border transition-all cursor-pointer ${
                            active
                              ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                              : 'bg-slate-50/90 dark:bg-slate-800/70 border-slate-200/70 dark:border-slate-700/70 text-slate-800 dark:text-slate-100 hover:border-emerald-400'
                          }`}
                        >
                          <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-white' : item.color}`} aria-hidden="true" />
                          <span className="truncate">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Group 3: Emergency & Community */}
                <div className="space-y-1 border-t border-slate-100 dark:border-slate-800 pt-3">
                  <div className="px-2.5 pb-1 text-[11px] font-black text-rose-600 dark:text-rose-400">
                    الطوارئ والعمل المجتمعي
                  </div>
                  {[
                    { tab: 'emergency', label: 'طوارئ شها والنجدة', icon: PhoneCall, cls: 'text-red-700 dark:text-red-300', bg: 'bg-red-50 dark:bg-red-950/60' },
                    { tab: 'blood', label: 'بنك متبرعي الدم بشها', icon: Droplet, cls: 'text-rose-700 dark:text-rose-300', bg: 'bg-rose-50 dark:bg-rose-950/60' },
                    { tab: 'sadaqah', label: 'صدقة جارية لأهل شها', icon: Heart, cls: 'text-emerald-800 dark:text-amber-300', bg: 'bg-emerald-50 dark:bg-emerald-950/60' },
                    { tab: 'charity', label: 'مبادرات تواصل الخيرية', icon: Heart, cls: 'text-emerald-700 dark:text-emerald-300', bg: 'bg-emerald-50 dark:bg-emerald-950/60' }
                  ].map(item => {
                    const Icon = item.icon;
                    const active = activeTab === item.tab;
                    return (
                      <button
                        key={item.tab}
                        type="button"
                        onClick={() => handleNav(item.tab)}
                        className={drawerItemClass(
                          active,
                          `${item.bg} font-black ${item.cls}`,
                          `${item.cls} hover:bg-slate-50 dark:hover:bg-slate-800`
                        )}
                      >
                        <span className="flex items-center gap-3">
                          <Icon className="h-5 w-5" aria-hidden="true" />
                          <span>{item.label}</span>
                        </span>
                        <ChevronLeft className="h-4 w-4 opacity-50" aria-hidden="true" />
                      </button>
                    );
                  })}
                </div>

                {/* Group 4: Account, Workspace & Settings */}
                <div className="space-y-1.5 border-t border-slate-100 dark:border-slate-800 pt-3">
                  <div className="px-2.5 pb-1 text-[11px] font-black text-slate-500 dark:text-slate-400">
                    حسابي ومساحة العمل
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { tab: 'account', label: 'حسابي', icon: User },
                      { tab: 'workspace', label: 'مساحة العمل', icon: Layers },
                      { tab: 'wallet', label: 'المحفظة', icon: Wallet },
                      { tab: 'about', label: 'حول شها ون', icon: Info }
                    ].map(item => {
                      const Icon = item.icon;
                      const active = activeTab === item.tab;
                      return (
                        <button
                          key={item.tab}
                          type="button"
                          onClick={() => handleNav(item.tab)}
                          className={`flex items-center gap-2 rounded-2xl px-3 py-2.5 text-right text-xs font-black border transition-all cursor-pointer ${
                            active
                              ? 'bg-slate-900 dark:bg-emerald-600 text-white border-transparent'
                              : 'bg-slate-50/90 dark:bg-slate-800/70 border-slate-200/70 dark:border-slate-700/70 text-slate-700 dark:text-slate-200 hover:border-emerald-400'
                          }`}
                        >
                          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span className="truncate">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={(e) => toggleTheme(e)}
                    className="flex min-h-[46px] w-full items-center justify-between gap-3 rounded-2xl border border-slate-200/70 px-4 py-2.5 text-right text-xs font-black text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      {theme === 'dark' ? (
                        <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
                      ) : (
                        <Moon className="h-4 w-4 text-slate-700 dark:text-slate-200" aria-hidden="true" />
                      )}
                      <span>{theme === 'dark' ? 'التحويل للوضع النهاري' : 'التحويل للوضع الليلي'}</span>
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {theme === 'dark' ? 'ليلي' : 'نهاري'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSidebarOpen(false);
                      onOpenAddService();
                    }}
                    className="flex min-h-[50px] w-full items-center justify-between rounded-2xl bg-gradient-to-l from-emerald-600 to-teal-600 px-4 py-3 text-right text-sm font-black text-white shadow-sm transition-all hover:from-emerald-700 hover:to-teal-700 cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <PlusCircle className="h-5 w-5" aria-hidden="true" />
                      <span>إضافة رقم أو خدمة جديدة</span>
                    </span>
                    <span className="rounded-lg bg-white/20 px-2 py-0.5 text-[11px]">مجاناً</span>
                  </button>
                </div>

                {/* Admin-only section */}
                {isAdmin && (
                  <div className="mt-3 border-t border-amber-200/60 pt-4 dark:border-amber-900/60">
                    <div className="flex items-center justify-between px-3 py-1 text-xs font-black uppercase tracking-wider text-amber-700 dark:text-amber-400">
                      <span>إدارة النظام</span>
                      <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:text-amber-300">
                        مصرح
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleNav('admin')}
                      className={`mt-1 flex min-h-[56px] w-full items-center justify-between rounded-2xl px-4 py-3 text-right transition-all ${
                        activeTab === 'admin'
                          ? 'bg-amber-500 font-black text-slate-950 shadow-md'
                          : 'bg-amber-50 text-amber-900 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-200 dark:hover:bg-amber-900/60'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <ShieldCheck className="h-[22px] w-[22px] text-amber-600 dark:text-amber-400" aria-hidden="true" />
                        <span>
                          <span className="block text-[15px] font-black">لوحة تحكم المشرف</span>
                          <span className="block text-xs font-normal opacity-80">
                            {adminSession?.role === 'owner' ? 'صلاحيات المالك الكاملة' : 'صلاحيات المشرف'}
                          </span>
                        </span>
                      </span>
                      {pendingRequestsCount > 0 && (
                        <span className="rounded-full bg-red-600 px-2 py-0.5 text-xs font-black text-white animate-pulse">
                          {pendingRequestsCount}
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSidebarOpen(false);
                        setLogoutConfirmMode('admin');
                      }}
                      className="mt-1 flex min-h-[48px] w-full items-center gap-2.5 rounded-2xl px-4 py-2.5 text-right text-sm font-bold text-red-700 transition-colors hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-950/40 cursor-pointer"
                    >
                      <LogOut className="h-5 w-5" aria-hidden="true" />
                      <span>تسجيل خروج المشرف</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Drawer footer */}
            <div className="border-t border-slate-100 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-900/80 space-y-2.5">
              <button
                type="button"
                onClick={handleToggleSeniorMode}
                aria-pressed={seniorMode}
                className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-2xl px-3.5 py-2 text-xs font-black border transition-colors cursor-pointer ${
                  seniorMode
                    ? 'bg-emerald-700 text-white border-emerald-600 shadow-xs'
                    : 'bg-white/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 border-slate-200/80 dark:border-slate-700 hover:border-emerald-400'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <Eye className="h-4 w-4" aria-hidden="true" />
                  <span>وضع كبار السن (خط كبير وواضح)</span>
                </span>
                <span className="text-[10.5px] px-2 py-0.5 rounded-full bg-black/10 dark:bg-white/10">
                  {seniorMode ? 'مفعّل ✓' : 'إيقاف'}
                </span>
              </button>

              {currentUser ? (
                <div className="flex items-center justify-between gap-2">
                  <div className="max-w-[190px] truncate text-sm text-slate-600 dark:text-slate-300">
                    {currentUser.displayName || currentUser.email}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSidebarOpen(false);
                      setLogoutConfirmMode('user');
                    }}
                    className="flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-bold text-red-700 transition-colors hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-950/40 cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    <span>خروج</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => {
                      void handleGoogleSignIn();
                    }}
                    disabled={googleLoading}
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-2.5 text-sm font-bold text-slate-800 shadow-xs transition-colors hover:border-blue-400 disabled:cursor-wait disabled:opacity-70 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                  >
                    {googleLoading ? (
                      <Loader2 className="h-5 w-5 animate-spin text-blue-700 dark:text-blue-300" aria-hidden="true" />
                    ) : (
                      <LogIn className="h-5 w-5 text-blue-700 dark:text-blue-300" aria-hidden="true" />
                    )}
                    <span>{googleLoading ? 'جارٍ الاتصال بـ Google…' : 'تسجيل الدخول بـ Google'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSidebarOpen(false);
                      onOpenAdminLogin();
                    }}
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/60 text-xs font-bold text-emerald-800 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/60 transition-colors cursor-pointer"
                  >
                    <LogIn className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    <span>تسجيل الدخول أو إنشاء حساب</span>
                  </button>
                </div>
              )}

              <p className="mt-2 text-center text-xs font-medium text-slate-500 dark:text-slate-400">
                منصة شها ون الرسمية © {new Date().getFullYear()}
              </p>
            </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Custom Liquid Glass Confirmation Dialog for Sign-Out */}
      <ConfirmDialog
        isOpen={logoutConfirmMode !== null}
        variant="logout"
        title={logoutConfirmMode === 'admin' ? 'تأكيد خروج المشرف' : 'تأكيد تسجيل الخروج'}
        description={
          logoutConfirmMode === 'admin'
            ? 'هل أنت متأكد من إنهاء جلسة إدارة المنصة؟ ستحتاج لإعادة تسجيل الدخول للوصول إلى لوحة التحكم.'
            : 'هل أنت متأكد من تسجيل الخروج من حسابك في شها ون؟ تبقى تفضيلاتك وبياناتك المحلية محفوظة بأمان.'
        }
        confirmLabel="نعم، تسجيل الخروج"
        cancelLabel="إلغاء"
        onConfirm={async () => {
          const mode = logoutConfirmMode;
          setLogoutConfirmMode(null);
          if (mode === 'admin') {
            adminLogout();
            notify('تم تسجيل خروج المشرف بنجاح', 'info');
            if (activeTab === 'admin') onNavigateTab('home');
          } else if (mode === 'user') {
            await signOut();
            notify('تم تسجيل الخروج بنجاح', 'info');
            if (activeTab === 'admin') onNavigateTab('home');
          }
        }}
        onCancel={() => setLogoutConfirmMode(null)}
      />
    </>
  );
};

// Copyright (c) 2026 MeDoAnDrOiD. All Rights Reserved.
