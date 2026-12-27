import React, { useEffect, useMemo, useState } from 'react';
import {
  TrainFront,
  Clock,
  Search,
  X,
  ArrowLeft,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Sparkles,
  Calendar,
  Settings2,
  Bell,
  BellRing
} from 'lucide-react';
import { useLiveUpdates, TrainScheduleItem } from '../context/LiveUpdatesContext';
import { useDirectory } from '../context/DirectoryContext';
import { NativeTopBar } from '../components/common/NativeTopBar';
import { goBack, navigateTo } from '../utils/navigation';
import { matchesQuery } from '../utils/search';
import { addScheduledReminder } from '../utils/pushNotifications';

interface TrainsPageProps {
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

function parseMinutes(hhmm: string): number {
  const [h, m] = (hhmm || '00:00').split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

function formatArabicTime12(hhmm: string): string {
  const [h, m] = (hhmm || '00:00').split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const period = h >= 12 ? 'م' : 'ص';
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

function formatRemaining(diffMins: number): string {
  const hrs = Math.floor(diffMins / 60);
  const mins = diffMins % 60;
  if (hrs === 0) return `بعد ${mins} دقيقة`;
  if (mins === 0) return `بعد ${hrs} ساعة`;
  return `بعد ${hrs} س و ${mins} د`;
}

function computeTrainReminderDelayMinutes(train: TrainScheduleItem, now: Date): number {
  const nowMins = now.getHours() * 60 + now.getMinutes();
  const depMins = parseMinutes(train.departureTime) + (train.status === 'delayed' ? train.delayMinutes || 0 : 0);
  const diff = depMins >= nowMins ? depMins - nowMins : 24 * 60 - nowMins + depMins;
  return Math.max(1, diff - 15);
}

export const TrainsPage: React.FC<TrainsPageProps> = ({ onShowToast }) => {
  const { trains } = useLiveUpdates();
  const { isAdmin } = useDirectory();
  const [search, setSearch] = useState('');
  const [selectedTo, setSelectedTo] = useState<string>('all');
  const [selectedType, setSelectedType] = useState<string>('all');
  const [now, setNow] = useState(() => new Date());
  const [remindedTrainIds, setRemindedTrainIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60000);
    return () => window.clearInterval(id);
  }, []);

  const handleScheduleTrainReminder = (tr: TrainScheduleItem) => {
    const delayMins = computeTrainReminderDelayMinutes(tr, new Date());
    const fireAtIso = new Date(Date.now() + delayMins * 60 * 1000).toISOString();
    addScheduledReminder(
      `تذكير قطار ${tr.trainNumber} (${tr.fromStation} ← ${tr.toStation})`,
      `باقي 15 دقيقة على قيام القطار الساعة ${formatArabicTime12(tr.departureTime)}${tr.status === 'delayed' ? ` (متأخر ${tr.delayMinutes || 15} د)` : ''}.`,
      delayMins,
      fireAtIso
    );
    setRemindedTrainIds((prev) => ({ ...prev, [tr.id]: true }));
    onShowToast?.(
      `تم ضبط تذكير ذكي قبل قيام قطار ${tr.trainNumber} بـ 15 دقيقة (${formatRemaining(delayMins)}).`,
      'success'
    );
  };

  const activeTrains = useMemo(
    () =>
      trains
        .filter(t => t.isActive !== false)
        .sort((a, b) => a.departureTime.localeCompare(b.departureTime)),
    [trains]
  );

  const destinations = useMemo(() => {
    const set = new Set<string>();
    activeTrains.forEach(t => {
      if (t.toStation) set.add(t.toStation);
    });
    return Array.from(set);
  }, [activeTrains]);

  const trainTypes = useMemo(() => {
    const set = new Set<string>();
    activeTrains.forEach(t => {
      if (t.trainType) set.add(t.trainType);
    });
    return Array.from(set);
  }, [activeTrains]);

  const filteredTrains = useMemo(() => {
    const q = search.trim();
    return activeTrains.filter(t => {
      if (selectedTo !== 'all' && t.toStation !== selectedTo) return false;
      if (selectedType !== 'all' && t.trainType !== selectedType) return false;
      if (!q) return true;
      return (
        matchesQuery(t.trainNumber, q) ||
        matchesQuery(t.fromStation, q) ||
        matchesQuery(t.toStation, q) ||
        matchesQuery(t.trainType, q) ||
        matchesQuery(t.notes, q)
      );
    });
  }, [activeTrains, search, selectedTo, selectedType]);

  // Compute next upcoming non-cancelled train based on current Egypt time
  const nextTrainInfo = useMemo(() => {
    const candidates = filteredTrains.filter(t => t.status !== 'cancelled');
    if (candidates.length === 0) return null;
    const nowMins = now.getHours() * 60 + now.getMinutes();

    let best: { train: TrainScheduleItem; diffMins: number } | null = null;
    for (const tr of candidates) {
      const depMins = parseMinutes(tr.departureTime) + (tr.status === 'delayed' ? tr.delayMinutes || 0 : 0);
      const diff = depMins >= nowMins ? depMins - nowMins : 24 * 60 - nowMins + depMins;
      if (!best || diff < best.diffMins) {
        best = { train: tr, diffMins: diff };
      }
    }
    return best;
  }, [filteredTrains, now]);

  return (
    <div className="space-y-4 pb-24 md:pb-10 max-w-4xl mx-auto" dir="rtl">
      <NativeTopBar
        title="مواعيد القطارات"
        subtitle="تحديث فوري ومباشر لمواعيد القطارات"
        backLabel="الرئيسية"
        onBack={() => goBack({ page: 'home' })}
        badgeText={`${activeTrains.length} رحلة`}
        badgeVariant="emerald"
      />

      {/* Next Departing Train Live Hero Card */}
      {nextTrainInfo && (
        <section className="relative overflow-hidden rounded-3xl p-4 sm:p-6 bg-gradient-to-br from-[#062823] via-[#0d3b34] to-slate-950 text-white border border-emerald-500/25 shadow-xl space-y-3">
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'radial-gradient(circle at 85% 20%, rgba(245, 158, 11, 0.2) 0%, transparent 45%), radial-gradient(circle at 12% 90%, rgba(16, 185, 129, 0.22) 0%, transparent 45%)'
            }}
          />
          <div className="relative z-10 flex items-center justify-between gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[11px] font-black">
              <Sparkles className="w-3.5 h-3.5" />
              <span>القطار القادم</span>
            </span>
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-xs font-black">
              <Clock className="w-3.5 h-3.5" />
              <span>{formatRemaining(nextTrainInfo.diffMins)}</span>
            </span>
          </div>

          <div className="relative z-10 flex items-center justify-between gap-3 flex-wrap">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-lg sm:text-2xl font-display font-black">
                <span>{nextTrainInfo.train.fromStation}</span>
                <ArrowLeft className="w-5 h-5 text-amber-400" />
                <span>{nextTrainInfo.train.toStation}</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-emerald-100/85 font-bold flex-wrap">
                <span className="px-2 py-0.5 rounded-lg bg-white/10">قطار {nextTrainInfo.train.trainNumber}</span>
                <span className="px-2 py-0.5 rounded-lg bg-white/10">{nextTrainInfo.train.trainType}</span>
                <span>{nextTrainInfo.train.days}</span>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => handleScheduleTrainReminder(nextTrainInfo.train)}
                className={`px-3.5 py-2.5 rounded-2xl text-xs font-black inline-flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer ${
                  remindedTrainIds[nextTrainInfo.train.id]
                    ? 'bg-emerald-500/25 border border-emerald-300/50 text-emerald-100'
                    : 'bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-md'
                }`}
              >
                {remindedTrainIds[nextTrainInfo.train.id] ? (
                  <>
                    <BellRing className="w-4 h-4" />
                    <span>تم ضبط التذكير</span>
                  </>
                ) : (
                  <>
                    <Bell className="w-4 h-4" />
                    <span>ذكّرني قبل 15 د</span>
                  </>
                )}
              </button>

              <div className="text-left bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl px-4 py-2.5">
                <div className="text-[10px] text-emerald-200 font-bold">موعد القيام</div>
                <div className="text-xl font-black text-amber-300 tabular-nums">
                  {formatArabicTime12(nextTrainInfo.train.departureTime)}
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Search & Filter Controls */}
      {activeTrains.length > 0 && (
        <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5 sm:p-4 space-y-3 shadow-2xs">
          <div className="relative">
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="ابحث برقم القطار أو المحطة أو النوع..."
              className="w-full pl-9 pr-10 py-2.5 rounded-2xl text-xs sm:text-sm font-bold bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-emerald-500"
            />
            <Search className="w-4 h-4 text-emerald-700 dark:text-emerald-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {destinations.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide pb-0.5">
              <button
                type="button"
                onClick={() => setSelectedTo('all')}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-black whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedTo === 'all'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                كل الوجهات
              </button>
              {destinations.map(dest => (
                <button
                  key={dest}
                  type="button"
                  onClick={() => setSelectedTo(dest)}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-black whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedTo === dest
                      ? 'bg-emerald-700 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  إلى {dest}
                </button>
              ))}
            </div>
          )}

