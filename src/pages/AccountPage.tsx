import React, { useState } from 'react';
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
  Wallet
} from 'lucide-react';
import { useDirectory } from '../context/DirectoryContext';
import { useCommunityHub } from '../context/CommunityHubContext';
import { NativeTopBar } from '../components/common/NativeTopBar';
import { goBack, navigateTo } from '../utils/navigation';

interface AccountPageProps {
  initialTab?: 'profile' | 'notifications' | 'settings';
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const AccountPage: React.FC<AccountPageProps> = ({ initialTab = 'profile', onShowToast }) => {
  const { currentUser, theme, toggleTheme, signInWithGoogle, signOut } = useDirectory();
  const {
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    preferences,
    updatePreferences,
    orders,
    doctorBookings,
    clearAllUserLocalData
  } = useCommunityHub();

  const [tab, setTab] = useState<'profile' | 'notifications' | 'settings'>(initialTab);
  const [confirmDelete, setConfirmDelete] = useState(false);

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
    if (currentUser) {
      await signOut().catch(() => {});
    }
    setConfirmDelete(false);
    onShowToast?.('تم حذف بياناتك المحلية وتسجيل الخروج بنجاح.', 'info');
  };

  return (
    <div className="space-y-5">
      <NativeTopBar title="حسابي والإشعارات والإعدادات" onBack={() => goBack()} />

      <div className="grid grid-cols-3 gap-2">
        <button type="button" onClick={() => setTab('profile')} className={`py-2.5 rounded-2xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${tab === 'profile' ? 'bg-emerald-700 text-white' : 'card-luxe'}`}>
          <User className="w-4 h-4" />
          <span>حسابي</span>
        </button>
        <button type="button" onClick={() => setTab('notifications')} className={`py-2.5 rounded-2xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${tab === 'notifications' ? 'bg-emerald-700 text-white' : 'card-luxe'}`}>
          <Bell className="w-4 h-4" />
          <span>الإشعارات ({notifications.filter(n => !n.isRead).length})</span>
        </button>
        <button type="button" onClick={() => setTab('settings')} className={`py-2.5 rounded-2xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${tab === 'settings' ? 'bg-emerald-700 text-white' : 'card-luxe'}`}>
          <Settings className="w-4 h-4" />
          <span>الإعدادات</span>
        </button>
      </div>

      {/* PROFILE TAB */}
      {tab === 'profile' && (
        <div className="space-y-4">
          <div className="card-luxe p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 flex items-center justify-center font-black text-lg">
                {currentUser?.displayName?.charAt(0) || 'ش'}
              </div>
              <div>
                <h2 className="font-display text-base font-black text-slate-900 dark:text-white">
                  {currentUser?.displayName || 'زائر منصة شها ون'}
                </h2>
                <p className="text-xs text-slate-500">
                  {currentUser?.email || 'سجّل الدخول بحساب جوجل لحفظ مفضلاتك وحجوزاتك ومزامنتها'}
                </p>
              </div>
            </div>
            {currentUser ? (
              <button type="button" onClick={() => signOut()} className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 text-xs font-bold text-rose-600 cursor-pointer">
                تسجيل الخروج
              </button>
            ) : (
              <button type="button" onClick={() => signInWithGoogle()} className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer">
                تسجيل الدخول بحساب جوجل
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button type="button" onClick={() => navigateTo({ page: 'orders' })} className="card-luxe p-4 text-right hover:border-emerald-400 cursor-pointer space-y-1">
              <ShoppingBag className="w-5 h-5 text-emerald-600" />
              <div className="text-sm font-black">طلباتي والكاش باك</div>
              <div className="text-xs text-slate-500">{orders.length} طلب مسجل</div>
            </button>
            <button type="button" onClick={() => navigateTo({ page: 'wallet' })} className="card-luxe p-4 text-right hover:border-emerald-400 cursor-pointer space-y-1">
              <Wallet className="w-5 h-5 text-amber-600" />
              <div className="text-sm font-black">المحفظة الشخصية</div>
              <div className="text-xs text-slate-500">تنظيم المصروفات والميزانية</div>
            </button>
            <button type="button" onClick={() => navigateTo({ page: 'provider' })} className="card-luxe p-4 text-right hover:border-emerald-400 cursor-pointer space-y-1">
              <Briefcase className="w-5 h-5 text-sky-600" />
              <div className="text-sm font-black">لوحة مقدم الخدمة</div>
              <div className="text-xs text-slate-500">إدارة المحل أو العيادة أو الصيدلية ({doctorBookings.length} حجز)</div>
            </button>
          </div>
        </div>
      )}

      {/* NOTIFICATIONS TAB */}
      {tab === 'notifications' && (
        <div className="space-y-4">
          <div className="card-luxe p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-black">التحكم في أنواع الإشعارات وساعات الهدوء</h3>
              {notifications.some(n => !n.isRead) && (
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
          </div>

          <div className="card-luxe p-4 space-y-2">
            {notifications.length > 0 ? (
              notifications.map(n => (
                <div
                  key={n.id}
                  onClick={() => markNotificationRead(n.id)}
                  className={`p-3 rounded-2xl border cursor-pointer transition-colors ${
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

      {/* SETTINGS TAB */}
      {tab === 'settings' && (
        <div className="card-luxe p-5 space-y-4">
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

          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 text-[11px] text-slate-500 flex items-start gap-2">
            <Shield className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>
              سياسة الخصوصية: لا تشارك منصة شها ون بيانات المستخدمين مع أي أطراف خارجية لأغراض تسويقية، وتظل المحفظة الشخصية والوصفات والحجوزات خاصة بصاحبها فقط.
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
