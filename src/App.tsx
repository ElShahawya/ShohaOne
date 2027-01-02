// DevMeDoAnDrOiD
import React, { lazy, Suspense, useState, useEffect } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { DirectoryProvider, useDirectory } from './context/DirectoryContext';
import { AccessControlProvider } from './context/AccessControlContext';
import { CommunityHubProvider } from './context/CommunityHubContext';
import { WorkspaceProvider } from './context/WorkspaceContext';
import { LiveUpdatesProvider, useLiveUpdates } from './context/LiveUpdatesContext';
import { SadaqahProvider } from './context/SadaqahContext';
import { enableGlobalHorizontalWheelScroll } from './utils/horizontalScroll';
import { initSecurityShield } from './utils/securityShield';
import { Header } from './components/layout/Header';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { Footer } from './components/layout/Footer';
import { LiveBroadcastBanner } from './components/common/LiveBroadcastBanner';

function isChunkLoadError(err: unknown): boolean {
  const msg = String(err instanceof Error ? err.message : err || '').toLowerCase();
  return (
    msg.includes('failed to fetch dynamically imported module') ||
    msg.includes('importing a module script failed') ||
    msg.includes('loading chunk') ||
    msg.includes('chunkloaderror') ||
    msg.includes('dynamically imported module')
  );
}

function lazyWithRetry<T extends React.ComponentType<any>>(
  factory: () => Promise<{ default: T }>
): React.LazyExoticComponent<T> {
  return lazy(async () => {
    try {
      return await factory();
    } catch (err) {
      if (typeof window !== 'undefined' && isChunkLoadError(err)) {
        const key = 'shaha_chunk_reload_at';
        const last = Number(sessionStorage.getItem(key) || '0');
        const now = Date.now();
        if (now - last > 15000) {
          sessionStorage.setItem(key, String(now));
          try {
            if ('caches' in window) {
              const names = await caches.keys();
              await Promise.all(names.map(n => caches.delete(n)));
            }
          } catch {}
          window.location.reload();
          return new Promise(() => {}) as never;
        }
      }
      throw err;
    }
  });
}

// Pages are code-split so the first paint only loads what the visitor needs.
const HomePage = lazyWithRetry(() => import('./pages/HomePage').then(m => ({ default: m.HomePage })));
const CategoriesPage = lazyWithRetry(() => import('./pages/CategoriesPage').then(m => ({ default: m.CategoriesPage })));
const CategoryPage = lazyWithRetry(() => import('./pages/CategoryPage').then(m => ({ default: m.CategoryPage })));
const ListingDetailPage = lazyWithRetry(() => import('./pages/ListingDetailPage').then(m => ({ default: m.ListingDetailPage })));
const EmergencyPage = lazyWithRetry(() => import('./pages/EmergencyPage').then(m => ({ default: m.EmergencyPage })));
const AboutPage = lazyWithRetry(() => import('./pages/AboutPage').then(m => ({ default: m.AboutPage })));
const BloodBankPage = lazyWithRetry(() => import('./pages/BloodBankPage').then(m => ({ default: m.BloodBankPage })));
const CharityPage = lazyWithRetry(() => import('./pages/CharityPage').then(m => ({ default: m.CharityPage })));
const OffersAdsPage = lazyWithRetry(() => import('./pages/OffersAdsPage').then(m => ({ default: m.OffersAdsPage })));
const NewsPage = lazyWithRetry(() => import('./pages/NewsPage').then(m => ({ default: m.NewsPage })));
const MarketplacePage = lazyWithRetry(() => import('./pages/MarketplacePage').then(m => ({ default: m.MarketplacePage })));
const RealEstatePage = lazyWithRetry(() => import('./pages/RealEstatePage').then(m => ({ default: m.RealEstatePage })));
const JobsPage = lazyWithRetry(() => import('./pages/JobsPage').then(m => ({ default: m.JobsPage })));
const OrdersPage = lazyWithRetry(() => import('./pages/OrdersPage').then(m => ({ default: m.OrdersPage })));
const WalletPage = lazyWithRetry(() => import('./pages/WalletPage').then(m => ({ default: m.WalletPage })));
const AccountPage = lazyWithRetry(() => import('./pages/AccountPage').then(m => ({ default: m.AccountPage })));
const ProviderDashboardPage = lazyWithRetry(() => import('./pages/ProviderDashboardPage').then(m => ({ default: m.ProviderDashboardPage })));
const WorkspacePage = lazyWithRetry(() => import('./pages/WorkspacePage').then(m => ({ default: m.WorkspacePage })));
const TrainsPage = lazyWithRetry(() => import('./pages/TrainsPage').then(m => ({ default: m.TrainsPage })));
const SadaqahPage = lazyWithRetry(() => import('./pages/SadaqahPage').then(m => ({ default: m.SadaqahPage })));
const ChatPage = lazyWithRetry(() => import('./pages/ChatPage').then(m => ({ default: m.ChatPage })));