          {trainTypes.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide pb-0.5">
              <button
                type="button"
                onClick={() => setSelectedType('all')}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedType === 'all'
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                كل الأنواع
              </button>
              {trainTypes.map(type => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setSelectedType(type)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedType === type
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Train Schedule List OR Clean Empty State */}
      {filteredTrains.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredTrains.map(tr => {
            const statusCfg =
              tr.status === 'delayed'
                ? {
                    label: `متأخر ${tr.delayMinutes || 15} د`,
                    cls: 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border-amber-300/60',
                    Icon: AlertTriangle
                  }
                : tr.status === 'cancelled'
                  ? {
                      label: 'ملغي اليوم',
                      cls: 'bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border-rose-300/60',
                      Icon: XCircle
                    }
                  : {
                      label: 'في الموعد',
                      cls: 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border-emerald-200/70',
                      Icon: CheckCircle2
                    };
            const StatusIcon = statusCfg.Icon;

            return (
              <article
                key={tr.id}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-2xs space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <TrainFront className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-display text-sm font-black text-slate-900 dark:text-white">
                          قطار {tr.trainNumber}
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                          {tr.trainType}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        <span>{tr.days}</span>
                      </div>
                    </div>
                  </div>

                  <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black border shrink-0 ${statusCfg.cls}`}>
                    <StatusIcon className="w-3 h-3" />
                    <span>{statusCfg.label}</span>
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                  <div>
                    <div className="text-[10px] text-slate-400 font-bold">قيام · {tr.fromStation}</div>
                    <div className="text-base font-black text-emerald-700 dark:text-emerald-400 tabular-nums">
                      {formatArabicTime12(tr.departureTime)}
                    </div>
                  </div>

                  <ArrowLeft className="w-4 h-4 text-amber-500 shrink-0" />

                  <div className="text-left">
                    <div className="text-[10px] text-slate-400 font-bold">وصول · {tr.toStation}</div>
                    <div className="text-base font-black text-slate-900 dark:text-white tabular-nums">
                      {tr.arrivalTime ? formatArabicTime12(tr.arrivalTime) : '—'}
                    </div>
                  </div>
                </div>

                {tr.notes && (
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200/50 dark:border-amber-900/40 rounded-xl px-3 py-2">
                    {tr.notes}
                  </p>
                )}

                {tr.status !== 'cancelled' && (
                  <div className="pt-1 flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() => handleScheduleTrainReminder(tr)}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-black inline-flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer border ${
                        remindedTrainIds[tr.id]
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                          : 'bg-slate-50 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {remindedTrainIds[tr.id] ? (
                        <>
                          <BellRing className="w-3.5 h-3.5 text-emerald-600" />
                          <span>تم ضبط تذكير القطار</span>
                        </>
                      ) : (
                        <>
                          <Bell className="w-3.5 h-3.5 text-amber-500" />
                          <span>تذكير قبل القيام بـ 15 د</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center space-y-3">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
            <TrainFront className="w-7 h-7" />
          </div>
          <h2 className="font-display text-base font-black text-slate-900 dark:text-white">
            {activeTrains.length === 0
              ? 'لا توجد مواعيد قطارات مضافة حالياً'
              : 'لا توجد رحلات مطابقة للبحث'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
            {activeTrains.length === 0
              ? 'يتم نشر وتحديث مواعيد القطارات المعتمدة وحالة التأخيرات مباشرة أونلاين من لوحة إدارة شها ون دون أي مواعيد غير موثقة.'
              : 'جرب تغيير الفلتر أو مسح كلمة البحث لعرض جميع الرحلات المتاحة.'}
          </p>
          {isAdmin && activeTrains.length === 0 && (
            <button
              type="button"
              onClick={() => navigateTo({ page: 'admin' })}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer"
            >
              <Settings2 className="w-4 h-4" />
              <span>إضافة مواعيد القطارات من لوحة التحكم</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
