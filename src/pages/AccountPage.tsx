import React, { useState, useMemo } from 'react';
import {
  User,
  Bell,
  Settings,
  Sun,
  Moon,
  Share2,
  Trash2,
  Shield,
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
  Activity
} from 'lucide-react';
import { useDirectory } from '../context/DirectoryContext';
import { useCommunityHub } from '../context/CommunityHubContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { getFavoriteIds } from '../utils/favorites';
import {
  getPushPermissionState,
  enableDeviceWebPush,
  sendTestDeviceNotification,
  getAccountPushOptIn,
  setAccountPushOptIn,
  getScheduledReminders,
  addScheduledReminder,
  deleteScheduledReminder,
  checkAndFireDueReminders,
  type PushSupportState,
  type PersonalReminder
} from '../utils/pushNotifications';
import { NativeTopBar } from '../components/common/NativeTopBar';
import { goBack, navigateTo } from '../utils/navigation';

interface AccountPageProps {
  initialTab?: 'profile' | 'notifications' | 'settings';
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const AccountPage: React.FC<AccountPageProps> = ({ initialTab = 'profile', onShowToast }) => {
  const { currentUser, isAdmin, listings, theme, toggleTheme, signInWithGoogle, signOut } = useDirectory();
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
  const { onboarding, openOnboarding, activityConfig, resetLocalWorkspaceAndOnboarding } = useWorkspace();

  const [tab, setTab] = useState<'profile' | 'activity' | 'notifications' | 'settings'>(initialTab);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pushPermission, setPushPermission] = useState<PushSupportState>(() => getPushPermissionState());
  const [isEnablingPush, setIsEnablingPush] = useState(false);
  const [accountPushOptIn, setAccountPushOptInState] = useState<boolean>(() => getAccountPushOptIn());
  const [reminders, setReminders] = useState<PersonalReminder[]>(() => getScheduledReminders());
  const [remTitle, setRemTitle] = useState('');
  const [remDelayMin, setRemDelayMin] = useState('15');

  const handleEnablePush = async () => {
    setIsEnablingPush(true);
    try {
      const res = await enableDeviceWebPush(accountPushOptIn);
      setPushPermission(res.permission);
      onShowToast?.(res.message, res.ok ? 'success' : 'info');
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
      if (!res.ok) {
        onShowToast?.('يرجى السماح بالإشعارات ليصلك التذكير في موعده.', 'info');
        return;
      }
    }
    const mins = Math.max(1, Math.min(1440, parseInt(remDelayMin, 10) || 15));
    addScheduledReminder(remTitle.trim(), 'تذكيرك الشخصي من منصة شها ون', mins);
    setReminders(getScheduledReminders());
    setRemTitle('');
    onShowToast?.(`تم ضبط التذكير ليصلك بعد ${mins} دقيقة`, 'success');
    void checkAndFireDueReminders();
  };