// Admin & modals are loaded on demand.
const AdminLoginModal = lazyWithRetry(() => import('./components/admin/AdminLoginModal').then(m => ({ default: m.AdminLoginModal })));
const AdminDashboard = lazyWithRetry(() => import('./components/admin/AdminDashboard').then(m => ({ default: m.AdminDashboard })));
const AddServiceModal = lazyWithRetry(() => import('./components/modals/AddServiceModal').then(m => ({ default: m.AddServiceModal })));
const ReportModal = lazyWithRetry(() => import('./components/modals/ReportModal').then(m => ({ default: m.ReportModal })));
const AdPopupModal = lazyWithRetry(() => import('./components/ads/AdPopupModal').then(m => ({ default: m.AdPopupModal })));
const FloatingAdWidget = lazyWithRetry(() => import('./components/ads/FloatingAdWidget').then(m => ({ default: m.FloatingAdWidget })));
const ContactAdminModal = lazyWithRetry(() => import('./components/contact/ContactAdminModal').then(m => ({ default: m.ContactAdminModal })));
const SpotlightSearchModal = lazyWithRetry(() => import('./components/common/SpotlightSearchModal').then(m => ({ default: m.SpotlightSearchModal })));
const ShahaAssistantWidget = lazyWithRetry(() => import('./components/assistant/ShahaAssistantWidget').then(m => ({ default: m.ShahaAssistantWidget })));
const OnboardingModal = lazyWithRetry(() => import('./components/onboarding/OnboardingModal').then(m => ({ default: m.OnboardingModal })));

import { ToastContainer, ToastMessage, ToastType } from './components/common/Toast';
import { GlobalConfirmHost } from './components/common/GlobalConfirmHost';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { NetworkStatusBanner } from './components/common/NetworkStatusBanner';
import { ScrollToTopButton } from './components/common/ScrollToTopButton';
import { ListingGridSkeleton, ListingDetailSkeleton } from './components/common/SkeletonLoaders';
import { recordRecentlyViewed } from './components/common/RecentlyViewedBar';
import { SplashScreen, shouldShowSplashScreen } from './components/common/SplashScreen';
import { PullToRefresh } from './components/common/PullToRefresh';

// Utilities
import { AppRoute, parseCurrentRoute, navigateTo, updateSeoMeta } from './utils/navigation';
import { initForegroundPushListener, syncPushTokenForCurrentUser } from './utils/pushNotifications';
import { useAppInstallState } from './hooks/useAppInstallState';
import { scheduleIdleTask } from './lib/net';
import { Listing, AdminMessageTopic } from './types';
import { ShieldCheck, X, AlertTriangle, Smartphone } from 'lucide-react';

