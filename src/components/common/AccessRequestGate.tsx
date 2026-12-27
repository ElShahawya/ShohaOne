import React, { useState } from 'react';
import {
  ShieldCheck,
  Lock,
  Clock,
  XCircle,
  Send,
  LogIn,
  ArrowRight,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';
import { useDirectory } from '../../context/DirectoryContext';
import { useAccessControl } from '../../context/AccessControlContext';
import { RESTRICTED_FEATURES, type RestrictedFeatureKey } from '../../utils/accessControl';
import { NativeTopBar } from './NativeTopBar';
import { navigateTo } from '../../utils/navigation';

interface AccessRequestGateProps {
  featureKey: RestrictedFeatureKey;
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
  onOpenAuthModal?: (tab?: 'signin' | 'signup' | 'reset') => void;
}

export const AccessRequestGate: React.FC<AccessRequestGateProps> = ({
  featureKey,
  onShowToast,
  onOpenAuthModal
}) => {
  const { currentUser } = useDirectory();
  const { getLatestRequestForFeature, requestFeatureAccess, isLoadingAccess } = useAccessControl();
  const meta = RESTRICTED_FEATURES[featureKey];
  const latestRequest = getLatestRequestForFeature(featureKey);

  const [businessOrActivity, setBusinessOrActivity] = useState('');
  const [phone, setPhone] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      const res = await requestFeatureAccess({
        featureKey,
        businessOrActivity,
        phone,
        reason
      });
      if (res.success) {
        setBusinessOrActivity('');
        setPhone('');
        setReason('');
        onShowToast?.('تم إرسال طلب الصلاحية بنجاح — ستراجعه الإدارة وتفعّل الوصول فور الاعتماد.', 'success');
      } else {
        setFormError(res.error || 'تعذر إرسال الطلب.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5 pb-12 max-w-2xl mx-auto">
      <NativeTopBar
        title={meta.shortTitleAr}
        subtitle="صلاحية خاصة تتطلب موافقة الإدارة"
        backLabel="حسابي"
        backRoute={{ page: 'account' }}
        badgeText="وصول محمي"
        badgeVariant="amber"
      />

      <div className="relative overflow-hidden rounded-[2rem] bg-white/90 dark:bg-slate-900/90 backdrop-blur-2xl border border-slate-200/80 dark:border-slate-800 shadow-xl p-6 sm:p-8 space-y-6">
        <div className="pointer-events-none absolute -top-24 -left-24 w-64 h-64 rounded-full bg-emerald-500/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -right-24 w-64 h-64 rounded-full bg-amber-500/10 blur-3xl" />

        <div className="relative flex items-start gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-700 to-teal-700 text-white flex items-center justify-center shadow-lg shadow-emerald-900/20 shrink-0">
            <Lock className="w-6 h-6" />
          </div>
          <div className="space-y-1.5 min-w-0">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 border border-amber-200/80 dark:border-amber-800/60 text-amber-800 dark:text-amber-300 text-[11px] font-black">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>نظام صلاحيات ذكي ومُؤمَّن من الخادم</span>
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
              {meta.titleAr}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {meta.descriptionAr}
            </p>
          </div>
        </div>

        <div className="relative rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 p-4 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          <span className="font-black text-slate-900 dark:text-white">لمن تُمنح هذه الصلاحية؟ </span>
          {meta.whoCanRequestAr}
        </div>

        {isLoadingAccess ? (
          <div className="py-8 text-center text-xs font-bold text-slate-500">
            جاري التحقق من صلاحيات حسابك...
          </div>
        ) : !currentUser ? (
          <div className="relative rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/35 border border-emerald-200/80 dark:border-emerald-800/60 p-5 text-center space-y-3">
            <p className="text-xs sm:text-sm font-bold text-emerald-950 dark:text-emerald-200">
              لتقديم طلب الوصول إلى «{meta.shortTitleAr}»، يرجى تسجيل الدخول بحسابك في شها ون أولاً.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => (onOpenAuthModal ? onOpenAuthModal('signin') : navigateTo({ page: 'account' }))}
                className="px-5 py-2.5 rounded-2xl bg-gradient-to-l from-emerald-700 to-teal-700 hover:from-emerald-800 hover:to-teal-800 text-white text-xs font-black inline-flex items-center gap-2 shadow-md cursor-pointer active:scale-95 transition-all"
              >
                <LogIn className="w-4 h-4" />
                <span>تسجيل الدخول أو إنشاء حساب</span>
              </button>
              <button
                type="button"
                onClick={() => navigateTo({ page: 'home' })}
                className="px-4 py-2.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowRight className="w-3.5 h-3.5" />
                <span>العودة للرئيسية</span>
              </button>
            </div>
          </div>
        ) : latestRequest?.status === 'pending' ? (
          <div className="relative rounded-2xl bg-amber-50/85 dark:bg-amber-950/35 border border-amber-200/80 dark:border-amber-800/60 p-5 space-y-2.5">
            <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-black text-sm">
              <Clock className="w-5 h-5 shrink-0" />
              <span>طلبك قيد المراجعة من إدارة شها ون</span>
            </div>
            <p className="text-xs text-amber-900/85 dark:text-amber-200/90 leading-relaxed">
              تم تسجيل طلبك لنشاط «{latestRequest.businessOrActivity}» بتاريخ{' '}
              {new Date(latestRequest.createdAt).toLocaleDateString('ar-EG')}. بمجرد اعتماد الإدارة ستُفتح لك هذه المساحة تلقائياً.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="relative space-y-4">
            {latestRequest?.status === 'rejected' && (
              <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200/80 dark:border-rose-800/60 p-4 space-y-1">
                <div className="flex items-center gap-2 text-rose-700 dark:text-rose-300 font-black text-xs">
                  <XCircle className="w-4 h-4 shrink-0" />
                  <span>تم رفض طلبك السابق — يمكنك تحديث البيانات وإعادة التقديم</span>
                </div>
                {latestRequest.reviewNote && (
                  <p className="text-xs text-rose-700/90 dark:text-rose-200/90">
                    ملاحظة الإدارة: {latestRequest.reviewNote}
                  </p>
                )}
              </div>
            )}

            {latestRequest?.status === 'revoked' && (
              <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200/80 dark:border-amber-800/60 p-4 space-y-1">
                <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-black text-xs">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>تم إيقاف هذه الصلاحية سابقاً من الإدارة</span>
                </div>
                {latestRequest.reviewNote && (
                  <p className="text-xs text-amber-900/85 dark:text-amber-200/90">
                    السبب: {latestRequest.reviewNote}
                  </p>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <label className="block text-xs font-black text-slate-700 dark:text-slate-200">
                  اسم النشاط / المهنة / الدور <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={140}
                  value={businessOrActivity}
                  onChange={(e) => setBusinessOrActivity(e.target.value)}
                  placeholder="مثال: صيدلية الشفاء / عيادة د. أحمد / محل..."
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-black text-slate-700 dark:text-slate-200">
                  رقم الهاتف للتواصل والتحقق <span className="text-rose-500">*</span>
                </label>
                <input
                  type="tel"
                  required
                  dir="ltr"
                  minLength={8}
                  maxLength={25}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="010xxxxxxxx"
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-left focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-black text-slate-700 dark:text-slate-200">
                سبب طلب الصلاحية وتفاصيل نشاطك في شها <span className="text-rose-500">*</span>
              </label>
              <textarea
                required
                rows={3}
                minLength={6}
                maxLength={600}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="اكتب نبذة مختصرة عن نشاطك أو دورك داخل القرية لمساعدة الإدارة في التحقق والموافقة السريعة..."
                className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm focus:outline-none focus:border-emerald-500 resize-none"
              />
            </div>

            {formError && (
              <div
                role="alert"
                className="rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-3.5 py-2.5 text-xs font-bold text-rose-700 dark:text-rose-300"
              >
                {formError}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>جميع الصلاحيات والأنظمة مجانية تماماً لأهالي شها</span>
              </span>
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-3 rounded-2xl bg-gradient-to-l from-emerald-700 to-teal-700 hover:from-emerald-800 hover:to-teal-800 disabled:opacity-60 text-white text-xs sm:text-sm font-black inline-flex items-center gap-2 shadow-lg shadow-emerald-900/20 active:scale-95 transition-all cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>{submitting ? 'جاري إرسال الطلب...' : 'إرسال طلب الصلاحية للإدارة'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
