import React, { useState } from 'react';
import { Bell, Send, Trash2, Radio, CloudOff, Sparkles } from 'lucide-react';
import { useLiveUpdates, BroadcastCategory } from '../../context/LiveUpdatesContext';
import { CustomSelect } from '../common/CustomSelect';

interface InstantBroadcastAdminTabProps {
  onSuccessToast: (msg: string) => void;
}

const BROADCAST_CAT_OPTIONS: { value: BroadcastCategory; label: string }[] = [
  { value: 'general', label: 'إشعار عام لأهالي شها' },
  { value: 'urgent', label: 'تنبيه عاجل جداً' },
  { value: 'trains', label: 'تحديث مواعيد القطارات' },
  { value: 'news', label: 'خبر جديد بشها' },
  { value: 'offers', label: 'عرض أو خصم جديد' }
];

const TARGET_PAGE_OPTIONS = [
  { value: '', label: 'بدون انتقال محدد' },
  { value: 'trains', label: 'صفحة مواعيد القطارات' },
  { value: 'emergency', label: 'صفحة الطوارئ والمستشفيات' },
  { value: 'blood', label: 'صفحة بنك الدم' },
  { value: 'sadaqah', label: 'صفحة الصدقة الجارية والسبحة' },
  { value: 'news', label: 'صفحة أخبار شها' },
  { value: 'categories', label: 'صفحة جميع الأقسام' },
  { value: 'charity', label: 'المبادرات الخيرية' },
  { value: 'ads', label: 'العروض والإعلانات' }
];

const QUICK_PRESETS: { label: string; category: BroadcastCategory; targetPage: string; title: string }[] = [
  { label: 'تحديث قطار', category: 'trains', targetPage: 'trains', title: 'تحديث فوري في مواعيد القطارات' },
  { label: 'تنبيه طارئ', category: 'urgent', targetPage: 'emergency', title: 'تنبيه هام وعاجل لأهالي شها' },
  { label: 'طلب دم عاجل', category: 'urgent', targetPage: 'blood', title: 'نداء تبرع بالدم عاجل' },
  { label: 'تذكير صدقة/دعاء', category: 'general', targetPage: 'sadaqah', title: 'تذكير بالدعاء والصدقة الجارية لأهل شها' },
  { label: 'خبر جديد', category: 'news', targetPage: 'news', title: 'خبر جديد في قرية شها' }
];

