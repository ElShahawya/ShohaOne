import React, { useState } from 'react';
import {
  Heart,
  CheckCircle2,
  XCircle,
  Trash2,
  Flag,
  Eye,
  EyeOff,
  Clock,
  ShieldCheck
} from 'lucide-react';
import { useSadaqah } from '../../context/SadaqahContext';

interface SadaqahAdminTabProps {
  onSuccessToast: (msg: string) => void;
}

const REASON_LABELS: Record<string, string> = {
  duplicate: 'تكرار صفحة',
  inaccurate: 'معلومات غير دقيقة',
  privacy: 'طلب خصوصية من الأسرة',
  offensive: 'محتوى مخالف'
};

export const SadaqahAdminTab: React.FC<SadaqahAdminTabProps> = ({ onSuccessToast }) => {
  const {
    memorials,
    entries,
    reports,
    updateMemorial,
    deleteMemorial,
    deleteSadaqahEntry,
    resolveSadaqahReport
  } = useSadaqah();

  const [subTab, setSubTab] = useState<'memorials' | 'reports' | 'entries'>('memorials');

  const pendingMemorials = memorials.filter(m => m.status === 'pending');
  const pendingReports = reports.filter(r => r.status === 'pending');

  return (
    <div className="space-y-5" dir="rtl">
      <div className="rounded-3xl bg-gradient-to-l from-[#06241f] via-[#0c352e] to-slate-950 text-white p-5 border border-emerald-500/25 shadow-lg flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-black text-amber-300">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>المراجعة الإدارية — صدقة جارية لأهل شها</span>
          </div>
          <h3 className="font-display text-lg font-black">إدارة الصفحات التذكارية وحماية خصوصية الأسر</h3>
          <p className="text-xs text-emerald-100/80">
            اعتماد الصفحات الجديدة قبل النشر العام، ومنع التكرار، ومعالجة بلاغات الخصوصية والمحتوى.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="px-3 py-2 rounded-2xl bg-white/10 border border-white/15 text-center min-w-[74px]">
            <div className="text-lg font-black tabular-nums">{memorials.length}</div>
            <div className="text-[10px] text-emerald-100/80 font-bold">الصفحات</div>
          </div>
          <div className="px-3 py-2 rounded-2xl bg-amber-500/20 border border-amber-400/25 text-center min-w-[74px]">
            <div className="text-lg font-black tabular-nums text-amber-200">{pendingMemorials.length}</div>
            <div className="text-[10px] text-amber-100/90 font-bold">بانتظار الاعتماد</div>
          </div>
          {pendingReports.length > 0 && (
            <div className="px-3 py-2 rounded-2xl bg-rose-500/20 border border-rose-400/25 text-center min-w-[74px]">
              <div className="text-lg font-black tabular-nums text-rose-200">{pendingReports.length}</div>
              <div className="text-[10px] text-rose-100/90 font-bold">بلاغات</div>
            </div>
          )}
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'memorials' as const, label: `الصفحات التذكارية (${memorials.length})` },
          { id: 'reports' as const, label: `بلاغات الخصوصية والتكرار (${pendingReports.length})` },
          { id: 'entries' as const, label: `سجل الدعوات (${entries.length})` }
        ].map(t => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`px-4 py-2 rounded-2xl text-xs font-black cursor-pointer transition-all ${
              subTab === t.id
                ? 'bg-emerald-700 text-white shadow-sm'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* MEMORIALS MODERATION */}
      {subTab === 'memorials' && (
        <div className="space-y-3">
          {memorials.length === 0 ? (
            <div className="rounded-3xl bg-white dark:bg-slate-900 border border-dashed border-slate-200 dark:border-slate-700 p-8 text-center text-xs font-bold text-slate-400">
              لا توجد صفحات تذكارية مسجلة حتى الآن.
            </div>
          ) : (
            memorials.map(m => (
              <div
                key={m.id}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3 shadow-2xs"
              >
                <div className="flex items-start gap-3 min-w-0">
                  {m.photoUrl ? (
                    <img src={m.photoUrl} alt={m.fullName} className="w-12 h-12 rounded-2xl object-cover shrink-0" />
                  ) : (
                    <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 flex items-center justify-center shrink-0">
                      <Heart className="w-5 h-5" />
                    </div>
                  )}
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-black text-slate-900 dark:text-white">{m.fullName}</h4>
                      <span
                        className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                          m.status === 'approved'
                            ? 'bg-emerald-100 text-emerald-800'
                            : m.status === 'pending'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {m.status === 'approved' ? 'معتمد' : m.status === 'pending' ? 'بانتظار المراجعة' : 'مخفي/مرفوض'}
                      </span>
                    </div>
                    {m.relationNote && <p className="text-xs text-slate-500">{m.relationNote}</p>}
                    <p className="text-[11px] text-slate-400">
                      أضافها: {m.createdByName} • {m.prayersCount + m.tasbeehCount + m.quranCount + m.charityDeedsCount} مشاركة
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  {m.status !== 'approved' && (
                    <button
                      type="button"
                      onClick={async () => {
                        await updateMemorial(m.id, { status: 'approved' });
                        onSuccessToast(`تم اعتماد ونشر صفحة «${m.fullName}»`);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black inline-flex items-center gap-1 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>اعتماد</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      await updateMemorial(m.id, { status: m.status === 'hidden' ? 'approved' : 'hidden' });
                      onSuccessToast('تم تحديث حالة ظهور الصفحة');
                    }}
                    className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                    title={m.status === 'hidden' ? 'إظهار' : 'إخفاء'}
                  >
                    {m.status === 'hidden' ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!confirm(`هل تريد حذف صفحة «${m.fullName}» نهائياً؟`)) return;
                      await deleteMemorial(m.id);
                      onSuccessToast('تم حذف الصفحة التذكارية');
                    }}
                    className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 cursor-pointer"
                    title="حذف"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* REPORTS */}
      {subTab === 'reports' && (
        <div className="space-y-3">
          {reports.length === 0 ? (
            <div className="rounded-3xl bg-white dark:bg-slate-900 border border-dashed border-slate-200 dark:border-slate-700 p-8 text-center text-xs font-bold text-slate-400">
              لا توجد بلاغات حالياً.
            </div>
          ) : (
            reports.map(r => (
              <div
                key={r.id}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Flag className="w-4 h-4 text-rose-500" />
                    <span className="text-xs font-black text-slate-900 dark:text-white">{r.memorialName}</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700">
                      {REASON_LABELS[r.reason] || r.reason}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{r.details}</p>
                </div>
                {r.status === 'pending' ? (
                  <button
                    type="button"
                    onClick={async () => {
                      await resolveSadaqahReport(r.id);
                      onSuccessToast('تم إغلاق البلاغ بعد المراجعة');
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-black cursor-pointer"
                  >
                    تمت المعالجة
                  </button>
                ) : (
                  <span className="text-[11px] font-bold text-emerald-600 inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    مغلق
                  </span>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* ENTRIES MODERATION */}
      {subTab === 'entries' && (
        <div className="space-y-2.5">
          {entries.length === 0 ? (
            <div className="rounded-3xl bg-white dark:bg-slate-900 border border-dashed border-slate-200 dark:border-slate-700 p-8 text-center text-xs font-bold text-slate-400">
              لا توجد دعوات أو مشاركات مسجلة بعد.
            </div>
          ) : (
            entries.slice(0, 50).map(e => (
              <div
                key={e.id}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 flex items-start justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="text-[11px] font-black text-emerald-700 dark:text-emerald-400">
                    {e.authorName} • {new Date(e.createdAt).toLocaleDateString('ar-EG')}
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-200">{e.text}</p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await deleteSadaqahEntry(e.id);
                    onSuccessToast('تم حذف المشاركة من السجل');
                  }}
                  className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 cursor-pointer shrink-0"
                  title="حذف المشاركة"
                >
                  <XCircle className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
