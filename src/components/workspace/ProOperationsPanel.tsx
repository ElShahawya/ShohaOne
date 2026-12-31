import React, { useMemo } from 'react';
import {
  Scale,
  Wrench,
  Truck,
  HardHat,
  Scissors,
  Briefcase,
  CheckCircle2,
  MessageCircle,
  Calendar,
  TrendingUp
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { buildWhatsAppLink } from '../../utils/workspaceSpecialties';

interface ProOperationsPanelProps {
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const ProOperationsPanel: React.FC<ProOperationsPanelProps> = ({ onShowToast }) => {
  const { workspace, activityConfig, updateItemProgress, upsertWorkspaceRecord } = useWorkspace();
  const type = workspace.activityType;
  const todayStr = new Date().toISOString().slice(0, 10);

  const activeRecords = useMemo(
    () => workspace.records.filter(r => r.status === 'pending' || r.status === 'in_progress'),
    [workspace.records]
  );

  const Icon =
    type === 'lawyer'
      ? Scale
      : type === 'workshop'
        ? Wrench
        : type === 'transport'
          ? Truck
          : type === 'contractor'
            ? HardHat
            : type === 'beauty'
              ? Scissors
              : Briefcase;

  const headline =
    type === 'lawyer'
      ? 'متابعة تقدم القضايا وجدول الجلسات القادمة'
      : type === 'workshop'
        ? 'متابعة أوامر الصيانة والإشعار الفوري للعملاء'
        : type === 'transport'
          ? 'لوحة التشغيل اليومي للرحلات والوقود'
          : type === 'contractor'
            ? 'نسب إنجاز المواقع والمشاريع الجارية'
            : type === 'beauty'
              ? 'حجوزات اليوم ومتابعة جلسات الصالون'
              : 'لوحة العمليات اليومية السريعة';

  // Transport profitability quick KPI
  const transportStats = useMemo(() => {
    if (type !== 'transport') return null;
    const tripsCount = workspace.records.filter(r => r.kind === 'trip').length;
    const income = workspace.ledger.filter(l => l.type === 'income').reduce((s, l) => s + l.amount, 0);
    const expense = workspace.ledger.filter(l => l.type === 'expense').reduce((s, l) => s + l.amount, 0);
    const marginPct = income > 0 ? Math.round(((income - expense) / income) * 100) : 0;
    return { tripsCount, marginPct };
  }, [type, workspace.records, workspace.ledger]);

  return (
    <div className="card-luxe p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-sm sm:text-base font-black flex items-center gap-2 text-slate-900 dark:text-white">
          <Icon className="w-4 h-4 text-emerald-600" />
          <span>{headline}</span>
        </h3>
        <span className="text-[11px] font-black text-emerald-700 dark:text-emerald-300">
          {activeRecords.length} عملية نشطة
        </span>
      </div>

      {/* Progress Tracker for Lawyer Cases & Contractor Projects */}
      {activityConfig.features.progressTracking && workspace.items.length > 0 && (
        <div className="space-y-2.5">
          <div className="text-xs font-black text-slate-700 dark:text-slate-200">
            {type === 'lawyer' ? 'مؤشر إنجاز القضايا والملفات' : 'مؤشر إنجاز المواقع والمقاولات'}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {workspace.items.slice(0, 8).map(item => {
              const pct = item.progressPercent ?? 0;
              return (
                <div
                  key={item.id}
                  className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black truncate">{item.name}</span>
                    <span className="font-black text-emerald-700 dark:text-emerald-400 tabular-nums">{pct}%</span>
                  </div>
                  {item.scheduleText && <div className="text-[10.5px] text-slate-500">{item.scheduleText}</div>}
                  <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-l from-emerald-600 to-teal-500 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-1 pt-0.5">
                    {[0, 25, 50, 75, 100].map(val => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => {
                          updateItemProgress(item.id, val);
                          onShowToast?.(`تم تحديث نسبة إنجاز "${item.name}" إلى ${val}%.`, 'success');
                        }}
                        className={`px-2 py-1 rounded-lg text-[10px] font-black cursor-pointer ${
                          pct === val
                            ? 'bg-emerald-700 text-white'
                            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {val}%
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Transport Summary Strip */}
      {transportStats && (
        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="p-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/50">
            <div className="text-slate-500 font-bold">إجمالي الرحلات المسجلة</div>
            <div className="text-lg font-black text-emerald-700 dark:text-emerald-400 tabular-nums">
              {transportStats.tripsCount} رحلة
            </div>
          </div>
          <div className="p-3 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/50">
            <div className="text-slate-500 font-bold flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5 text-amber-600" /> هامش التشغيل بعد الوقود
            </div>
            <div className="text-lg font-black text-amber-700 dark:text-amber-300 tabular-nums">
              {transportStats.marginPct}%
            </div>
          </div>
        </div>
      )}

      {/* Active Operations Quick Board with 1-Tap Complete & WhatsApp Ready Notice */}
      {activeRecords.length > 0 ? (
        <div className="space-y-2">
          <div className="text-xs font-black text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-emerald-600" />
            <span>
              {type === 'lawyer'
                ? 'الجلسات والإجراءات القادمة'
                : type === 'workshop'
                  ? 'أوامر الصيانة المفتوحة'
                  : type === 'beauty'
                    ? 'مواعيد الجلسات القادمة'
                    : 'العمليات قيد التنفيذ'}
            </span>
          </div>
          {activeRecords.slice(0, 6).map(rec => {
            const readyMsg =
              type === 'workshop'
                ? `السلام عليكم ${rec.clientName || ''}، تم الانتهاء من صيانة (${rec.title}) في ${
                    workspace.businessName || 'الورشة'
                  } وجاهز للاستلام.`
                : type === 'lawyer'
                  ? `تذكير من ${workspace.businessName || 'المكتب القانوني'}: موعد (${rec.title}) بتاريخ ${
                      rec.date || todayStr
                    }${rec.timeSlot ? ` الساعة ${rec.timeSlot}` : ''}.`
                  : `تأكيد من ${workspace.businessName || activityConfig.workspaceTitleAr}: بخصوص (${rec.title})${
                      rec.date ? ` بتاريخ ${rec.date}` : ''
                    }.`;
            const waUrl = buildWhatsAppLink(rec.clientPhone, readyMsg);
            return (
              <div
                key={rec.id}
                className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-black text-slate-900 dark:text-white truncate">{rec.title}</div>
                  <div className="text-[11px] text-slate-500">
                    {rec.clientName || '—'}{rec.date ? ` · ${rec.date}` : ''}{rec.timeSlot ? ` · ${rec.timeSlot}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      upsertWorkspaceRecord({ ...rec, status: 'completed' });
                      onShowToast?.(`تم إنهاء "${rec.title}" بنجاح.`, 'success');
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> تم الإنجاز
                  </button>
                  {waUrl && (
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-black inline-flex items-center gap-1"
                    >
                      <MessageCircle className="w-3.5 h-3.5" /> واتساب
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 text-center text-xs text-slate-500">
          لا توجد عمليات مفتوحة حالياً — أضف أول {activityConfig.entityLabels.record} من تبويب «{activityConfig.entityLabels.recordsPlural}».
        </div>
      )}
    </div>
  );
};
