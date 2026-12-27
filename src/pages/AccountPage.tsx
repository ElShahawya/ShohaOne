import React, { useState, useMemo, useEffect } from 'react';
import {
  User,
  Bell,
  Settings,
  Sun,
  Moon,
  Share2,
  Trash2,
  ShieldCheck,
  CheckCheck,
  Briefcase,
  ShoppingBag,
  Wallet,
  Heart,
  Calendar,
  Percent,
  MessageCircle,
  Crown,
  ChevronLeft,
  Phone,
  LogOut,
  LogIn,
  Activity,
  Lock,
  Sparkles,
  Smartphone,
  Clock,
  Info,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Eye,
  SlidersHorizontal,
  Mail,
  Monitor,
  KeyRound
} from 'lucide-react';
import { useDirectory } from '../context/DirectoryContext';
import { useAccessControl } from '../context/AccessControlContext';
import { useCommunityHub } from '../context/CommunityHubContext';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  ALL_RESTRICTED_FEATURE_KEYS,
  RESTRICTED_FEATURES,
  type RestrictedFeatureKey
} from '../utils/accessControl';
import { getFavoriteIds } from '../utils/favorites';
import { getSeniorMode, setSeniorMode } from '../utils/seniorMode';
import {
  getOrCreateSessionDeviceId,
  listActiveUserSessions,
  revokeDeviceSession,
  revokeOtherDeviceSessions,
  type UserDeviceSession
} from '../utils/sessionManager';
import {
  getPushPermissionState,
  getPushDiagnostics,
  enableDeviceWebPush,
  disableDeviceWebPush,
  sendTestDeviceNotification,
  getAccountPushOptIn,
  setAccountPushOptIn,
  getScheduledReminders,
  addScheduledReminder,
  deleteScheduledReminder,
  checkAndFireDueReminders,
  syncServiceWorkerBackgroundState,
  type PushSupportState,
  type PushDiagnostics,
  type PersonalReminder
} from '../utils/pushNotifications';
import { NativeTopBar } from '../components/common/NativeTopBar';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { PersonalIceCard } from '../components/common/PersonalIceCard';
import { goBack, navigateTo } from '../utils/navigation';

interface AccountPageProps {
  initialTab?: 'profile' | 'notifications' | 'settings';
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
  onOpenAuthModal?: (tab?: 'signin' | 'signup' | 'reset') => void;
}

type AccountSection = 'overview' | 'activity' | 'notifications' | 'settings';

const ORDER_STATUS_AR: Record<string, string> = {
  new: 'طلب جديد',
  accepted: 'مقبول',
  preparing: 'قيد التجهيز',
  on_the_way: 'في الطريق',
  completed: 'مكتمل',
  cancelled: 'ملغي'
};

const BOOKING_STATUS_AR: Record<string, string> = {
  pending: 'بانتظار التأكيد',
  confirmed: 'مؤكد',
  in_progress: 'جاري الكشف',
  completed: 'مكتمل',
  cancelled: 'ملغي'
};

const QUICK_REMINDER_PRESETS = [
  'قراءة أذكار المساء',
  'مراجعة ميعاد قطار المنصورة',
  'تذكير بدعاء الصدقة الجارية'
];