export const InstantBroadcastAdminTab: React.FC<InstantBroadcastAdminTabProps> = ({ onSuccessToast }) => {
  const { broadcasts, lastSyncError, sendLiveBroadcast, deleteBroadcast } = useLiveUpdates();

  const [bcTitle, setBcTitle] = useState('');
  const [bcBody, setBcBody] = useState('');
  const [bcCategory, setBcCategory] = useState<BroadcastCategory>('general');
  const [bcTargetPage, setBcTargetPage] = useState('');
  const [isSending, setIsSending] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bcTitle.trim() || !bcBody.trim()) return;
    setIsSending(true);
    try {
      const res = await sendLiveBroadcast({
        title: bcTitle.trim(),
        body: bcBody.trim(),
        category: bcCategory,
        targetPage: bcTargetPage || undefined,
        senderName: 'إدارة شها ون'
      });
      setBcTitle('');
      setBcBody('');
      onSuccessToast(
        res.cloudSynced
          ? 'تم بث الإشعار الفوري أونلاين لجميع المستخدمين ✓'
          : 'تم عرض الإشعار محلياً (تحقق من تسجيل دخول المشرف للبث السحابي)'
      );
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="space-y-5" dir="rtl">
      <div className="rounded-3xl bg-gradient-to-l from-rose-900 via-amber-900 to-slate-950 text-white p-5 border border-rose-500/25 shadow-lg flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-black text-amber-300">
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            <span>بث الإشعارات الفورية المباشرة — Instant Broadcast</span>
          </div>
          <h3 className="font-display text-lg sm:text-xl font-black">أرسل إشعاراً فورياً لكل مستخدمي شها ون</h3>
          <p className="text-xs text-rose-100/80">
            يظهر الإشعار فوراً كبانر علوي داخل المنصة + يُضاف لمركز الإشعارات + يصل كإشعار جهاز لمن فعّل التنبيهات.
          </p>
        </div>
        <div className="px-4 py-2 rounded-2xl bg-white/10 border border-white/15 text-center">
          <div className="text-xl font-black tabular-nums">{broadcasts.length}</div>
          <div className="text-[10px] text-rose-100/80 font-bold">إشعار مرسل</div>
        </div>
      </div>

      {lastSyncError && (
        <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 px-4 py-3 text-xs font-bold text-amber-900 dark:text-amber-200 flex items-center gap-2">
          <CloudOff className="w-4 h-4 shrink-0 text-amber-600" />
          <span>ملاحظة مزامنة: {lastSyncError}</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-xs"
      >
        {/* Quick Presets */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[11px] font-bold text-slate-500 inline-flex items-center gap-1 ml-1">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            قوالب سريعة:
          </span>
          {QUICK_PRESETS.map(p => (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                setBcCategory(p.category);
                setBcTargetPage(p.targetPage);
                setBcTitle(p.title);
              }}
              className="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-rose-400 cursor-pointer transition-colors"
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">عنوان الإشعار *</label>
            <input
              type="text"
              required
              value={bcTitle}
              onChange={e => setBcTitle(e.target.value)}
              placeholder="مثال: تحديث عاجل في مواعيد قطار المنصورة"
              className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold focus:outline-none focus:border-rose-500"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">تصنيف الإشعار</label>
            <CustomSelect
              value={bcCategory}
              onChange={v => setBcCategory(v as BroadcastCategory)}
              options={BROADCAST_CAT_OPTIONS}
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold text-slate-500 mb-1">نص الإشعار *</label>
            <textarea
              required
              rows={3}
              value={bcBody}
              onChange={e => setBcBody(e.target.value)}
              placeholder="اكتب نص الإشعار بوضوح..."
              className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold focus:outline-none focus:border-rose-500"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold text-slate-500 mb-1">الصفحة المستهدفة عند النقر (اختياري)</label>
            <CustomSelect value={bcTargetPage} onChange={setBcTargetPage} options={TARGET_PAGE_OPTIONS} />
          </div>
        </div>

        <button
          type="submit"
          disabled={isSending}
          className="px-5 py-2.5 rounded-2xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-black inline-flex items-center gap-2 shadow-md shadow-rose-600/20 cursor-pointer active:scale-95 transition-all"
        >
          <Send className="w-4 h-4" />
          <span>{isSending ? 'جارٍ الإرسال...' : 'بث الإشعار الفوري الآن'}</span>
        </button>
      </form>

      {/* Broadcast History */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3 shadow-xs">
        <h4 className="font-black text-sm text-slate-900 dark:text-white flex items-center gap-2">
          <Bell className="w-4 h-4 text-rose-500" />
          <span>سجل الإشعارات الفورية ({broadcasts.length})</span>
        </h4>
        {broadcasts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 p-8 text-center text-xs font-bold text-slate-400">
            لم يتم إرسال إشعارات فورية بعد.
          </div>
        ) : (
          <div className="space-y-2">
            {broadcasts.map(b => (
              <div
                key={b.id}
                className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-3.5 flex items-start justify-between gap-3"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="text-xs font-black text-slate-900 dark:text-white">{b.title}</div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{b.body}</p>
                  <div className="text-[10px] text-slate-400 font-bold pt-0.5">
                    {new Date(b.createdAt).toLocaleString('ar-EG')}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await deleteBroadcast(b.id);
                    onSuccessToast('تم حذف الإشعار من السجل');
                  }}
                  className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 hover:bg-rose-100 cursor-pointer shrink-0"
                  title="حذف"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