function DirectoryMain() {
  const { isAdmin, isOnline, isInitializing, listings, refreshData } = useDirectory();
  const { isStandalone, isInstalled } = useAppInstallState();
  const [showInitialSplash, setShowInitialSplash] = useState(() => shouldShowSplashScreen());
  const [splashTimedOut, setSplashTimedOut] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setSplashTimedOut(true), 900);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    return initSecurityShield();
  }, []);

  // Route State synchronized with Browser URL (History API)
  const { refreshLiveUpdates } = useLiveUpdates();
  const [currentRoute, setCurrentRoute] = useState<AppRoute>(() => parseCurrentRoute());

  // Modals state
  const [isSpotlightOpen, setIsSpotlightOpen] = useState(false);
  const [isAddServiceOpen, setIsAddServiceOpen] = useState(false);
  const [defaultAddCatId, setDefaultAddCatId] = useState<string | undefined>(undefined);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [targetListingForReport, setTargetListingForReport] = useState<Listing | null>(null);
  const [isAdminLoginOpen, setIsAdminLoginOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'signin' | 'signup' | 'reset'>('signin');
  const [authModalContext, setAuthModalContext] = useState<'admin' | 'user'>('admin');
  const [isContactAdminOpen, setIsContactAdminOpen] = useState(false);
  const [contactAdminTopic, setContactAdminTopic] = useState<AdminMessageTopic>('inquiry');
  const [contactAdminSubject, setContactAdminSubject] = useState('');
  const [assistantOpenTrigger, setAssistantOpenTrigger] = useState(false);

  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showInstallBanner, setShowInstallBanner] = useState(false);
  const [ambientReady, setAmbientReady] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setAmbientReady(true), 700);
    return () => window.clearTimeout(timer);
  }, []);

  // Toasts (supports rich Liquid Glass notifications with optional title & deep-link action)
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = (
    message: string,
    type: ToastType = 'success',
    extra?: { title?: string; actionLabel?: string; onAction?: () => void; durationMs?: number }
  ) => {
    const id = 'toast_' + Date.now() + Math.random().toString(36).substring(2, 5);
    const duration = extra?.durationMs ?? (extra?.actionLabel ? 6500 : 4200);
    setToasts(prev => [...prev.slice(-3), { id, message, type, ...extra }]);
    window.setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, duration);
  };

  const removeToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  // Allow any module (auth, network helpers) to surface a toast without prop drilling.
  useEffect(() => {
    const handleToastEvent = (event: Event) => {
      const detail = (
        event as CustomEvent<{
          message?: string;
          title?: string;
          type?: ToastType;
          actionLabel?: string;
        }>
      ).detail;
      if (detail?.message) addToast(detail.message, detail.type ?? 'info', { title: detail.title });
    };
    window.addEventListener('shaha_toast', handleToastEvent);
    return () => window.removeEventListener('shaha_toast', handleToastEvent);
  }, []);

  // Foreground FCM + Service Worker deep-link navigation listener (deduplicated)
  useEffect(() => {
    const navigateFromTarget = (targetPage?: string, url?: string) => {
      const page = (targetPage || '').trim();
      const validPages = new Set([
        'home', 'categories', 'emergency', 'trains', 'news', 'ads', 'blood',
        'charity', 'sadaqah', 'marketplace', 'realestate', 'jobs', 'orders',
        'wallet', 'chat', 'account', 'workspace', 'about'
      ]);
      if (page && validPages.has(page)) {
        navigateTo({ page } as AppRoute);
        return;
      }
      if (url && url !== './') {
        try {
          const parsed = new URL(url, window.location.href);
          const p = parsed.searchParams.get('page') || '';
          if (p && validPages.has(p)) {
            navigateTo({ page: p } as AppRoute);
            return;
          }
        } catch {}
      }
      navigateTo({ page: 'home' });
    };

    const cleanup = initForegroundPushListener({
      onPushReceived: payload => {
        addToast(payload.body || 'لديك إشعار جديد من منصة شها ون', payload.urgent ? 'warning' : 'info', {
          title: payload.title,
          actionLabel: payload.targetPage ? 'فتح الآن' : undefined,
          onAction: payload.targetPage ? () => navigateFromTarget(payload.targetPage, payload.url) : undefined,
          durationMs: 7000
        });
      },
      onDeepLinkNavigate: target => {
        navigateFromTarget(target.targetPage, target.url);
      }
    });

    // Silently sync FCM token on startup if permission is already granted
    void syncPushTokenForCurrentUser();

    return cleanup;
  }, []);

  useEffect(() => {
    return enableGlobalHorizontalWheelScroll();
  }, []);

  // Warm up core route chunks during browser idle time for instant tab transitions
  useEffect(() => {
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    if (conn?.saveData || conn?.effectiveType === '2g' || conn?.effectiveType === 'slow-2g') {
      return;
    }
    return scheduleIdleTask(() => {
      void import('./pages/CategoriesPage');
      void import('./pages/NewsPage');
      void import('./pages/EmergencyPage');
      void import('./pages/AboutPage');
    }, 3500);
  }, []);

  const handleCopyPhone = (phone: string) => {
    navigator.clipboard.writeText(phone);
    addToast(`تم نسخ الرقم (${phone}) إلى الحافظة بنجاح!`, 'success');
  };

  // Listen to popstate (Back/Forward buttons) & custom navigation event
  useEffect(() => {
    const handleUrlChange = () => {
      const parsed = parseCurrentRoute();
      setCurrentRoute(parsed);
    };

    window.addEventListener('popstate', handleUrlChange);
    window.addEventListener('shaha_navigate', handleUrlChange);

    return () => {
      window.removeEventListener('popstate', handleUrlChange);
      window.removeEventListener('shaha_navigate', handleUrlChange);
    };
  }, []);

  // Global Keyboard Shortcut: Ctrl+K / Cmd+K for Spotlight Universal Search
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSpotlightOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  // Update SEO Meta on route change
  useEffect(() => {
    switch (currentRoute.page) {
      case 'home':
        updateSeoMeta('الرئيسية | SHAHA ONE - شها ون', 'منصتك الرقمية المتكاملة لخدمات أهالي شها - شها كلها.. أقرب وأسهل في مكان واحد');
        break;
      case 'categories':
        updateSeoMeta('أقسام وتصنيفات شها ون', 'تصفح كافة التخصصات والخدمات المنظمة في منصة شها ون');
        break;
      case 'emergency':
        updateSeoMeta('أرقام الطوارئ السريعة', 'أرقام الإسعاف، النجدة، المطافي، وطوارئ الكهرباء والمياه بشها والدقهلية');
        break;
      case 'blood':
        updateSeoMeta('بنك الدم التطوعي', 'متبرعو ونداءات بنك الدم لإنقاذ الحالات الحرجة في شها');
        break;
      case 'charity':
        updateSeoMeta('المبادرات الخيرية', 'مبادرات التكافل والتضامن الاجتماعي بأيدي أهالي شها');
        break;
      case 'about':
        updateSeoMeta('عن منصة شها ون', 'نبذة عن المنصة والخدمات المجتمعية بقرية شها');
        break;
      case 'admin':
        updateSeoMeta('لوحة تحكم المشرف');
        break;
    }
  }, [currentRoute.page]);

  // Strict PWA Install detection: NEVER show banner if app is already installed or running as PWA/TWA
  useEffect(() => {
    let cancelled = false;

    const isInstalledSync = (): boolean => {
      if (typeof window === 'undefined') return true;
      const standaloneDisplay =
        window.matchMedia?.('(display-mode: standalone)').matches ||
        window.matchMedia?.('(display-mode: fullscreen)').matches ||
        window.matchMedia?.('(display-mode: minimal-ui)').matches ||
        Boolean((window.navigator as { standalone?: boolean }).standalone) ||
        document.referrer.startsWith('android-app://');

      if (standaloneDisplay) {
        try {
          localStorage.setItem('shaha_pwa_installed', '1');
        } catch {}
        return true;
      }

      try {
        if (
          localStorage.getItem('shaha_pwa_installed') === '1' ||
          localStorage.getItem('shaha_pwa_dismissed') === '1'
        ) {
          return true;
        }
      } catch {}

      return false;
    };

    const isInstalledAsync = async (): Promise<boolean> => {
      if (isInstalledSync()) return true;
      const nav = navigator as Navigator & { getInstalledRelatedApps?: () => Promise<unknown[]> };
      if (typeof nav.getInstalledRelatedApps === 'function') {
        try {
          const apps = await nav.getInstalledRelatedApps();
          if (Array.isArray(apps) && apps.length > 0) {
            try {
              localStorage.setItem('shaha_pwa_installed', '1');
            } catch {}
            return true;
          }
        } catch {}
      }
      return false;
    };

    if (isInstalledSync()) {
      setShowInstallBanner(false);
      return;
    }

    // Pre-check related apps on mount so we hide immediately if installed
    void isInstalledAsync().then(installed => {
      if (!cancelled && installed) setShowInstallBanner(false);
    });

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      void isInstalledAsync().then(installed => {
        if (cancelled || installed) {
          setShowInstallBanner(false);
          setDeferredPrompt(null);
          return;
        }
        setDeferredPrompt(e);
        setShowInstallBanner(true);
      });
    };

    const handleAppInstalled = () => {
      try {
        localStorage.setItem('shaha_pwa_installed', '1');
      } catch {}
      setShowInstallBanner(false);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      cancelled = true;
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallApp = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      try {
        localStorage.setItem('shaha_pwa_installed', '1');
      } catch {}
      setShowInstallBanner(false);
      addToast('شكراً لتثبيت تطبيق منصة شها ون على هاتفك!', 'success');
    }
    setDeferredPrompt(null);
  };

  // Compute active navigation tab for Header & MobileBottomNav
  const activeTabKey = currentRoute.page;

  // Handle Admin Dashboard Route
  if (currentRoute.page === 'admin' && isAdmin) {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
            <div className="text-center space-y-3">
              <div className="w-12 h-12 mx-auto rounded-2xl border-4 border-blue-600 border-t-transparent animate-spin" />
              <p className="text-sm font-bold text-slate-500">جارٍ تحميل لوحة التحكم…</p>
            </div>
          </div>
        }
      >
        <AdminDashboard
          onClose={() => navigateTo({ page: 'home' })}
          onSuccessToast={(msg) => addToast(msg, 'success')}
        />
        <ToastContainer toasts={toasts} onRemove={removeToast} />
      </Suspense>
    );
  }

  if (currentRoute.page === 'admin' && !isAdmin) {
    return (
      <>
        <Suspense
          fallback={
            <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
              <div className="text-center space-y-3">
                <div className="w-12 h-12 mx-auto rounded-2xl border-4 border-blue-600 border-t-transparent animate-spin" />
                <p className="text-sm font-bold text-slate-500">جارٍ تجهيز بوابة الدخول…</p>
              </div>
            </div>
          }
        >
          <AdminLoginModal
            isOpen={true}
            variant="page"
            onClose={() => navigateTo({ page: 'home' })}
            onLoginSuccess={() => {
              addToast('مرحباً بك في لوحة تحكم منصة شها ون!', 'success');
            }}
          />
        </Suspense>
        <ToastContainer toasts={toasts} onRemove={removeToast} />
      </>
    );
  }

  const handleGlobalNavigateTab = (tab: string) => {
    if (tab === 'home') navigateTo({ page: 'home' });
    else if (tab === 'categories') navigateTo({ page: 'categories' });
    else if (tab === 'news') navigateTo({ page: 'news' });
    else if (tab === 'emergency') navigateTo({ page: 'emergency' });
    else if (tab === 'blood') navigateTo({ page: 'blood' });
    else if (tab === 'charity') navigateTo({ page: 'charity' });
    else if (tab === 'ads' || tab === 'offers') navigateTo({ page: 'ads' });
    else if (tab === 'marketplace') navigateTo({ page: 'marketplace' });
    else if (tab === 'realestate') navigateTo({ page: 'realestate' });
    else if (tab === 'jobs') navigateTo({ page: 'jobs' });
    else if (tab === 'orders') navigateTo({ page: 'orders' });
    else if (tab === 'wallet') navigateTo({ page: 'wallet' });
    else if (tab === 'account') navigateTo({ page: 'account' });
    else if (tab === 'provider') navigateTo({ page: 'provider' });
    else if (tab === 'chat') navigateTo({ page: 'chat' });
    else if (tab === 'workspace') navigateTo({ page: 'workspace' });
    else if (tab === 'trains') navigateTo({ page: 'trains' });
    else if (tab === 'sadaqah') navigateTo({ page: 'sadaqah' });
    else if (tab === 'about') navigateTo({ page: 'about' });
    else if (tab === 'admin') navigateTo({ page: 'admin' });
  };

  // Root tabs keep the native bottom tab bar; all sub-screens open FULL-SCREEN on mobile & desktop
  const isRootTab =
    currentRoute.page === 'home' ||
    currentRoute.page === 'categories' ||
    currentRoute.page === 'emergency' ||
    currentRoute.page === 'account';
  const isFullScreenSubPage = !isRootTab;

  return (
    <div className="min-h-[100dvh] bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-sans transition-colors duration-200">
      {/* Silicon Valley Grade Initial Splash Screen (First Launch Only) */}
      {showInitialSplash && (
        <SplashScreen onComplete={() => setShowInitialSplash(false)} />
      )}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:right-3 focus:z-[100] focus:px-4 focus:py-2.5 focus:rounded-xl focus:bg-emerald-800 focus:text-white focus:font-bold focus:shadow-lg"
      >
        تخطَّ إلى المحتوى الرئيسي
      </a>

      {!isOnline && (
        <div className="bg-amber-500 text-slate-950 px-4 py-2 text-center text-xs font-black flex items-center justify-center gap-2 z-50">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>أنت حالياً في وضع عدم الاتصال بالإنترنت - يتم عرض البيانات المحفوظة في الذاكرة المحلية</span>
        </div>
      )}

      {showInstallBanner && !isStandalone && !isInstalled && !isFullScreenSubPage && deferredPrompt && (
        <div className="bg-gradient-to-l from-[#062823] via-[#0d3e37] to-slate-950 text-white px-3 sm:px-6 py-2.5 border-b border-emerald-500/25 shadow-sm z-50">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-2xl bg-emerald-500/20 border border-amber-400/40 flex items-center justify-center shrink-0">
                <Smartphone className="w-4 h-4 text-amber-300" />
              </span>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-black truncate">تطبيق شها ون | SHAHA ONE</div>
                <div className="text-[10px] sm:text-xs text-emerald-100/80 truncate">
                  ثبّته على شاشتك الرئيسية لتجربة أسرع والعمل بدون إنترنت
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleInstallApp}
                className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs active:scale-95 transition-all shadow-sm cursor-pointer"
              >
                تثبيت التطبيق
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    localStorage.setItem('shaha_pwa_dismissed', '1');
                  } catch {}
                  setShowInstallBanner(false);
                }}
                className="p-2 hover:bg-white/10 rounded-xl text-white/75 hover:text-white transition-colors cursor-pointer"
                title="إغلاق"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Global Header: shown only on root tabs; ALL sub-pages open true Full-Screen Native */}
      {!isFullScreenSubPage && (
        <Header
          onOpenAddService={() => {
            setDefaultAddCatId(undefined);
            setIsAddServiceOpen(true);
          }}
          onOpenAdminLogin={() => {
            setAuthModalContext('admin');
            setAuthModalTab('signin');
            setIsAdminLoginOpen(true);
          }}
          onOpenSpotlightSearch={() => setIsSpotlightOpen(true)}
          onNavigateTab={handleGlobalNavigateTab}
          activeTab={activeTabKey}
        />
      )}

      {/* Real-time Admin Instant Broadcast Banner */}
      <LiveBroadcastBanner />

      {/* Main Pages Container with Native Spring Pull-To-Refresh */}
      <PullToRefresh
        onRefresh={async () => {
          await Promise.all([refreshData(), refreshLiveUpdates()]);
          addToast('تم تحديث دليل شها ومواعيد القطارات والتحديثات الفورية بنجاح!', 'info');
        }}
      >
        <main
          id="main-content"
          className={
            isFullScreenSubPage
              ? 'w-full max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 pt-0 pb-12 min-h-[100dvh] overflow-x-clip'
              : 'w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 pb-28 md:pb-12 min-h-[75vh] overflow-x-clip'
          }
        >
          <Suspense
            fallback={
              currentRoute.page === 'listing' ? (
                <ListingDetailSkeleton />
              ) : (
                <div className="space-y-4 py-4">
                  <div className="h-8 w-56 rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
                  <ListingGridSkeleton count={6} />
                </div>
              )
            }
          >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${currentRoute.page}-${'categoryId' in currentRoute ? currentRoute.categoryId : ''}-${'listingId' in currentRoute ? currentRoute.listingId : ''}`}
              initial={{ opacity: 0.6 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0.6 }}
              transition={{
                duration: isFullScreenSubPage ? 0.16 : 0.12,
                ease: [0.22, 1, 0.36, 1]
              }}
              className="w-full max-w-full"
            >
          {/* Page 1: HOME */}
        {currentRoute.page === 'home' && (
          <ErrorBoundary moduleName="الصفحة الرئيسية">
            <HomePage
              onSelectListing={(listing) => {
                recordRecentlyViewed(listing);
                navigateTo({ page: 'listing', listingId: listing.id });
              }}
              onOpenAddService={() => {
                setDefaultAddCatId(undefined);
                setIsAddServiceOpen(true);
              }}
              onOpenReport={() => setIsReportOpen(true)}
              onOpenAssistant={() => setAssistantOpenTrigger(true)}
              onCopyPhone={handleCopyPhone}
              onShowToast={addToast}
            />
          </ErrorBoundary>
        )}

        {/* Page 2: CATEGORIES LIST */}
        {currentRoute.page === 'categories' && (
          <ErrorBoundary moduleName="أقسام الدليل">
            <CategoriesPage />
          </ErrorBoundary>
        )}

        {/* Page 3: INDEPENDENT CATEGORY PAGE */}
        {currentRoute.page === 'category' && (
          <ErrorBoundary moduleName={`قسم الخدمة: ${currentRoute.categoryId}`}>
            <CategoryPage
              categoryId={currentRoute.categoryId}
              initialSubcategory={currentRoute.subcategory}
              onSelectListing={(listing) => {
                recordRecentlyViewed(listing);
                navigateTo({ page: 'listing', listingId: listing.id });
              }}
              onOpenAddService={(catId) => {
                setDefaultAddCatId(catId);
                setIsAddServiceOpen(true);
              }}
              onCopyPhone={handleCopyPhone}
              onShowToast={addToast}
            />
          </ErrorBoundary>
        )}

        {/* Page 4: INDEPENDENT LISTING DETAIL PAGE */}
        {currentRoute.page === 'listing' && (
          <ErrorBoundary moduleName="تفاصيل الخدمة">
            <ListingDetailPage
              listingId={currentRoute.listingId}
              onCopyPhone={handleCopyPhone}
              onOpenReport={(item) => {
                setTargetListingForReport(item);
                setIsReportOpen(true);
              }}
              onShowToast={addToast}
            />
          </ErrorBoundary>
        )}

        {/* Page 5: EMERGENCY DIRECTORY */}
        {currentRoute.page === 'emergency' && (
          <ErrorBoundary moduleName="دليل أرقام الطوارئ">
            <EmergencyPage
              onCopyPhone={handleCopyPhone}
              onShowToast={addToast}
            />
          </ErrorBoundary>
        )}

        {/* Page 6: BLOOD BANK */}
        {currentRoute.page === 'blood' && (
          <ErrorBoundary moduleName="بنك الدم التطوعي">
            <BloodBankPage onShowToast={addToast} />
          </ErrorBoundary>
        )}

        {/* Page 7: CHARITY INITIATIVES */}
        {currentRoute.page === 'charity' && (
          <ErrorBoundary moduleName="المبادرات الخيرية">
            <CharityPage onShowToast={addToast} />
          </ErrorBoundary>
        )}

        {/* Page 8: ABOUT SHAHA ONE */}
        {currentRoute.page === 'about' && (
          <ErrorBoundary moduleName="حول شها ون">
            <AboutPage
              onOpenAddService={() => {
                setDefaultAddCatId(undefined);
                setIsAddServiceOpen(true);
              }}
              onOpenReport={() => setIsReportOpen(true)}
              onOpenContactAdmin={() => {
                setContactAdminTopic('inquiry');
                setContactAdminSubject('');
                setIsContactAdminOpen(true);
              }}
            />
          </ErrorBoundary>
        )}

        {/* Page 9: VILLAGE OFFERS & PINNED ADS SHOWCASE */}
        {currentRoute.page === 'ads' && (
          <ErrorBoundary moduleName="عروض وإعلانات شها">
            <OffersAdsPage />
          </ErrorBoundary>
        )}

        {/* Page 10: STANDALONE VILLAGE NEWS & ANNOUNCEMENTS PAGE */}
        {currentRoute.page === 'news' && (
          <ErrorBoundary moduleName="أخبار وتنويهات شها">
            <NewsPage
              initialCategory={currentRoute.category}
              initialArticleId={currentRoute.articleId}
            />
          </ErrorBoundary>
        )}

        {/* Page 11: MARKETPLACE */}
        {currentRoute.page === 'marketplace' && (
          <ErrorBoundary moduleName="سوق شها">
            <MarketplacePage onShowToast={addToast} />
          </ErrorBoundary>
        )}

        {/* Page 12: REAL ESTATE */}
        {currentRoute.page === 'realestate' && (
          <ErrorBoundary moduleName="عقارات شها">
            <RealEstatePage onShowToast={addToast} />
          </ErrorBoundary>
        )}

        {/* Page 13: JOBS */}
        {currentRoute.page === 'jobs' && (
          <ErrorBoundary moduleName="وظائف شها">
            <JobsPage onShowToast={addToast} />
          </ErrorBoundary>
        )}

        {/* Page 14: ORDERS, MULTI-STORE CART & CASHBACK */}
        {currentRoute.page === 'orders' && (
          <ErrorBoundary moduleName="السلة والطلبات والكاش باك">
            <OrdersPage onShowToast={addToast} />
          </ErrorBoundary>
        )}

        {/* Page 15: PERSONAL BUDGET WALLET */}
        {currentRoute.page === 'wallet' && (
          <ErrorBoundary moduleName="المحفظة الشخصية">
            <WalletPage />
          </ErrorBoundary>
        )}

        {/* Page 16: USER ACCOUNT, NOTIFICATIONS & SETTINGS */}
        {currentRoute.page === 'account' && (
          <ErrorBoundary moduleName="حسابي والإعدادات">
            <AccountPage
              initialTab={currentRoute.tab}
              onShowToast={addToast}
              onOpenAuthModal={(tab = 'signin') => {
                setAuthModalContext('user');
                setAuthModalTab(tab);
                setIsAdminLoginOpen(true);
              }}
            />
          </ErrorBoundary>
        )}

        {/* Page 17: PROVIDER DASHBOARD & SPECIALIZED WORKFLOWS */}
        {currentRoute.page === 'provider' && (
          <ErrorBoundary moduleName="بوابة مقدمي الخدمات">
            <ProviderDashboardPage
              onShowToast={addToast}
              onOpenAuthModal={(tab = 'signin') => {
                setAuthModalContext('user');
                setAuthModalTab(tab);
                setIsAdminLoginOpen(true);
              }}
            />
          </ErrorBoundary>
        )}

        {/* Page 18: PRIVATE CHAT & MESSAGING */}
        {currentRoute.page === 'chat' && (
          <ErrorBoundary moduleName="المحادثات الخاصة">
            <ChatPage
              initialPartnerId={currentRoute.partnerId}
              initialPartnerName={currentRoute.partnerName}
              onShowToast={addToast}
            />
          </ErrorBoundary>
        )}

        {/* Page 19: INDEPENDENT ISOLATED PRIVATE WORKSPACE */}
        {currentRoute.page === 'workspace' && (
          <ErrorBoundary moduleName="مساحة العمل الخاصة">
            <WorkspacePage
              onShowToast={addToast}
              onOpenAuthModal={(tab = 'signin') => {
                setAuthModalContext('user');
                setAuthModalTab(tab);
                setIsAdminLoginOpen(true);
              }}
            />
          </ErrorBoundary>
        )}

        {/* Page 20: LIVE TRAIN SCHEDULES */}
        {currentRoute.page === 'trains' && (
          <ErrorBoundary moduleName="مواعيد القطارات">
            <TrainsPage onShowToast={addToast} />
          </ErrorBoundary>
        )}

        {/* Page 21: SADAQAH JARIYAH & MEMORIAL PRAYERS */}
        {currentRoute.page === 'sadaqah' && (
          <ErrorBoundary moduleName="صدقة جارية لأهل شها">
            <SadaqahPage
              initialMemorialId={currentRoute.memorialId}
              initialFamily={currentRoute.family}
              initialOwnerUid={currentRoute.ownerUid}
              onShowToast={addToast}
            />
          </ErrorBoundary>
        )}
          </motion.div>
        </AnimatePresence>
        </Suspense>
      </main>
      </PullToRefresh>

      {/* Global Modals (mounted only when needed, loaded on demand) */}
      <Suspense fallback={null}>
        {!showInitialSplash && (
          <OnboardingModal onShowToast={addToast} />
        )}

        {isAddServiceOpen && (
          <AddServiceModal
            isOpen={isAddServiceOpen}
            onClose={() => setIsAddServiceOpen(false)}
            onSuccessToast={(msg) => addToast(msg, 'success')}
            defaultCategoryId={defaultAddCatId}
          />
        )}

        {isReportOpen && (
          <ReportModal
            listing={targetListingForReport}
            isOpen={isReportOpen}
            onClose={() => {
              setIsReportOpen(false);
              setTargetListingForReport(null);
            }}
            onSuccessToast={(msg) => addToast(msg, 'success')}
          />
        )}

        {isAdminLoginOpen && (
          <AdminLoginModal
            isOpen={isAdminLoginOpen}
            initialTab={authModalTab}
            onClose={() => setIsAdminLoginOpen(false)}
            onLoginSuccess={() => {
              if (authModalContext === 'admin') {
                navigateTo({ page: 'admin' });
                addToast('مرحباً بك في لوحة تحكم منصة شها ون!', 'success');
              } else {
                addToast('مرحباً بك في شها ون — تم تسجيل دخولك بأمان!', 'success');
              }
            }}
          />
        )}

        {ambientReady && (
          <>
            <AdPopupModal />
            <FloatingAdWidget />
          </>
        )}
      </Suspense>

      {/* Global Toast Notifications & Liquid Glass Confirm Dialog Host */}
      <ToastContainer toasts={toasts} onRemove={removeToast} />
      <GlobalConfirmHost />

      {/* Global Native Footer: rendered strictly on Homepage only (never on navbar tabs or sub-pages) */}
      {currentRoute.page === 'home' && (
        <Footer
          onNavigateTab={handleGlobalNavigateTab}
          onOpenReport={() => setIsReportOpen(true)}
          onOpenAddService={() => {
            setDefaultAddCatId(undefined);
            setIsAddServiceOpen(true);
          }}
          onOpenContactAdmin={() => {
            setContactAdminTopic('inquiry');
            setContactAdminSubject('');
            setIsContactAdminOpen(true);
          }}
        />
      )}

      <Suspense fallback={null}>
        {/* Internal Admin & Owner Messaging Modal */}
        {isContactAdminOpen && (
          <ContactAdminModal
            isOpen={isContactAdminOpen}
            onClose={() => setIsContactAdminOpen(false)}
            defaultTopic={contactAdminTopic}
            defaultSubject={contactAdminSubject}
            onSuccessToast={(msg) => addToast(msg, 'success')}
          />
        )}

        {/* Spotlight Universal Search Modal */}
        {isSpotlightOpen && (
          <SpotlightSearchModal
            isOpen={isSpotlightOpen}
            onClose={() => setIsSpotlightOpen(false)}
            onSelectListing={(listing) => {
              recordRecentlyViewed(listing);
              navigateTo({ page: 'listing', listingId: listing.id });
            }}
            onCallListing={(listing) => {
              handleCopyPhone(listing.phone);
            }}
            onShowToast={addToast}
          />
        )}
      </Suspense>

      {/* Real-time Network Offline / Online Banner */}
      <NetworkStatusBanner />

      {/* Smooth Scroll-to-Top Floating Action */}
      <ScrollToTopButton />

      {/* Grounded Floating Smart Assistant (Text + Voice) — hidden on workspace, categories & sadaqah */}
      {currentRoute.page !== 'workspace' && currentRoute.page !== 'categories' && currentRoute.page !== 'sadaqah' && (
        <Suspense fallback={null}>
          <ShahaAssistantWidget
            externalOpen={assistantOpenTrigger}
            onExternalOpenHandled={() => setAssistantOpenTrigger(false)}
            onShowToast={addToast}
          />
        </Suspense>
      )}

      {/* Mobile Floating Bottom Navigation (root tabs only; sub-screens run full-screen) */}
      {!isFullScreenSubPage && (
        <MobileBottomNav
          activeTab={activeTabKey}
          onNavigateTab={handleGlobalNavigateTab}
          onOpenAddService={() => {
            setDefaultAddCatId(undefined);
            setIsAddServiceOpen(true);
          }}
        />
      )}

    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <DirectoryProvider>
        <AccessControlProvider>
          <CommunityHubProvider>
            <LiveUpdatesProvider>
              <SadaqahProvider>
                <WorkspaceProvider>
                  <DirectoryMain />
                </WorkspaceProvider>
              </SadaqahProvider>
            </LiveUpdatesProvider>
          </CommunityHubProvider>
        </AccessControlProvider>
      </DirectoryProvider>
    </MotionConfig>
  );
}

// Copyright (c) 2026 MeDoAnDrOiD. All Rights Reserved.