export const AccountPage: React.FC<AccountPageProps> = ({
  initialTab = 'profile',
  onShowToast,
  onOpenAuthModal
}) => {
  const {
    currentUser,
    isAdmin,
    listings,
    theme,
    toggleTheme,
    signInWithGoogle,
    sendPasswordReset,
    sendVerificationEmail,
    signOut
  } = useDirectory();
  const {
    grantedFeatures,
    hasAccess,
    getLatestRequestForFeature,
    requestFeatureAccess
  } = useAccessControl();
  const canUseWorkspace = hasAccess('workspace');
  const canUseProviderPortal = hasAccess('provider_portal');
  const {
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    preferences,
    updatePreferences,
    orders,
    doctorBookings,
    cashbackBalances,
    walletEntries,
    clearAllUserLocalData
  } = useCommunityHub();
  const { onboarding, openOnboarding, isWorkspaceActivated, activityConfig, resetLocalWorkspaceAndOnboarding } = useWorkspace();

  // Inline Access Request Composer state inside AccountPage
  const [requestingFeature, setRequestingFeature] = useState<RestrictedFeatureKey | null>(null);
  const [reqActivity, setReqActivity] = useState('');
  const [reqPhone, setReqPhone] = useState('');
  const [reqReason, setReqReason] = useState('');
  const [reqBusy, setReqBusy] = useState(false);

  const handleSubmitInlineAccessRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestingFeature) return;
    setReqBusy(true);
    try {
      const res = await requestFeatureAccess({
        featureKey: requestingFeature,
        businessOrActivity: reqActivity,
        phone: reqPhone,
        reason: reqReason
      });
      if (res.success) {
        onShowToast?.('تم إرسال طلب الصلاحية بنجاح — ستصلك الموافقة فور مراجعة الإدارة.', 'success');
        setRequestingFeature(null);
        setReqActivity('');
        setReqPhone('');
        setReqReason('');
      } else {
        onShowToast?.(res.error || 'تعذر إرسال الطلب.', 'error');
      }
    } finally {
      setReqBusy(false);
    }
  };

  const [section, setSection] = useState<AccountSection>(
    initialTab === 'profile' ? 'overview' : initialTab
  );
  const [mobileSubScreenOpen, setMobileSubScreenOpen] = useState<boolean>(initialTab !== 'profile');
  const [seniorMode, setSeniorModeState] = useState<boolean>(() => getSeniorMode());
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Account Security Center states (Active Devices & Verification)
  const [activeSessions, setActiveSessions] = useState<UserDeviceSession[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [sendingVerify, setSendingVerify] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const currentDeviceId = useMemo(() => getOrCreateSessionDeviceId(), []);

  const refreshSessions = async () => {
    if (!currentUser?.uid) {
      setActiveSessions([]);
      return;
    }
    setLoadingSessions(true);
    try {
      const list = await listActiveUserSessions(currentUser.uid);
      setActiveSessions(list);
    } finally {
      setLoadingSessions(false);
    }
  };

  useEffect(() => {
    if (section === 'settings' && currentUser?.uid) {
      void refreshSessions();
    }
  }, [section, currentUser?.uid]);

  const handleSendVerifyEmail = async () => {
    setSendingVerify(true);
    try {
      const res = await sendVerificationEmail();
      onShowToast?.(
        res.success
          ? 'تم إرسال رابط تأكيد البريد إلى بريدك الإلكتروني بنجاح.'
          : res.error || 'تعذر إرسال رابط التأكيد.',
        res.success ? 'success' : 'error'
      );
    } finally {
      setSendingVerify(false);
    }
  };

  const handleSendResetEmail = async () => {
    if (!currentUser?.email) return;
    setSendingReset(true);
    try {
      const res = await sendPasswordReset(currentUser.email);
      onShowToast?.(
        res.success
          ? 'تم إرسال رابط تغيير كلمة المرور إلى بريدك الإلكتروني بنجاح.'
          : res.error || 'تعذر إرسال رابط تغيير كلمة المرور.',
        res.success ? 'success' : 'info'
      );
    } finally {
      setSendingReset(false);
    }
  };

  const handleRevokeSession = async (deviceId: string) => {
    if (!currentUser?.uid) return;
    setRevokingId(deviceId);
    try {
      const ok = await revokeDeviceSession(currentUser.uid, deviceId);
      if (ok) {
        setActiveSessions((prev) => prev.filter((s) => s.deviceId !== deviceId));
        onShowToast?.('تم إنهاء جلسة الجهاز بنجاح.', 'success');
      } else {
        onShowToast?.('تعذر إنهاء الجلسة. حاول مجدداً.', 'error');
      }
    } finally {
      setRevokingId(null);
    }
  };

  const handleRevokeAllOtherSessions = async () => {
    if (!currentUser?.uid) return;
    setRevokingId('__all__');
    try {
      const count = await revokeOtherDeviceSessions(currentUser.uid);
      await refreshSessions();
      onShowToast?.(
        count > 0
          ? `تم تسجيل الخروج من ${count} جهاز آخر بنجاح.`
          : 'لا توجد أجهزة أخرى نشطة حالياً.',
        'info'
      );
    } finally {
      setRevokingId(null);
    }
  };

  const openMobileSection = (target: AccountSection) => {
    setSection(target);
    setMobileSubScreenOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleSeniorMode = () => {
    const next = !seniorMode;
    setSeniorModeState(next);
    setSeniorMode(next);
    onShowToast?.(next ? 'تم تفعيل وضع كبار السن (خط أكبر وأوضح)' : 'تم العودة لحجم الخط القياسي', 'info');
  };

  // Background push & reminder states
  const [pushPermission, setPushPermission] = useState<PushSupportState>(() => getPushPermissionState());
  const [pushDiag, setPushDiag] = useState<PushDiagnostics | null>(null);
  const [isEnablingPush, setIsEnablingPush] = useState(false);
  const [accountPushOptIn, setAccountPushOptInState] = useState<boolean>(() => getAccountPushOptIn());
  const [reminders, setReminders] = useState<PersonalReminder[]>(() => getScheduledReminders());
  const [remTitle, setRemTitle] = useState('');
  const [remDelayMin, setRemDelayMin] = useState('15');
  const [remExactTime, setRemExactTime] = useState('');

  const refreshDiagnostics = async () => {
    const diag = await getPushDiagnostics();
    setPushDiag(diag);
    setPushPermission(diag.permission);
  };

  useEffect(() => {
    void refreshDiagnostics();
    void checkAndFireDueReminders();
  }, []);

  // Sync quiet hours into Service Worker v9 whenever changed
  useEffect(() => {
    void syncServiceWorkerBackgroundState({
      prefs: {
        quietHoursEnabled: preferences.quietHoursEnabled,
        quietHoursStart: preferences.quietHoursStart,
        quietHoursEnd: preferences.quietHoursEnd
      }
    });
  }, [preferences.quietHoursEnabled, preferences.quietHoursStart, preferences.quietHoursEnd]);

  const handleEnablePush = async () => {
    setIsEnablingPush(true);
    try {
      const res = await enableDeviceWebPush(accountPushOptIn);
      setPushPermission(res.permission);
      await refreshDiagnostics();
      onShowToast?.(res.message, res.ok ? 'success' : 'info');
    } finally {
      setIsEnablingPush(false);
    }
  };

  const handleDisablePush = async () => {
    setIsEnablingPush(true);
    try {
      await disableDeviceWebPush();
      await refreshDiagnostics();
      onShowToast?.('تم إلغاء اشتراك هذا الجهاز في إشعارات الخلفية بنجاح.', 'info');
    } finally {
      setIsEnablingPush(false);
    }
  };

  const handleToggleAccountPushOptIn = (checked: boolean) => {
    setAccountPushOptInState(checked);
    setAccountPushOptIn(checked);
    onShowToast?.(
      checked ? 'تم ربط الإشعارات الفورية بحسابك حسب رغبتك' : 'تم إلغاء ربط الإشعارات بحسابك',
      'info'
    );
  };

  const handleAddReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!remTitle.trim()) return;
    if (pushPermission !== 'granted') {
      const res = await enableDeviceWebPush(accountPushOptIn);
      setPushPermission(res.permission);
      await refreshDiagnostics();
      if (!res.ok) {
        onShowToast?.('يرجى السماح بالإشعارات ليصلك التذكير في موعده.', 'info');
        return;
      }
    }

    let exactIso: string | undefined;
    let labelMsg = '';
    if (remExactTime) {
      const [hh, mm] = remExactTime.split(':').map(Number);
      const target = new Date();
      target.setHours(hh || 0, mm || 0, 0, 0);
      if (target.getTime() <= Date.now()) {
        target.setDate(target.getDate() + 1);
      }
      exactIso = target.toISOString();
      labelMsg = `الساعة ${target.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}`;
    } else {
      const mins = Math.max(1, Math.min(1440, parseInt(remDelayMin, 10) || 15));
      labelMsg = `بعد ${mins} دقيقة`;
    }

    addScheduledReminder(
      remTitle.trim(),
      'تذكيرك الشخصي من منصة شها ون',
      Math.max(1, parseInt(remDelayMin, 10) || 15),
      exactIso
    );
    setReminders(getScheduledReminders());
    setRemTitle('');
    setRemExactTime('');
    onShowToast?.(`تم ضبط التذكير ومزامنته مع الخلفية (${labelMsg})`, 'success');
    void checkAndFireDueReminders();
  };

  const handleTestPush = async () => {
    const ok = await sendTestDeviceNotification();
    onShowToast?.(
      ok ? 'تم إرسال إشعار تجريبي إلى جهازك بنجاح!' : 'يرجى تفعيل إذن الإشعارات أولاً.',
      ok ? 'success' : 'info'
    );
  };

  const handleConfirmLogout = async () => {
    setIsLoggingOut(true);
    try {
      await signOut();
      setShowLogoutConfirm(false);
      onShowToast?.('تم تسجيل الخروج بنجاح — تفضيلاتك المحلية لا تزال محفوظة بأمان.', 'info');
    } finally {
      setIsLoggingOut(false);
    }
  };

  const handleDeleteData = async () => {
    clearAllUserLocalData();
    resetLocalWorkspaceAndOnboarding();
    if (currentUser) {
      await signOut().catch(() => {});
    }
    setShowDeleteConfirm(false);
    onShowToast?.('تم حذف بياناتك المحلية ومساحة العمل وتسجيل الخروج بنجاح.', 'info');
  };

  const handleShareApp = async () => {
    const shareData = {
      title: 'SHAHA ONE | شها ون',
      text: 'شها كلها.. في مكان واحد — المنصة المجتمعية الرقمية لأهالي قرية شها',
      url: window.location.origin
    };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch {}
    }
    try {
      await navigator.clipboard.writeText(window.location.origin);
      onShowToast?.('تم نسخ رابط منصة شها ون للمشاركة!', 'success');
    } catch {}
  };

  const favoriteListings = useMemo(() => {
    const ids = new Set(getFavoriteIds());
    return listings.filter(l => ids.has(l.id));
  }, [listings]);

  const totalCashbackAvailable = useMemo(
    () => Math.round(cashbackBalances.reduce((s, c) => s + c.available, 0) * 100) / 100,
    [cashbackBalances]
  );

  const unreadCount = useMemo(() => notifications.filter(n => !n.isRead).length, [notifications]);

  const NAV_SECTIONS: Array<{
    id: AccountSection;
    label: string;
    shortLabel: string;
    desc: string;
    Icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'overview', label: 'نظرة عامة ومساحتي', shortLabel: 'نظرة عامة', desc: 'مساحة العمل والأدوات الشخصية', Icon: User },
    { id: 'activity', label: 'نشاطي ومفضلتي', shortLabel: 'نشاطي', desc: 'المفضلة والطلبات والحجوزات', Icon: Activity },
    {
      id: 'notifications',
      label: 'الإشعارات والتذكيرات',
      shortLabel: 'التنبيهات',
      desc: 'إشعارات الخلفية والتذكيرات وساعات الهدوء',
      Icon: Bell,
      badge: unreadCount > 0 ? unreadCount : undefined
    },
    { id: 'settings', label: 'الإعدادات والأمان', shortLabel: 'الإعدادات', desc: 'المظهر، التشفير، والحساب', Icon: Settings }
  ];

  const activeNavMeta = NAV_SECTIONS.find(item => item.id === section) || NAV_SECTIONS[0];

  return (
    <div className="space-y-4 pb-28 md:pb-10" dir="rtl">
      <NativeTopBar
        title={mobileSubScreenOpen ? activeNavMeta.label : 'حسابي'}
        subtitle={mobileSubScreenOpen ? activeNavMeta.desc : 'الملف الشخصي والإشعارات والإعدادات'}
        onBack={() => {
          if (mobileSubScreenOpen && window.innerWidth < 1024) {
            setMobileSubScreenOpen(false);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          } else {
            goBack();
          }
        }}
        onShare={handleShareApp}
      />

      {/* ==================== RESPONSIVE 2-COLUMN MASTER-DETAIL LAYOUT (Mobile Native Android Stacked / Desktop Split) ==================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* RIGHT RAIL (Sticky Profile Card + Desktop Vertical Nav + Mobile Android Grouped Lists) */}
        <aside
          className={`lg:col-span-4 xl:col-span-4 lg:sticky lg:top-24 space-y-4 ${
            mobileSubScreenOpen ? 'hidden lg:block' : 'block'
          }`}
        >
          {/* Identity Card (Compact Native Header Card) */}
          <div className="relative overflow-hidden rounded-[1.85rem] bg-gradient-to-br from-[#062823] via-[#0c3a32] to-[#0a1412] text-white border border-emerald-400/20 shadow-xl p-4 sm:p-5 space-y-4">
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'radial-gradient(circle at 85% 15%, rgba(251, 191, 36, 0.2) 0%, transparent 48%), radial-gradient(circle at 12% 90%, rgba(16, 185, 129, 0.22) 0%, transparent 50%)'
              }}
            />
            <div className="relative z-10 flex items-center gap-3.5">
              {currentUser?.photoURL ? (
                <img
                  src={currentUser.photoURL}
                  alt={currentUser.displayName || 'المستخدم'}
                  className="w-15 h-15 rounded-2xl object-cover ring-2 ring-amber-300/70 shadow-lg shrink-0"
                />
              ) : (
                <div className="w-15 h-15 rounded-2xl bg-gradient-to-tr from-emerald-600 to-amber-400 text-white flex items-center justify-center font-display font-black text-2xl ring-2 ring-white/25 shadow-lg shrink-0">
                  {currentUser?.displayName?.charAt(0) || 'ش'}
                </div>
              )}

              <div className="min-w-0 flex-1 space-y-1">
                <h1 className="font-display text-base sm:text-lg font-black truncate">
                  {currentUser?.displayName || 'أهلاً بك في شها ون'}
                </h1>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/35 text-amber-200 text-[10px] font-black">
                    {isAdmin ? (
                      <>
                        <Crown className="w-3 h-3" /> إدارة المنصة
                      </>
                    ) : currentUser ? (
                      'حساب موثّق'
                    ) : (
                      'زائر'
                    )}
                  </span>
                  {isWorkspaceActivated && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 text-emerald-100 text-[10px] font-bold">
                      {activityConfig.labelAr}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-emerald-100/80 truncate">
                  {currentUser?.email || 'سجّل الدخول بحساب جوجل لحفظ ومزامنة بياناتك'}
                </p>
              </div>
            </div>

            {/* Interactive 4-Metric Strip */}
            <div className="relative z-10 grid grid-cols-4 gap-1.5 pt-2.5 border-t border-white/10">
              {[
                { label: 'المفضلة', val: favoriteListings.length, icon: Heart, color: 'text-rose-300', onClick: () => openMobileSection('activity') },
                { label: 'الطلبات', val: orders.length, icon: ShoppingBag, color: 'text-amber-300', onClick: () => navigateTo({ page: 'orders' }) },
                { label: 'الحجوزات', val: doctorBookings.length, icon: Calendar, color: 'text-sky-300', onClick: () => openMobileSection('activity') },
                { label: 'كاش باك', val: `${totalCashbackAvailable}`, icon: Percent, color: 'text-emerald-300', onClick: () => navigateTo({ page: 'orders' }) }
              ].map(m => (
                <button
                  key={m.label}
                  type="button"
                  onClick={m.onClick}
                  className="rounded-2xl bg-white/[0.08] hover:bg-white/[0.14] active:scale-95 border border-white/10 py-2 px-1.5 text-center transition-all cursor-pointer"
                >
                  <m.icon className={`w-3.5 h-3.5 mx-auto mb-0.5 ${m.color}`} />
                  <div className="text-sm font-black tabular-nums leading-tight">{m.val}</div>
                  <div className="text-[9.5px] text-emerald-100/75 font-bold truncate">{m.label}</div>
                </button>
              ))}
            </div>

            {/* Primary Login CTA for Guests (opens unified Sign-In / Sign-Up / Recovery Suite) */}
            {!currentUser ? (
              <div className="relative z-10 pt-1 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => (onOpenAuthModal ? onOpenAuthModal('signin') : void signInWithGoogle())}
                  className="py-2.5 px-3 rounded-2xl bg-white text-emerald-950 hover:bg-emerald-50 text-xs font-black inline-flex items-center justify-center gap-1.5 shadow-md transition-all active:scale-95 cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>تسجيل الدخول</span>
                </button>
                <button
                  type="button"
                  onClick={() => (onOpenAuthModal ? onOpenAuthModal('signup') : void signInWithGoogle())}
                  className="py-2.5 px-3 rounded-2xl bg-white/12 hover:bg-white/20 border border-white/20 text-white text-xs font-black inline-flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer"
                >
                  <User className="w-4 h-4 text-amber-300" />
                  <span>إنشاء حساب</span>
                </button>
              </div>
            ) : (
              <div className="relative z-10 pt-1 hidden lg:block">
                <button
                  type="button"
                  onClick={() => setShowLogoutConfirm(true)}
                  className="w-full py-2.5 px-4 rounded-2xl bg-white/10 hover:bg-rose-500/30 border border-white/15 text-xs font-black inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>تسجيل الخروج بأمان</span>
                </button>
              </div>
            )}
          </div>

          {/* Desktop / iPad Landscape Vertical Sidebar Navigation */}
          <nav
            aria-label="أقسام الملف الشخصي"
            className="hidden lg:block card-luxe p-2.5 space-y-1"
          >
            {NAV_SECTIONS.map(item => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`w-full p-3 rounded-2xl text-right flex items-center justify-between gap-3 transition-all cursor-pointer ${
                    active
                      ? 'bg-gradient-to-l from-emerald-800 to-teal-700 text-white shadow-md shadow-emerald-950/20'
                      : 'hover:bg-slate-100/80 dark:hover:bg-slate-800/70 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        active ? 'bg-white/15 text-amber-200' : 'bg-slate-100 dark:bg-slate-800 text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      <item.Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-black truncate">{item.label}</div>
                      <div className={`text-[10.5px] truncate ${active ? 'text-emerald-100/85' : 'text-slate-400'}`}>
                        {item.desc}
                      </div>
                    </div>
                  </div>
                  {item.badge ? (
                    <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black tabular-nums">
                      {item.badge}
                    </span>
                  ) : (
                    <ChevronLeft className={`w-4 h-4 shrink-0 ${active ? 'text-white/80' : 'text-slate-400'}`} />
                  )}
                </button>
              );
            })}
          </nav>

          {/* ==================== MOBILE NATIVE ANDROID VERTICAL GROUPED LISTS ==================== */}
          <div className="lg:hidden space-y-4">
            {/* Group 1: نشاطي وخدماتي */}
            <div className="space-y-1.5">
              <h2 className="px-2 text-[11px] font-black text-slate-500 dark:text-slate-400">
                نشاطي وخدماتي
              </h2>
              <div className="card-luxe overflow-hidden divide-y divide-slate-200/70 dark:divide-slate-800/70">
                <button
                  type="button"
                  onClick={() => openMobileSection('notifications')}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-right hover:bg-slate-50/80 dark:hover:bg-slate-800/40 active:bg-slate-100/80 dark:active:bg-slate-800/70 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-2xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                      <Bell className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                        <span>الإشعارات والتذكيرات</span>
                        {pushPermission === 'granted' && (
                          <span className="px-1.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[9px] font-black">
                            مفعّلة
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        تنبيهات الجهاز، التذكيرات، وساعات الهدوء
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {unreadCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black tabular-nums">
                        {unreadCount}
                      </span>
                    )}
                    <ChevronLeft className="w-4 h-4 text-slate-400" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => openMobileSection('activity')}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-right hover:bg-slate-50/80 dark:hover:bg-slate-800/40 active:bg-slate-100/80 dark:active:bg-slate-800/70 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-2xl bg-rose-500/12 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                      <Heart className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-slate-900 dark:text-white">المفضلة والطلبات والحجوزات</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {favoriteListings.length} مفضلة · {orders.length} طلب · {doctorBookings.length} حجز
                      </div>
                    </div>
                  </div>
                  <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => navigateTo({ page: 'orders' })}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-right hover:bg-slate-50/80 dark:hover:bg-slate-800/40 active:bg-slate-100/80 dark:active:bg-slate-800/70 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-2xl bg-amber-500/12 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                      <ShoppingBag className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-slate-900 dark:text-white">السلة والطلبات والكاش باك</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        متابعة طلباتك ورصيد الكاش باك ({totalCashbackAvailable} ج.م)
                      </div>
                    </div>
                  </div>
                  <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => navigateTo({ page: 'wallet' })}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-right hover:bg-slate-50/80 dark:hover:bg-slate-800/40 active:bg-slate-100/80 dark:active:bg-slate-800/70 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-2xl bg-teal-500/12 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
                      <Wallet className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-slate-900 dark:text-white">المحفظة الشخصية للميزانية</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {walletEntries.length} بند مسجّل لتنظيم مصروفاتك
                      </div>
                    </div>
                  </div>
                  <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => navigateTo({ page: 'chat' })}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-right hover:bg-slate-50/80 dark:hover:bg-slate-800/40 active:bg-slate-100/80 dark:active:bg-slate-800/70 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-2xl bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0">
                      <MessageCircle className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-slate-900 dark:text-white">المحادثات والرسائل</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        تواصل مع مقدمي الخدمات أو إدارة المنصة
                      </div>
                    </div>
                  </div>
                  <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              </div>
            </div>

            {/* Group 2: المظهر والتخصيص */}
            <div className="space-y-1.5">
              <h2 className="px-2 text-[11px] font-black text-slate-500 dark:text-slate-400">
                المظهر والتخصيص
              </h2>
              <div className="card-luxe overflow-hidden divide-y divide-slate-200/70 dark:divide-slate-800/70">
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-right hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-2xl bg-slate-100 dark:bg-slate-800 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
                      {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-slate-900 dark:text-white">المظهر</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {theme === 'dark' ? 'الوضع الداكن مفعّل' : 'الوضع الفاتح مفعّل'}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center ${
                      theme === 'dark' ? 'bg-emerald-600 justify-start' : 'bg-slate-300 dark:bg-slate-700 justify-end'
                    }`}
                  >
                    <span className="w-5 h-5 rounded-full bg-white shadow-sm block" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleSeniorMode}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-right hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-2xl bg-sky-500/12 text-sky-700 dark:text-sky-300 flex items-center justify-center shrink-0">
                      <Eye className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-slate-900 dark:text-white">وضع كبار السن</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        خطوط أكبر وتباين أوضح لراحة العين
                      </div>
                    </div>
                  </div>
                  <span
                    className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center ${
                      seniorMode ? 'bg-emerald-600 justify-start' : 'bg-slate-300 dark:bg-slate-700 justify-end'
                    }`}
                  >
                    <span className="w-5 h-5 rounded-full bg-white shadow-sm block" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={openOnboarding}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-right hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-2xl bg-violet-500/12 text-violet-700 dark:text-violet-300 flex items-center justify-center shrink-0">
                      <SlidersHorizontal className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-slate-900 dark:text-white">اهتماماتي وتخصيص الرئيسية</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        اختيار الأقسام التي تهمك في الصفحة الرئيسية
                      </div>
                    </div>
                  </div>
                  <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => openMobileSection('settings')}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-right hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
                      <Settings className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-slate-900 dark:text-white">الإعدادات والأمان والخصوصية</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        التشفير، حجم الخط، وحذف البيانات
                      </div>
                    </div>
                  </div>
                  <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              </div>
            </div>

            {/* Group 3: الصلاحيات والمنصة */}
            <div className="space-y-1.5">
              <h2 className="px-2 text-[11px] font-black text-slate-500 dark:text-slate-400">
                الصلاحيات والمنصة
              </h2>
              <div className="card-luxe overflow-hidden divide-y divide-slate-200/70 dark:divide-slate-800/70">
                {canUseWorkspace && (
                  <button
                    type="button"
                    onClick={() => navigateTo({ page: 'workspace' })}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-right hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-2xl bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                        <Briefcase className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-black text-slate-900 dark:text-white">
                          {isWorkspaceActivated ? activityConfig.workspaceTitleAr : 'مساحة العمل الخاصة (مفعّلة)'}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          معزولة وتعمل بدون إنترنت بصلاحية معتمدة
                        </div>
                      </div>
                    </div>
                    <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>
                )}

                {canUseProviderPortal && (
                  <button
                    type="button"
                    onClick={() => navigateTo({ page: 'provider' })}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-right hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-2xl bg-sky-500/15 text-sky-700 dark:text-sky-300 flex items-center justify-center shrink-0">
                        <Sparkles className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-black text-slate-900 dark:text-white">بوابة مقدمي الخدمات</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          إدارة العيادة، الصيدلية، أو نشاطك المعتمد
                        </div>
                      </div>
                    </div>
                    <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => openMobileSection('overview')}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-right hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                      <KeyRound className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-slate-900 dark:text-white">
                        الصلاحيات والوصول الخاص {grantedFeatures.length > 0 ? `(${grantedFeatures.length})` : ''}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        طلب صلاحية مساحة عمل، بوابة نشاط، أو ناشر موثّق
                      </div>
                    </div>
                  </div>
                  <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0" />
                </button>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => navigateTo({ page: 'admin' })}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-right hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-2xl bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                        <Crown className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-black text-slate-900 dark:text-white">لوحة إدارة المنصة</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          إدارة الأقسام، الصلاحيات، الإشعارات، والأخبار
                        </div>
                      </div>
                    </div>
                    <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => navigateTo({ page: 'about' })}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-right hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-2xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                      <Info className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-slate-900 dark:text-white">حول شها ون</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        قصة المنصة، المطور، وسياسة الخصوصية
                      </div>
                    </div>
                  </div>
                  <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => void handleShareApp()}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-right hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
                      <Share2 className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-slate-900 dark:text-white">مشاركة شها ون</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        شارك المنصة مع أهالي القرية
                      </div>
                    </div>
                  </div>
                  <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              </div>
            </div>

            {/* Bottom Sign-Out Action (Native Android Profile Pattern) */}
            {currentUser && (
              <button
                type="button"
                onClick={() => setShowLogoutConfirm(true)}
                className="w-full py-3.5 px-4 rounded-2xl bg-rose-50 dark:bg-rose-950/35 hover:bg-rose-100 dark:hover:bg-rose-950/55 border border-rose-200/80 dark:border-rose-800/60 text-rose-700 dark:text-rose-300 text-xs font-black inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>تسجيل الخروج بأمان</span>
              </button>
            )}
          </div>
        </aside>

        {/* LEFT MAIN DETAIL CANVAS (Desktop always visible; Mobile visible only when inside a focused sub-screen) */}
        <section
          aria-label="تفاصيل الحساب"
          className={`lg:col-span-8 xl:col-span-8 space-y-4 min-w-0 ${
            mobileSubScreenOpen ? 'block' : 'hidden lg:block'
          }`}
        >
          {/* Mobile Sub-Screen Quick Return Bar */}
          {mobileSubScreenOpen && (
            <div className="lg:hidden flex items-center justify-between gap-2 pb-1">
              <button
                type="button"
                onClick={() => {
                  setMobileSubScreenOpen(false);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/85 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 text-xs font-black text-emerald-800 dark:text-emerald-300 shadow-sm active:scale-95 transition-all cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
                <span>الرجوع إلى حسابي</span>
              </button>
            </div>
          )}
          {/* ==================== SECTION 1: OVERVIEW, ICE CARD & ACCESS PERMISSIONS ==================== */}
          {section === 'overview' && (
            <div className="space-y-4">
              {/* Approved Workspace Banner — ONLY rendered when Admin approved 'workspace' access */}
              {canUseWorkspace && (
                <div className="relative overflow-hidden rounded-[1.85rem] bg-gradient-to-l from-amber-500/15 via-emerald-500/10 to-white/70 dark:from-amber-500/15 dark:via-emerald-950/60 dark:to-slate-900/80 border border-amber-400/40 dark:border-amber-500/30 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-500 to-amber-300 text-slate-950 flex items-center justify-center shadow-md shrink-0">
                      <Briefcase className="w-6 h-6" />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="font-display text-sm sm:text-base font-black text-slate-900 dark:text-white">
                          {isWorkspaceActivated ? activityConfig.workspaceTitleAr : 'مساحة العمل المهنية المعتمدة'}
                        </h2>
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                          صلاحية مفعّلة · تعمل بدون نت
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        {isWorkspaceActivated
                          ? activityConfig.descriptionAr
                          : 'تمت الموافقة على صلاحية مساحة العمل لحسابك — يمكنك البدء في إعداد نظام نشاطك الآن.'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateTo({ page: 'workspace' })}
                    className="px-5 py-2.5 rounded-2xl bg-gradient-to-l from-emerald-800 to-teal-700 hover:from-emerald-900 hover:to-teal-800 text-white text-xs font-black inline-flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition-all cursor-pointer shrink-0"
                  >
                    <span>فتح مساحة العمل</span>
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Free Premium Feature: Offline Encrypted Personal Emergency & Medical ID Card */}
              <PersonalIceCard compact onShowToast={onShowToast} />

              {/* Clean Personal Tools Grid (Strictly hides unapproved restricted portals) */}
              <div className="card-luxe p-4 sm:p-5 space-y-3">
                <h2 className="font-display text-sm font-black text-slate-900 dark:text-white">
                  أدواتك وخدماتك الشخصية
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {[
                    {
                      title: 'السلة والطلبات والكاش باك',
                      sub: `${orders.length} طلب · ${totalCashbackAvailable} ج.م كاش باك`,
                      icon: ShoppingBag,
                      tone: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
                      onClick: () => navigateTo({ page: 'orders' })
                    },
                    {
                      title: 'المحفظة الشخصية للميزانية',
                      sub: `${walletEntries.length} بند مسجل (مشفّر على جهازك)`,
                      icon: Wallet,
                      tone: 'bg-amber-500/12 text-amber-700 dark:text-amber-300',
                      onClick: () => navigateTo({ page: 'wallet' })
                    },
                    {
                      title: 'المحادثات والرسائل الخاصة',
                      sub: 'تواصل مباشر مع مقدمي الخدمات والإدارة',
                      icon: MessageCircle,
                      tone: 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300',
                      onClick: () => navigateTo({ page: 'chat' })
                    },
                    ...(canUseProviderPortal
                      ? [
                          {
                            title: 'بوابة مقدمي الخدمات',
                            sub: 'إدارة العيادة، الصيدلية، أو نشاطك المعتمد',
                            icon: Sparkles,
                            tone: 'bg-sky-500/12 text-sky-700 dark:text-sky-300',
                            onClick: () => navigateTo({ page: 'provider' })
                          }
                        ]
                      : []),
                    ...(isAdmin
                      ? [
                          {
                            title: 'لوحة الإدارة الرئيسية',
                            sub: 'التحكم الكامل في الأقسام والصلاحيات والإشعارات',
                            icon: Crown,
                            tone: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
                            onClick: () => navigateTo({ page: 'admin' })
                          }
                        ]
                      : [])
                  ].map(item => (
                    <button
                      key={item.title}
                      type="button"
                      onClick={item.onClick}
                      className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-slate-800/55 border border-slate-200/70 dark:border-slate-700/60 hover:border-emerald-400 text-right flex items-center justify-between gap-3 transition-all active:scale-[0.98] cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${item.tone}`}>
                          <item.icon className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-white truncate">
                            {item.title}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {item.sub}
                          </div>
                        </div>
                      </div>
                      <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>

              {/* Smart Access Control & Restricted Permissions Request Center */}
              <div className="card-luxe p-4 sm:p-5 space-y-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <h2 className="font-display text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                      <KeyRound className="w-4 h-4 text-emerald-600" />
                      <span>الصلاحيات الخاصة وطلبات الوصول</span>
                    </h2>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      الأقسام المهنية والخاصة محمية ولا تظهر إلا بعد مراجعة الإدارة واعتمادها لحماية أهالي القرية (مجاناً بدون اشتراكات).
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {ALL_RESTRICTED_FEATURE_KEYS.map((fKey) => {
                    const meta = RESTRICTED_FEATURES[fKey];
                    const granted = hasAccess(fKey);
                    const latestReq = getLatestRequestForFeature(fKey);

                    return (
                      <div
                        key={fKey}
                        className="p-3.5 rounded-2xl bg-slate-50/85 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 flex flex-col justify-between gap-2.5"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-black text-slate-900 dark:text-white">
                              {meta.shortTitleAr}
                            </span>
                            {granted ? (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 text-[10px] font-black">
                                مفعّلة
                              </span>
                            ) : latestReq?.status === 'pending' ? (
                              <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 text-[10px] font-black">
                                قيد المراجعة
                              </span>
                            ) : latestReq?.status === 'rejected' ? (
                              <span className="px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/80 text-rose-800 dark:text-rose-300 text-[10px] font-black">
                                مرفوض سابقاً
                              </span>
                            ) : latestReq?.status === 'revoked' ? (
                              <span className="px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 text-[10px] font-black">
                                موقوفة
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full bg-slate-200/70 dark:bg-slate-700/70 text-slate-600 dark:text-slate-300 text-[10px] font-bold">
                                بطلب مسبق
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed line-clamp-2">
                            {meta.descriptionAr}
                          </p>
                        </div>

                        <div className="flex items-center justify-end">
                          {granted ? (
                            fKey === 'workspace' || fKey === 'provider_portal' ? (
                              <button
                                type="button"
                                onClick={() => navigateTo({ page: fKey === 'workspace' ? 'workspace' : 'provider' })}
                                className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-black cursor-pointer"
                              >
                                فتح الآن
                              </button>
                            ) : (
                              <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                                الصلاحية نشطة بحسابك
                              </span>
                            )
                          ) : latestReq?.status === 'pending' ? (
                            <span className="text-[11px] font-bold text-amber-700 dark:text-amber-300">
                              بانتظار موافقة الإدارة
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                if (!currentUser) {
                                  onOpenAuthModal?.('signin');
                                  return;
                                }
                                setRequestingFeature(fKey);
                              }}
                              className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 border border-slate-200 dark:border-slate-700 text-emerald-800 dark:text-emerald-300 text-[11px] font-black cursor-pointer"
                            >
                              طلب صلاحية
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {requestingFeature && (
                  <form
                    onSubmit={handleSubmitInlineAccessRequest}
                    className="rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-emerald-950 dark:text-emerald-200">
                        طلب صلاحية: {RESTRICTED_FEATURES[requestingFeature].titleAr}
                      </span>
                      <button
                        type="button"
                        onClick={() => setRequestingFeature(null)}
                        className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        إغلاق
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={140}
                        value={reqActivity}
                        onChange={(e) => setReqActivity(e.target.value)}
                        placeholder="اسم النشاط أو الدور في شها..."
                        className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-emerald-500"
                      />
                      <input
                        type="tel"
                        required
                        dir="ltr"
                        minLength={8}
                        maxLength={25}
                        value={reqPhone}
                        onChange={(e) => setReqPhone(e.target.value)}
                        placeholder="010xxxxxxxx"
                        className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-left focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <textarea
                      required
                      rows={2}
                      minLength={6}
                      maxLength={600}
                      value={reqReason}
                      onChange={(e) => setReqReason(e.target.value)}
                      placeholder="سبب طلب الصلاحية ونبذة عن نشاطك..."
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-emerald-500 resize-none"
                    />
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={reqBusy}
                        className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-black cursor-pointer"
                      >
                        {reqBusy ? 'جاري الإرسال...' : 'إرسال الطلب للإدارة'}
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Personalization & Interests Summary */}
              <div className="card-luxe p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <div className="text-sm font-black text-slate-900 dark:text-white">
                    تخصيص تجربتك واهتماماتك ({onboarding.interests.length})
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    نستخدم اهتماماتك لترتيب الشاشة الرئيسية والأقسام الأقرب لاحتياجاتك في شها.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={openOnboarding}
                  className="px-4 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-200 border border-emerald-200/80 dark:border-emerald-800/60 text-xs font-black cursor-pointer hover:bg-emerald-100 transition-colors"
                >
                  تعديل الاهتمامات
                </button>
              </div>
            </div>
          )}

          {/* ==================== SECTION 2: ACTIVITY & FAVORITES ==================== */}
          {section === 'activity' && (
            <div className="space-y-4">
              {/* Saved Favorites */}
              <div className="card-luxe p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-sm sm:text-base font-black flex items-center gap-2">
                    <Heart className="w-4 h-4 text-rose-500 fill-rose-500" />
                    <span>الخدمات والأرقام المحفوظة ({favoriteListings.length})</span>
                  </h2>
                </div>
                {favoriteListings.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {favoriteListings.map(item => (
                      <div
                        key={item.id}
                        onClick={() => navigateTo({ page: 'listing', listingId: item.id })}
                        className="p-3 rounded-2xl bg-slate-50/85 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 hover:border-emerald-400 flex items-center justify-between gap-2 cursor-pointer transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-black truncate">{item.name}</div>
                          <div className="text-[11px] text-slate-500 truncate">{item.titleOrSpecialty || item.address}</div>
                        </div>
                        {item.phone && (
                          <a
                            href={`tel:${item.phone}`}
                            onClick={e => e.stopPropagation()}
                            className="p-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white shrink-0"
                            title="اتصال"
                          >
                            <Phone className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="py-6 text-center text-xs text-slate-500">
                    لم تحفظ أي خدمات في المفضلة بعد — اضغط أيقونة القلب على أي خدمة للرجوع إليها سريعاً.
                  </p>
                )}
              </div>

              {/* Orders & Bookings Side-by-Side on Tablet/Desktop */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="card-luxe p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-black">أحدث الطلبات ({orders.length})</h3>
                    <button
                      type="button"
                      onClick={() => navigateTo({ page: 'orders' })}
                      className="text-xs font-black text-emerald-700 dark:text-emerald-300 cursor-pointer"
                    >
                      عرض الكل
                    </button>
                  </div>
                  {orders.length > 0 ? (
                    orders.slice(0, 4).map(o => (
                      <div key={o.id} className="p-3 rounded-2xl bg-slate-50/85 dark:bg-slate-800/60 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <div className="font-black truncate">{o.listingName}</div>
                          <div className="text-slate-500">{o.total.toLocaleString()} ج.م · {new Date(o.createdAt).toLocaleDateString('ar-EG')}</div>
                        </div>
                        <span className="px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-black shrink-0 text-[10px]">
                          {ORDER_STATUS_AR[o.status] || o.status}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-slate-500 py-6 text-center">لا توجد طلبات مسجلة حتى الآن.</p>
                  )}
                </div>

                <div className="card-luxe p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-black">حجوزات الأطباء ({doctorBookings.length})</h3>
                    <button
                      type="button"
                      onClick={() =>
                        navigateTo(canUseProviderPortal ? { page: 'provider' } : { page: 'category', categoryId: 'doctors' })
                      }
                      className="text-xs font-black text-emerald-700 dark:text-emerald-300 cursor-pointer"
                    >
                      {canUseProviderPortal ? 'إدارة الحجوزات' : 'دليل الأطباء'}
                    </button>
                  </div>
                  {doctorBookings.length > 0 ? (
                    doctorBookings.slice(0, 4).map(b => (
                      <div key={b.id} className="p-3 rounded-2xl bg-slate-50/85 dark:bg-slate-800/60 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <div className="font-black truncate">{b.doctorName} — دور #{b.queueNumber}</div>
                          <div className="text-slate-500">{b.date} · {b.timeSlot}</div>
                        </div>
                        <span className="px-2.5 py-1 rounded-full bg-sky-100 dark:bg-sky-950 text-sky-800 dark:text-sky-300 font-black shrink-0 text-[10px]">
                          {BOOKING_STATUS_AR[b.status] || b.status}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-slate-500 py-6 text-center">لا توجد حجوزات طبية مسجلة حالياً.</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ==================== SECTION 3: BACKGROUND PUSH, REMINDERS & INBOX ==================== */}
          {section === 'notifications' && (
            <div className="space-y-4">
              {/* Background Push Control Center */}
              <div className="card-luxe p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <h2 className="font-display text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                      <Bell className="w-4 h-4 text-emerald-600" />
                      <span>إشعارات الخلفية الفورية (حتى عند إغلاق المتصفح)</span>
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      نظام متكامل يجمع بين Firebase Cloud Messaging (FCM) والـ Service Worker الموحّد والمزامنة الدورية لضمان وصول التنبيهات فورًا دون تكرار.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {pushPermission !== 'granted' && pushPermission !== 'unsupported' && (
                      <button
                        type="button"
                        disabled={isEnablingPush}
                        onClick={handleEnablePush}
                        className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer disabled:opacity-60 shadow-sm"
                      >
                        {isEnablingPush ? 'جارٍ التفعيل...' : 'تفعيل إشعارات الخلفية'}
                      </button>
                    )}
                    {pushPermission === 'granted' && (
                      <>
                        <button
                          type="button"
                          onClick={handleTestPush}
                          className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer"
                        >
                          تجربة إشعار الآن
                        </button>
                        <button
                          type="button"
                          disabled={isEnablingPush}
                          onClick={() => void handleEnablePush()}
                          className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer disabled:opacity-50"
                          title="إعادة مزامنة اشتراك الخلفية"
                        >
                          <RefreshCw className="w-4 h-4" />
                        </button>
                        {pushDiag?.hasCloudPushSubscription && (
                          <button
                            type="button"
                            disabled={isEnablingPush}
                            onClick={() => void handleDisablePush()}
                            className="px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 text-rose-700 dark:text-rose-300 border border-rose-200/70 dark:border-rose-800/50 text-[11px] font-black cursor-pointer disabled:opacity-50"
                          >
                            إيقاف على هذا الجهاز
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* Contextual Permission / iOS PWA Guidance */}
                {pushDiag?.status === 'ios_install_required' && (
                  <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-xs font-bold text-amber-900 dark:text-amber-200 leading-relaxed">
                    لتشغيل إشعارات الخلفية على أجهزة iPhone / iPad، اضغط زر المشاركة في Safari ثم اختر «إضافة إلى الشاشة الرئيسية» وافتح شها ون من الأيقونة.
                  </div>
                )}
                {pushDiag?.status === 'permission_denied' && (
                  <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-xs font-bold text-rose-800 dark:text-rose-200 leading-relaxed">
                    تم حظر إذن الإشعارات في إعدادات المتصفح. افتح أيقونة القفل بجانب عنوان الموقع وغيّر «الإشعارات» إلى «سماح» ثم أعد المحاولة.
                  </div>
                )}
                {pushDiag?.status === 'vapid_missing' && (
                  <div className="p-3 rounded-2xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/60 text-xs font-bold text-sky-900 dark:text-sky-200 leading-relaxed">
                    إذن الإشعارات مفعّل على جهازك ✓ — ولإيصال إشعارات الدفع الفوري حتى عند إغلاق المتصفح تمامًا، يلزم ضبط مفتاحي <code className="px-1 py-0.5 rounded bg-sky-100 dark:bg-sky-900">VAPID_PUBLIC_KEY</code> و<code className="px-1 py-0.5 rounded bg-sky-100 dark:bg-sky-900">FIREBASE_SERVICE_ACCOUNT_JSON</code> في إعدادات خادم شها ون.
                  </div>
                )}

                {/* Live Diagnostics Strip */}
                {pushDiag && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      {
                        label: 'إذن النظام',
                        ok: pushDiag.permission === 'granted',
                        val: pushDiag.permission === 'granted' ? 'مسموح ✓' : pushDiag.permission === 'denied' ? 'محظور' : 'غير مفعّل'
                      },
                      {
                        label: 'محرك الخلفية',
                        ok: pushDiag.swActive,
                        val: pushDiag.swActive ? 'SW موحّد نشط ✓' : 'قيد التجهيز'
                      },
                      {
                        label: 'قناة الدفع',
                        ok: pushDiag.hasCloudPushSubscription || pushDiag.periodicSyncSupported,
                        val: pushDiag.hasCloudPushSubscription
                          ? 'FCM سحابي ✓'
                          : pushDiag.periodicSyncSupported
                          ? 'مزامنة دورية ✓'
                          : 'إشعارات SW'
                      },
                      {
                        label: 'تثبيت التطبيق',
                        ok: pushDiag.isStandalonePwa,
                        val: pushDiag.isStandalonePwa ? 'مثبّت PWA ✓' : 'وضع المتصفح'
                      }
                    ].map(d => (
                      <div
                        key={d.label}
                        className={`rounded-2xl px-3 py-2 border text-xs ${
                          d.ok
                            ? 'bg-emerald-50/75 dark:bg-emerald-950/40 border-emerald-200/70 dark:border-emerald-800/50'
                            : 'bg-slate-50/85 dark:bg-slate-800/55 border-slate-200/70 dark:border-slate-700/60'
                        }`}
                      >
                        <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">{d.label}</div>
                        <div className={`font-black text-[11px] mt-0.5 flex items-center gap-1 ${d.ok ? 'text-emerald-800 dark:text-emerald-300' : 'text-slate-700 dark:text-slate-300'}`}>
                          {d.ok ? <CheckCircle2 className="w-3 h-3 shrink-0" /> : <AlertCircle className="w-3 h-3 shrink-0 opacity-70" />}
                          <span className="truncate">{d.val}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {pushDiag && !pushDiag.isStandalonePwa && (
                  <div className="rounded-2xl bg-amber-50/85 dark:bg-amber-950/35 border border-amber-200/80 dark:border-amber-800/50 px-3.5 py-2.5 text-[11px] font-bold text-amber-900 dark:text-amber-200 flex items-start gap-2">
                    <Smartphone className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                    <span>
                      لأفضل وصول لإشعارات الخلفية عند إغلاق المتصفح على Android وiPhone: ثبّت شها ون على الشاشة الرئيسية (إضافة للشاشة الرئيسية / Install App).
                    </span>
                  </div>
                )}

                {/* Opt-in Account Push Link */}
                {currentUser && (
                  <label className="flex items-center gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={accountPushOptIn}
                      onChange={e => handleToggleAccountPushOptIn(e.target.checked)}
                      className="w-4 h-4 accent-emerald-600"
                    />
                    <span>
                      ربط الإشعارات الفورية بحسابي ({currentUser.email || currentUser.displayName}) لاستلام تنبيهات الإدارة حسب رغبتي
                    </span>
                  </label>
                )}

                {/* Categories + Quiet Hours */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {([
                      ['orders', 'الطلبات'],
                      ['bookings', 'الحجوزات'],
                      ['messages', 'الرسائل'],
                      ['news', 'الأخبار'],
                      ['emergency', 'الطوارئ']
                    ] as const).map(([key, label]) => (
                      <label
                        key={key}
                        className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50/85 dark:bg-slate-800/60 text-xs font-bold cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={preferences.notifCategories[key]}
                          onChange={e =>
                            updatePreferences({
                              notifCategories: { ...preferences.notifCategories, [key]: e.target.checked }
                            })
                          }
                          className="accent-emerald-600"
                        />
                        <span>{label}</span>
                      </label>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <label className="flex items-center gap-2 font-bold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={preferences.quietHoursEnabled}
                        onChange={e => updatePreferences({ quietHoursEnabled: e.target.checked })}
                        className="accent-emerald-600"
                      />
                      <span>ساعات الهدوء (تُطبق تلقائياً في الخلفية عدا الطوارئ)</span>
                    </label>
                    {preferences.quietHoursEnabled && (
                      <div className="flex items-center gap-2">
                        <span>من</span>
                        <input
                          type="time"
                          value={preferences.quietHoursStart}
                          onChange={e => updatePreferences({ quietHoursStart: e.target.value })}
                          className="px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                        />
                        <span>إلى</span>
                        <input
                          type="time"
                          value={preferences.quietHoursEnd}
                          onChange={e => updatePreferences({ quietHoursEnd: e.target.value })}
                          className="px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Personal Reminders Card */}
              <form onSubmit={handleAddReminder} className="card-luxe p-5 space-y-3">
                <div>
                  <h3 className="font-display text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-amber-500" />
                    <span>تذكيراتك الشخصية (مرتبطة بالخلفية)</span>
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    اختر مدة سريعة أو ساعة محددة — تُحفظ التذكيرات في محرك الخلفية ليصلك التنبيه في موعده.
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {QUICK_REMINDER_PRESETS.map(p => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setRemTitle(p)}
                      className="px-2.5 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 text-[11px] font-bold cursor-pointer hover:bg-emerald-100"
                    >
                      + {p}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <input
                    type="text"
                    required
                    value={remTitle}
                    onChange={e => setRemTitle(e.target.value)}
                    placeholder="اكتب عنوان التذكير..."
                    className="sm:col-span-6 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                  />
                  <input
                    type="time"
                    value={remExactTime}
                    onChange={e => setRemExactTime(e.target.value)}
                    title="أو اختر وقتاً محدداً بالساعة"
                    className="sm:col-span-3 px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                  />
                  <button
                    type="submit"
                    className="sm:col-span-3 py-2.5 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer"
                  >
                    حفظ التذكير
                  </button>
                </div>

                {!remExactTime && (
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <span className="font-bold text-slate-500">أو بعد:</span>
                    {['15', '30', '60'].map(m => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setRemDelayMin(m)}
                        className={`px-2.5 py-1 rounded-lg font-black cursor-pointer ${
                          remDelayMin === m
                            ? 'bg-emerald-700 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {m} دقيقة
                      </button>
                    ))}
                  </div>
                )}

                {reminders.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {reminders.slice(0, 6).map(r => (
                      <div
                        key={r.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-black text-slate-800 dark:text-slate-100">{r.title}</span>
                          <span className="text-[10px] text-slate-400 mr-2">
                            ({r.fired ? 'تم الإرسال ✓' : new Date(r.fireAtIso).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })})
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setReminders(deleteScheduledReminder(r.id))}
                          className="text-rose-500 text-xs font-black px-2 cursor-pointer"
                        >
                          حذف
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </form>

              {/* Notification Inbox */}
              <div className="card-luxe p-4 sm:p-5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-black">صندوق الإشعارات ({notifications.length})</h3>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="text-xs font-black text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <CheckCheck className="w-4 h-4" /> تحديد الكل كمقروء
                    </button>
                  )}
                </div>
                {notifications.length > 0 ? (
                  notifications.map(n => (
                    <div
                      key={n.id}
                      onClick={() => markNotificationRead(n.id)}
                      className={`p-3.5 rounded-2xl border cursor-pointer transition-colors ${
                        n.isRead
                          ? 'bg-slate-50/60 dark:bg-slate-900/40 border-slate-200/60 dark:border-slate-800'
                          : 'bg-emerald-50/75 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-slate-900 dark:text-white">{n.title}</span>
                        <span className="text-[10px] text-slate-400">
                          {new Date(n.createdAt).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{n.body}</p>
                    </div>
                  ))
                ) : (
                  <div className="py-8 text-center text-xs text-slate-500">لا توجد إشعارات جديدة حالياً.</div>
                )}
              </div>
            </div>
          )}

          {/* ==================== SECTION 4: SETTINGS, SECURITY & ACCOUNT ACTIONS ==================== */}
          {section === 'settings' && (
            <div className="space-y-4">
              {/* Appearance & Reading */}
              <div className="card-luxe p-5 space-y-4">
                <h2 className="font-display text-sm font-black text-slate-900 dark:text-white">
                  المظهر والقراءة
                </h2>

                <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <div className="text-xs sm:text-sm font-black">الوضع الفاتح / الغامق</div>
                    <div className="text-[11px] text-slate-500">بدّل بين المظهر النهاري والليلي الزجاجي</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleTheme()}
                    className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
                    <span>{theme === 'dark' ? 'الوضع الفاتح' : 'الوضع الغامق'}</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <div className="text-xs sm:text-sm font-black">حجم الخط</div>
                    <div className="text-[11px] text-slate-500">اضبط الحجم الأنسب للشاشة</div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {([
                      ['normal', 'عادي'],
                      ['large', 'كبير'],
                      ['xlarge', 'كبير جداً']
                    ] as const).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => updatePreferences({ fontSize: val })}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                          preferences.fontSize === val ? 'bg-emerald-700 text-white' : 'bg-slate-100 dark:bg-slate-800'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <div>
                    <div className="text-xs sm:text-sm font-black">تقليل الحركة والمؤثرات</div>
                    <div className="text-[11px] text-slate-500">لأداء أسرع وتوفير البطارية</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={preferences.reducedMotion}
                    onChange={e => updatePreferences({ reducedMotion: e.target.checked })}
                    className="w-5 h-5 accent-emerald-600"
                  />
                </label>
              </div>

              {/* Security, Email Verification & Active Devices Center */}
              <div className="card-luxe p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300">
                    <Lock className="w-4 h-4" />
                    <h2 className="font-display text-sm font-black">الأمان والأجهزة المتصلة وتشفير البيانات</h2>
                  </div>
                  {currentUser && (
                    <button
                      type="button"
                      onClick={() => void refreshSessions()}
                      disabled={loadingSessions}
                      className="text-[11px] font-black text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1 hover:underline cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingSessions ? 'animate-spin' : ''}`} />
                      <span>تحديث</span>
                    </button>
                  )}
                </div>

                <div className="rounded-2xl bg-emerald-50/75 dark:bg-emerald-950/35 border border-emerald-200/70 dark:border-emerald-800/50 p-3.5 text-xs text-emerald-950 dark:text-emerald-100 leading-relaxed flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                  <div>
                    <strong>بياناتك مشفّرة ومحميّة بالكامل:</strong> جميع بياناتك المحلية (المحفظة، مساحة العمل، التفضيلات، التسبيح المحلي) تُخزّن مشفّرة بمفتاح خاص بجهازك، وحسابك محمي بدرع ضد محاولات التخمين (`Brute Force`).
                  </div>
                </div>

                {/* Signed-In Account Verification & Password Security */}
                {currentUser && (
                  <div className="space-y-3 pt-1">
                    <div className="rounded-2xl bg-slate-50/90 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 p-3.5 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            currentUser.emailVerified
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          <Mail className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5 flex-wrap">
                            <span>توثيق البريد الإلكتروني</span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                                currentUser.emailVerified
                                  ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                              }`}
                            >
                              {currentUser.emailVerified ? 'موثّق ✓' : 'بانتظار التأكيد'}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {currentUser.email || 'حساب مسجل'}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        {!currentUser.emailVerified && (
                          <button
                            type="button"
                            onClick={() => void handleSendVerifyEmail()}
                            disabled={sendingVerify}
                            className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-[11px] font-black cursor-pointer active:scale-95 transition-all disabled:opacity-50"
                          >
                            {sendingVerify ? 'جارٍ الإرسال...' : 'إرسال رابط التأكيد'}
                          </button>
                        )}
                        {currentUser.providerData?.some((p) => p.providerId === 'password') && (
                          <button
                            type="button"
                            onClick={() => void handleSendResetEmail()}
                            disabled={sendingReset}
                            className="px-3 py-2 rounded-xl bg-slate-200/80 dark:bg-slate-800 hover:bg-slate-300/70 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-[11px] font-black inline-flex items-center gap-1 cursor-pointer active:scale-95 transition-all disabled:opacity-50"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            <span>{sendingReset ? 'جارٍ الإرسال...' : 'تغيير كلمة المرور'}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Active Devices & Sessions Registry */}
                    <div className="rounded-2xl bg-slate-50/90 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-3">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                          <Smartphone className="w-4 h-4 text-emerald-600" />
                          <span>الأجهزة والجلسات النشطة ({activeSessions.length})</span>
                        </div>
                        {activeSessions.filter((s) => s.deviceId !== currentDeviceId).length > 0 && (
                          <button
                            type="button"
                            onClick={() => void handleRevokeAllOtherSessions()}
                            disabled={revokingId === '__all__'}
                            className="text-[11px] font-black text-rose-700 dark:text-rose-400 hover:underline cursor-pointer disabled:opacity-50"
                          >
                            {revokingId === '__all__' ? 'جارٍ الإنهاء...' : 'إنهاء جميع الأجهزة الأخرى'}
                          </button>
                        )}
                      </div>

                      {activeSessions.length > 0 ? (
                        <div className="space-y-2">
                          {activeSessions.map((sess) => {
                            const isCurrent = sess.deviceId === currentDeviceId;
                            return (
                              <div
                                key={sess.id}
                                className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-white dark:bg-slate-950/70 border border-slate-200/70 dark:border-slate-800"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div className="w-8 h-8 rounded-lg bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                                    {sess.platform === 'desktop' ? (
                                      <Monitor className="w-4 h-4" />
                                    ) : (
                                      <Smartphone className="w-4 h-4" />
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5 flex-wrap">
                                      <span className="truncate">{sess.deviceLabel}</span>
                                      {isCurrent && (
                                        <span className="px-1.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[9.5px] font-black">
                                          هذا الجهاز
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-[10.5px] text-slate-500 dark:text-slate-400">
                                      آخر نشاط: {new Date(sess.lastActiveAt).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' })}
                                    </div>
                                  </div>
                                </div>

                                {!isCurrent && (
                                  <button
                                    type="button"
                                    onClick={() => void handleRevokeSession(sess.deviceId)}
                                    disabled={revokingId === sess.deviceId}
                                    className="px-2.5 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 text-rose-700 dark:text-rose-300 text-[10.5px] font-black shrink-0 cursor-pointer disabled:opacity-50"
                                  >
                                    {revokingId === sess.deviceId ? '...' : 'إنهاء'}
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 py-1">
                          {loadingSessions
                            ? 'جارٍ تحميل الأجهزة المتصلة...'
                            : 'جلسة هذا الجهاز نشطة ومشفّرة.'}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => navigateTo({ page: 'about' })}
                    className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Info className="w-4 h-4 text-emerald-600" />
                    <span>حول شها ون</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleShareApp}
                    className="px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Share2 className="w-4 h-4" />
                    <span>مشاركة المنصة</span>
                  </button>
                </div>
              </div>

              {/* Danger Zone (Confirmed Logout + Confirmed Local Data Deletion) */}
              <div className="card-luxe p-5 space-y-3 border-rose-200/60 dark:border-rose-900/40">
                <h2 className="font-display text-sm font-black text-rose-700 dark:text-rose-300">
                  إدارة الجلسة والبيانات
                </h2>
                <div className="flex flex-wrap items-center gap-2.5">
                  {currentUser && (
                    <button
                      type="button"
                      onClick={() => setShowLogoutConfirm(true)}
                      className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-800 dark:text-slate-100 hover:text-rose-700 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>تسجيل الخروج من الحساب</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setShowDeleteConfirm(true)}
                    className="px-4 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 text-rose-700 dark:text-rose-300 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>مسح بياناتي المحلية ومساحة العمل</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Custom Liquid Glass Logout Confirmation Modal */}
      <ConfirmDialog
        isOpen={showLogoutConfirm}
        variant="logout"
        title="تأكيد تسجيل الخروج"
        description="هل أنت متأكد من رغبتك في تسجيل الخروج من حسابك في شها ون؟ ستبقى بياناتك المشفّرة محفوظة بأمان ويمكنك العودة في أي وقت."
        confirmLabel="نعم، تسجيل الخروج"
        cancelLabel="البقاء متصلاً"
        isLoading={isLoggingOut}
        onConfirm={handleConfirmLogout}
        onCancel={() => setShowLogoutConfirm(false)}
      />

      {/* Custom Liquid Glass Delete Local Data Confirmation Modal */}
      <ConfirmDialog
        isOpen={showDeleteConfirm}
        variant="danger"
        title="حذف البيانات المحلية نهائياً"
        description="سيؤدي هذا إلى مسح المحفظة المحلية، مساحة العمل المخزنة على هذا الجهاز، وتفضيلاتك ثم تسجيل الخروج. هل تريد المتابعة؟"
        confirmLabel="تأكيد الحذف"
        cancelLabel="إلغاء"
        onConfirm={handleDeleteData}
        onCancel={() => setShowDeleteConfirm(false)}
      />
    </div>
  );
};