  const handleTestPush = async () => {
    const ok = await sendTestDeviceNotification();
    onShowToast?.(
      ok ? 'تم إرسال إشعار تجريبي إلى جهازك بنجاح!' : 'يرجى تفعيل إذن الإشعارات أولاً.',
      ok ? 'success' : 'info'
    );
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

  const handleDeleteData = async () => {
    clearAllUserLocalData();
    resetLocalWorkspaceAndOnboarding();
    if (currentUser) {
      await signOut().catch(() => {});
    }
    setConfirmDelete(false);
    onShowToast?.('تم حذف بياناتك المحلية ومساحة العمل وتسجيل الخروج بنجاح.', 'info');
  };

  return (
    <div className="space-y-5 pb-28 md:pb-8">
      <NativeTopBar
        title="الملف الشخصي وحسابي"
        subtitle="إدارة حسابك، مفضلاتك، طلباتك، وإعداداتك"
        onBack={() => goBack()}
        onShare={handleShareApp}
      />

      {/* Luxury Native Profile Hero Card */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#062823] via-[#0d3b34] to-slate-950 text-white border border-emerald-500/25 shadow-xl">
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 85% 20%, rgba(245, 158, 11, 0.22) 0%, transparent 45%), radial-gradient(circle at 10% 90%, rgba(16, 185, 129, 0.25) 0%, transparent 45%)'
          }}
        />
        <div className="relative z-10 p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              {currentUser?.photoURL ? (
                <img
                  src={currentUser.photoURL}
                  alt={currentUser.displayName || 'المستخدم'}
                  className="w-16 h-16 rounded-2xl object-cover ring-2 ring-amber-400/70 shadow-lg shrink-0"
                />
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-emerald-600 to-amber-500 text-white flex items-center justify-center font-display font-black text-2xl ring-2 ring-white/25 shadow-lg shrink-0">
                  {currentUser?.displayName?.charAt(0) || 'ش'}
                </div>
              )}

              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="font-display text-lg sm:text-xl font-black truncate">
                    {currentUser?.displayName || 'أهلاً بك في شها ون'}
                  </h1>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[10px] font-black">
                    {isAdmin ? <><Crown className="w-3 h-3" /> إدارة المنصة</> : currentUser ? 'عضو مسجل' : 'وضع الزائر'}
                  </span>
                </div>
                <p className="text-xs text-emerald-100/85 truncate">
                  {currentUser?.email || 'سجّل الدخول بحساب جوجل لحفظ ومزامنة مفضلاتك وحجوزاتك'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap shrink-0">
              <button
                type="button"
                onClick={() => navigateTo({ page: 'workspace' })}
                className="px-4 py-2.5 rounded-2xl bg-gradient-to-l from-amber-400 to-amber-300 hover:from-amber-300 hover:to-amber-200 text-slate-950 text-xs font-black inline-flex items-center gap-1.5 shadow-lg shadow-amber-950/25 active:scale-95 transition-all cursor-pointer"
              >
                <Briefcase className="w-4 h-4" />
                <span>مساحة العمل</span>
              </button>
              {currentUser ? (
                <button
                  type="button"
                  onClick={() => signOut()}
                  className="px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-rose-500/30 border border-white/15 text-xs font-black inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>تسجيل الخروج</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => signInWithGoogle()}
                  className="px-4 py-2.5 rounded-2xl bg-white text-emerald-950 hover:bg-emerald-50 text-xs font-black inline-flex items-center gap-1.5 shadow-md transition-all active:scale-95 cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>دخول بحساب جوجل</span>
                </button>
              )}
            </div>
          </div>

          {/* 4 Live Profile Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-2xl bg-white/[0.08] border border-white/10 p-3">
              <div className="text-[11px] text-emerald-200/80 font-bold flex items-center gap-1">
                <Heart className="w-3.5 h-3.5 text-rose-300" /> المفضلة
              </div>
              <div className="text-lg font-black tabular-nums mt-0.5">{favoriteListings.length}</div>
            </div>
            <div className="rounded-2xl bg-white/[0.08] border border-white/10 p-3">
              <div className="text-[11px] text-emerald-200/80 font-bold flex items-center gap-1">
                <ShoppingBag className="w-3.5 h-3.5 text-amber-300" /> الطلبات
              </div>
              <div className="text-lg font-black tabular-nums mt-0.5">{orders.length}</div>
            </div>
            <div className="rounded-2xl bg-white/[0.08] border border-white/10 p-3">
              <div className="text-[11px] text-emerald-200/80 font-bold flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-sky-300" /> الحجوزات
              </div>
              <div className="text-lg font-black tabular-nums mt-0.5">{doctorBookings.length}</div>
            </div>
            <div className="rounded-2xl bg-white/[0.08] border border-white/10 p-3">
              <div className="text-[11px] text-emerald-200/80 font-bold flex items-center gap-1">
                <Percent className="w-3.5 h-3.5 text-emerald-300" /> الكاش باك
              </div>
              <div className="text-lg font-black tabular-nums mt-0.5">{totalCashbackAvailable} <span className="text-[10px] font-bold">ج.م</span></div>
            </div>
          </div>
        </div>
      </div>

      {/* Native Segmented Tabs */}
      <div className="grid grid-cols-4 gap-1.5 p-1.5 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
        {([
          { id: 'profile', label: 'ملفي', Icon: User },
          { id: 'activity', label: 'نشاطي', Icon: Activity },
          { id: 'notifications', label: unreadCount > 0 ? `التنبيهات (${unreadCount})` : 'التنبيهات', Icon: Bell },
          { id: 'settings', label: 'الإعدادات', Icon: Settings }
        ] as const).map(item => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`py-2.5 px-2 rounded-xl text-[11px] sm:text-xs font-black flex items-center justify-center gap-1 transition-all cursor-pointer ${
              tab === item.id
                ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <item.Icon className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{item.label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: PROFILE & QUICK MODULES + FAVORITES */}
      {tab === 'profile' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[
              { title: 'مساحة العمل الخاصة', sub: `${activityConfig.workspaceTitleAr} — معزولة وتعمل بدون إنترنت`, icon: Briefcase, color: 'text-amber-700 bg-amber-50 dark:bg-amber-950/70 dark:text-amber-300', onClick: () => navigateTo({ page: 'workspace' }) },
              { title: 'السلة والطلبات والكاش باك', sub: `${orders.length} طلب · ${totalCashbackAvailable} ج.م كاش باك`, icon: ShoppingBag, color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/70', onClick: () => navigateTo({ page: 'orders' }) },
              { title: 'المحفظة الشخصية للميزانية', sub: `${walletEntries.length} بند مسجل (خاصة بك فقط)`, icon: Wallet, color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/70', onClick: () => navigateTo({ page: 'wallet' }) },
              { title: 'المحادثات والرسائل الخاصة', sub: 'تواصل مباشر مع مقدمي الخدمة والإدارة', icon: MessageCircle, color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/70', onClick: () => navigateTo({ page: 'chat' }) },
              { title: 'بوابة مقدمي الخدمات', sub: 'إدارة المحل، العيادة، الصيدلية، أو التوصيل', icon: Briefcase, color: 'text-sky-600 bg-sky-50 dark:bg-sky-950/70', onClick: () => navigateTo({ page: 'provider' }) },
              ...(isAdmin
                ? [{ title: 'لوحة الإدارة الرئيسية', sub: 'إدارة المنصة والأقسام والصلاحيات', icon: Crown, color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/70', onClick: () => navigateTo({ page: 'admin' }) }]
                : [])
            ].map(card => (
              <button
                key={card.title}
                type="button"
                onClick={card.onClick}
                className="card-luxe p-4 text-right hover:border-emerald-400 active:scale-[0.98] transition-all flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${card.color}`}>
                    <card.icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-black text-slate-900 dark:text-white truncate">{card.title}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{card.sub}</div>
                  </div>
                </div>
                <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            ))}
          </div>

          {/* Saved Favorites Section */}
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
                    className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 hover:border-emerald-400 flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-black truncate">{item.name}</div>
                      <div className="text-[11px] text-slate-500 truncate">{item.titleOrSpecialty || item.address}</div>
                    </div>
                    {item.phone && (
                      <a
                        href={`tel:${item.phone}`}
                        onClick={e => e.stopPropagation()}
                        className="p-2 rounded-xl bg-emerald-700 text-white shrink-0"
                        title="اتصال"
                      >
                        <Phone className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-6 text-center text-xs text-slate-500">
                لم تحفظ أي خدمات في المفضلة بعد — اضغط أيقونة القلب على أي خدمة للرجوع إليها سريعاً هنا.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: ACTIVITY (ORDERS & BOOKINGS) */}
      {tab === 'activity' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="card-luxe p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm sm:text-base font-black">أحدث الطلبات ({orders.length})</h3>
              <button type="button" onClick={() => navigateTo({ page: 'orders' })} className="text-xs font-bold text-emerald-700 cursor-pointer">عرض الكل</button>
            </div>
            {orders.length > 0 ? (
              orders.slice(0, 4).map(o => (
                <div key={o.id} className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-black truncate">{o.listingName}</div>
                    <div className="text-slate-500">{o.total.toLocaleString()} ج.م · {new Date(o.createdAt).toLocaleDateString('ar-EG')}</div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-black shrink-0">{o.status}</span>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-500 py-6 text-center">لا توجد طلبات مسجلة حتى الآن.</p>
            )}
          </div>

          <div className="card-luxe p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm sm:text-base font-black">حجوزات الأطباء ({doctorBookings.length})</h3>
              <button type="button" onClick={() => navigateTo({ page: 'provider' })} className="text-xs font-bold text-emerald-700 cursor-pointer">إدارة الحجوزات</button>
            </div>
            {doctorBookings.length > 0 ? (
              doctorBookings.slice(0, 4).map(b => (
                <div key={b.id} className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-black truncate">{b.doctorName} — دور #{b.queueNumber}</div>
                    <div className="text-slate-500">{b.date} · {b.timeSlot}</div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-sky-100 dark:bg-sky-950 text-sky-800 dark:text-sky-300 font-black shrink-0">{b.status}</span>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-500 py-6 text-center">لا توجد حجوزات طبية مسجلة حالياً.</p>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: NOTIFICATIONS */}
      {tab === 'notifications' && (
        <div className="space-y-4">
          <div className="card-luxe p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-black">تفضيلات الإشعارات وساعات الهدوء</h3>
              {unreadCount > 0 && (
                <button type="button" onClick={markAllNotificationsRead} className="text-xs font-bold text-emerald-700 inline-flex items-center gap-1 cursor-pointer">
                  <CheckCheck className="w-4 h-4" /> تحديد الكل كمقروء
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {([
                ['orders', 'الطلبات'],
                ['bookings', 'الحجوزات'],
                ['messages', 'الرسائل'],
                ['news', 'الأخبار'],
                ['emergency', 'الطوارئ']
              ] as const).map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 text-xs font-bold cursor-pointer">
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
            <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
              <label className="flex items-center gap-2 font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={preferences.quietHoursEnabled}
                  onChange={e => updatePreferences({ quietHoursEnabled: e.target.checked })}
                  className="accent-emerald-600"
                />
                <span>تفعيل ساعات الهدوء</span>
              </label>
              {preferences.quietHoursEnabled && (
                <div className="flex items-center gap-2">
                  <span>من</span>
                  <input type="time" value={preferences.quietHoursStart} onChange={e => updatePreferences({ quietHoursStart: e.target.value })} className="px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" />
                  <span>إلى</span>
                  <input type="time" value={preferences.quietHoursEnd} onChange={e => updatePreferences({ quietHoursEnd: e.target.value })} className="px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" />
                </div>
              )}
            </div>

            {/* Real Device Web Push (FCM + Service Worker) */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5 text-emerald-600" />
                  <span>إشعارات الجهاز الفورية (Web Push / FCM)</span>
                </div>
                <p className="text-[11px] text-slate-500">
                  {pushPermission === 'granted'
                    ? 'مفعّلة على هذا الجهاز — ستصلك التنبيهات حتى عند إغلاق المتصفح.'
                    : pushPermission === 'denied'
                      ? 'تم حظر الإشعارات من المتصفح — يمكنك السماح بها من إعدادات الموقع.'
                      : pushPermission === 'unsupported'
                        ? 'المتصفح الحالي لا يدعم إشعارات الدفع الفورية.'
                        : 'فعّل إشعارات الجهاز لاستلام تحديثات الطلبات والحجوزات والأخبار العاجلة.'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {pushPermission !== 'granted' && pushPermission !== 'unsupported' && (
                  <button
                    type="button"
                    disabled={isEnablingPush}
                    onClick={handleEnablePush}
                    className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer disabled:opacity-60"
                  >
                    {isEnablingPush ? 'جاري التفعيل...' : 'تفعيل إشعارات الجهاز'}
                  </button>
                )}
                {pushPermission === 'granted' && (
                  <button
                    type="button"
                    onClick={handleTestPush}
                    className="px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-black cursor-pointer"
                  >
                    تجربة إشعار الآن
                  </button>
                )}
              </div>
            </div>

            {currentUser && (
              <label className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={accountPushOptIn}
                  onChange={e => handleToggleAccountPushOptIn(e.target.checked)}
                  className="accent-emerald-600"
                />
                <span>ربط الإشعارات الفورية بحسابي ({currentUser.email || currentUser.displayName}) لاستلام تنبيهات الإدارة حسب رغبتي</span>
              </label>
            )}
          </div>

          {/* Personal Reminders Card */}
          <form onSubmit={handleAddReminder} className="card-luxe p-4 sm:p-5 space-y-3">
            <div>
              <h3 className="font-display text-sm font-black text-slate-900 dark:text-white">
                ضبط تذكير فوري على جهازك
              </h3>
              <p className="text-[11px] text-slate-500">
                اضبط تذكيراً للأذكار، موعد القطار، أو أي مشوار — يصلك كإشعار جهاز رسمي.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                required
                value={remTitle}
                onChange={e => setRemTitle(e.target.value)}
                placeholder="مثال: قراءة أذكار المساء / ميعاد قطار المنصورة"
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
              />
              <div className="flex items-center gap-1.5">
                {['15', '30', '60'].map(m => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setRemDelayMin(m)}
                    className={`px-2.5 py-2 rounded-xl text-[11px] font-black cursor-pointer ${
                      remDelayMin === m
                        ? 'bg-emerald-700 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {m} د
                  </button>
                ))}
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer shrink-0"
                >
                  ضبط
                </button>
              </div>
            </div>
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

          <div className="card-luxe p-4 sm:p-5 space-y-2">
            {notifications.length > 0 ? (
              notifications.map(n => (
                <div
                  key={n.id}
                  onClick={() => markNotificationRead(n.id)}
                  className={`p-3.5 rounded-2xl border cursor-pointer transition-colors ${
                    n.isRead
                      ? 'bg-slate-50/60 dark:bg-slate-900/40 border-slate-200/60 dark:border-slate-800'
                      : 'bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-slate-900 dark:text-white">{n.title}</span>
                    <span className="text-[10px] text-slate-400">{new Date(n.createdAt).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}</span>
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

      {/* TAB 4: SETTINGS & PRIVACY */}
      {tab === 'settings' && (
        <div className="card-luxe p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <div className="text-sm font-black">نوع الاستخدام والاهتمامات ({onboarding.interests.length} اهتمام)</div>
              <div className="text-xs text-slate-500">
                النشاط الحالي: {activityConfig.labelAr} — يمكنك تعديل اهتماماتك أو إعادة جولة البداية في أي وقت
              </div>
            </div>
            <button
              type="button"
              onClick={openOnboarding}
              className="px-4 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-black cursor-pointer"
            >
              تعديل الاهتمامات والبداية
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <div className="text-sm font-black">المظهر (الوضع الفاتح / الغامق)</div>
              <div className="text-xs text-slate-500">بدّل بين المظهر النهاري والليلي المريح للعين</div>
            </div>
            <button type="button" onClick={() => toggleTheme()} className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer">
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
              <span>{theme === 'dark' ? 'الوضع الفاتح' : 'الوضع الغامق'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <div className="text-sm font-black">حجم الخط</div>
              <div className="text-xs text-slate-500">مناسب للقراءة المريحة على الهواتف</div>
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

          <label className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800 cursor-pointer">
            <div>
              <div className="text-sm font-black">تقليل الحركة والمؤثرات</div>
              <div className="text-xs text-slate-500">لأداء أسرع على الأجهزة المتوسطة وتوفير البطارية</div>
            </div>
            <input
              type="checkbox"
              checked={preferences.reducedMotion}
              onChange={e => updatePreferences({ reducedMotion: e.target.checked })}
              className="w-5 h-5 accent-emerald-600"
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button type="button" onClick={handleShareApp} className="px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer">
              <Share2 className="w-4 h-4" />
              <span>مشاركة تطبيق شها ون</span>
            </button>

            {!confirmDelete ? (
              <button type="button" onClick={() => setConfirmDelete(true)} className="px-4 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer">
                <Trash2 className="w-4 h-4" />
                <span>حذف بياناتي وحسابي</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button type="button" onClick={handleDeleteData} className="px-3.5 py-2 rounded-xl bg-rose-600 text-white text-xs font-black cursor-pointer">تأكيد الحذف</button>
                <button type="button" onClick={() => setConfirmDelete(false)} className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold cursor-pointer">إلغاء</button>
              </div>
            )}
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 text-[11px] text-slate-500 flex items-start gap-2">
            <Shield className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>
              سياسة الخصوصية: لا تشارك منصة شها ون بيانات المستخدمين مع أي أطراف خارجية لأغراض تسويقية، وتظل المحفظة الشخصية والمحادثات والوصفات والحجوزات خاصة بصاحبها فقط.
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
