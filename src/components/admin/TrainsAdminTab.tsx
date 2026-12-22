import React, { useState, useMemo } from 'react';
import {
  TrainFront,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Search,
  Edit3,
  Eye,
  EyeOff,
  Cloud,
  CloudOff,
  Clock,
  ArrowLeftRight
} from 'lucide-react';
import {
  useLiveUpdates,
  TrainType,
  TrainStatus,
  TrainScheduleItem
} from '../../context/LiveUpdatesContext';
import { CustomSelect } from '../common/CustomSelect';

interface TrainsAdminTabProps {
  onSuccessToast: (msg: string) => void;
}

const TRAIN_TYPE_OPTIONS: { value: TrainType; label: string }[] = [
  { value: 'مميز', label: 'قطار مميز' },
  { value: 'روسي', label: 'قطار روسي' },
  { value: 'مكيف', label: 'قطار مكيف' },
  { value: 'VIP', label: 'قطار VIP' },
  { value: 'تحيا مصر', label: 'تحيا مصر' },
  { value: 'إسباني', label: 'إسباني' }
];

const TRAIN_STATUS_OPTIONS: { value: TrainStatus; label: string }[] = [
  { value: 'on_time', label: 'في الموعد' },
  { value: 'delayed', label: 'متأخر' },
  { value: 'cancelled', label: 'ملغي اليوم' }
];

const ROUTE_PRESETS = [
  { from: 'المنصورة', to: 'القاهرة' },
  { from: 'القاهرة', to: 'المنصورة' },
  { from: 'المنصورة', to: 'الزقازيق' },
  { from: 'المنصورة', to: 'طنطا' },
  { from: 'المنصورة', to: 'دمياط' }
];

export const TrainsAdminTab: React.FC<TrainsAdminTabProps> = ({ onSuccessToast }) => {
  const {
    trains,
    lastSyncError,
    saveTrainSchedule,
    deleteTrainSchedule,
    updateTrainStatus,
    toggleTrainActive
  } = useLiveUpdates();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [trainNumber, setTrainNumber] = useState('');
  const [trainType, setTrainType] = useState<TrainType>('روسي');
  const [fromStation, setFromStation] = useState('المنصورة');
  const [toStation, setToStation] = useState('القاهرة');
  const [departureTime, setDepartureTime] = useState('07:00');
  const [arrivalTime, setArrivalTime] = useState('');
  const [days, setDays] = useState('يومياً');
  const [trainStatus, setTrainStatus] = useState<TrainStatus>('on_time');
  const [delayMinutes, setDelayMinutes] = useState('15');
  const [trainNotes, setTrainNotes] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const filteredTrains = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return trains;
    return trains.filter(
      t =>
        t.trainNumber.toLowerCase().includes(q) ||
        t.fromStation.toLowerCase().includes(q) ||
        t.toStation.toLowerCase().includes(q) ||
        t.trainType.toLowerCase().includes(q)
    );
  }, [trains, searchQuery]);

  const resetForm = () => {
    setEditingId(null);
    setTrainNumber('');
    setTrainType('روسي');
    setFromStation('المنصورة');
    setToStation('القاهرة');
    setDepartureTime('07:00');
    setArrivalTime('');
    setDays('يومياً');
    setTrainStatus('on_time');
    setDelayMinutes('15');
    setTrainNotes('');
  };

  const handleEdit = (t: TrainScheduleItem) => {
    setEditingId(t.id);
    setTrainNumber(t.trainNumber);
    setTrainType(t.trainType);
    setFromStation(t.fromStation);
    setToStation(t.toStation);
    setDepartureTime(t.departureTime);
    setArrivalTime(t.arrivalTime || '');
    setDays(t.days || 'يومياً');
    setTrainStatus(t.status);
    setDelayMinutes(String(t.delayMinutes || 15));
    setTrainNotes(t.notes || '');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trainNumber.trim() || !fromStation.trim() || !toStation.trim() || !departureTime) return;
    setIsSaving(true);
    try {
      const res = await saveTrainSchedule({
        id: editingId || undefined,
        trainNumber: trainNumber.trim(),
        trainType,
        fromStation: fromStation.trim(),
        toStation: toStation.trim(),
        departureTime,
        arrivalTime: arrivalTime.trim() || undefined,
        days: days.trim() || 'يومياً',
        status: trainStatus,
        delayMinutes: trainStatus === 'delayed' ? Number(delayMinutes) || 15 : undefined,
        notes: trainNotes.trim() || undefined,
        isActive: true
      });
      resetForm();
      onSuccessToast(
        res.cloudSynced
          ? editingId
            ? 'تم تحديث موعد القطار ومزامنته فوراً أونلاين ✓'
            : 'تم نشر موعد القطار فوراً أونلاين لجميع المستخدمين ✓'
          : 'تم حفظ القطار محلياً (تحقق من تسجيل دخول المشرف للمزامنة السحابية)'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const onTimeCount = trains.filter(t => t.status === 'on_time' && t.isActive).length;
  const delayedCount = trains.filter(t => t.status === 'delayed' && t.isActive).length;

  return (
    <div className="space-y-5" dir="rtl">
      {/* Focused Trains Header */}
      <div className="rounded-3xl bg-gradient-to-l from-emerald-900 via-teal-900 to-slate-950 text-white p-5 border border-emerald-500/25 shadow-lg flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-black text-amber-300">
            <TrainFront className="w-3.5 h-3.5" />
            <span>إدارة مواعيد القطارات — تحديث فوري مباشر</span>
          </div>
          <h3 className="font-display text-lg sm:text-xl font-black">جدول قطارات خط المنصورة وشها</h3>
          <p className="text-xs text-emerald-100/80">
            أضف مواعيد القطارات الرسمية أو حدّث حالة التأخير والإلغاء بضغطة واحدة لتظهر فوراً في صفحة القطارات.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="px-3 py-2 rounded-2xl bg-white/10 border border-white/15 text-center min-w-[74px]">
            <div className="text-lg font-black tabular-nums">{trains.length}</div>
            <div className="text-[10px] text-emerald-100/80 font-bold">إجمالي</div>
          </div>
          <div className="px-3 py-2 rounded-2xl bg-emerald-500/20 border border-emerald-400/25 text-center min-w-[74px]">
            <div className="text-lg font-black tabular-nums text-emerald-200">{onTimeCount}</div>
            <div className="text-[10px] text-emerald-100/80 font-bold">في الموعد</div>
          </div>
          {delayedCount > 0 && (
            <div className="px-3 py-2 rounded-2xl bg-amber-500/20 border border-amber-400/25 text-center min-w-[74px]">
              <div className="text-lg font-black tabular-nums text-amber-200">{delayedCount}</div>
              <div className="text-[10px] text-amber-100/90 font-bold">متأخر</div>
            </div>
          )}
        </div>
      </div>

      {lastSyncError && (
        <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 px-4 py-3 text-xs font-bold text-amber-900 dark:text-amber-200 flex items-center gap-2">
          <CloudOff className="w-4 h-4 shrink-0 text-amber-600" />
          <span>ملاحظة مزامنة: {lastSyncError}</span>
        </div>
      )}

      {/* Add / Edit Train Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="font-black text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <Plus className="w-4 h-4 text-emerald-600" />
            <span>{editingId ? 'تعديل موعد القطار' : 'إضافة موعد قطار جديد'}</span>
          </h4>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
            >
              إلغاء التعديل
            </button>
          )}
        </div>

        {/* Quick Route Presets */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[11px] font-bold text-slate-500 ml-1">خطوط سريعة:</span>
          {ROUTE_PRESETS.map(p => (
            <button
              key={`${p.from}-${p.to}`}
              type="button"
              onClick={() => {
                setFromStation(p.from);
                setToStation(p.to);
              }}
              className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                fromStation === p.from && toStation === p.to
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
              }`}
            >
              {p.from} ← {p.to}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">رقم القطار *</label>
            <input
              type="text"
              required
              value={trainNumber}
              onChange={e => setTrainNumber(e.target.value)}
              placeholder="مثال: 948 أو 380"
              className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">نوع القطار</label>
            <CustomSelect
              value={trainType}
              onChange={v => setTrainType(v as TrainType)}
              options={TRAIN_TYPE_OPTIONS}
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">محطة القيام *</label>
            <input
              type="text"
              required
              value={fromStation}
              onChange={e => setFromStation(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] font-bold text-slate-500">محطة الوصول *</label>
              <button
                type="button"
                onClick={() => {
                  const prevFrom = fromStation;
                  setFromStation(toStation);
                  setToStation(prevFrom);
                }}
                className="text-[10px] font-bold text-emerald-600 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
              >
                <ArrowLeftRight className="w-3 h-3" />
                عكس
              </button>
            </div>
            <input
              type="text"
              required
              value={toStation}
              onChange={e => setToStation(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">وقت القيام (24 ساعة) *</label>
            <input
              type="time"
              required
              value={departureTime}
              onChange={e => setDepartureTime(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">وقت الوصول (اختياري)</label>
            <input
              type="time"
              value={arrivalTime}
              onChange={e => setArrivalTime(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">أيام التشغيل</label>
            <input
              type="text"
              value={days}
              onChange={e => setDays(e.target.value)}
              placeholder="يومياً / عدا الجمعة"
              className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">الحالة الحالية</label>
            <CustomSelect
              value={trainStatus}
              onChange={v => setTrainStatus(v as TrainStatus)}
              options={TRAIN_STATUS_OPTIONS}
            />
          </div>

          {trainStatus === 'delayed' && (
            <div>
              <label className="block text-[11px] font-bold text-amber-600 mb-1">مدة التأخير (دقيقة)</label>
              <input
                type="number"
                min={5}
                max={360}
                value={delayMinutes}
                onChange={e => setDelayMinutes(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-xs font-bold focus:outline-none"
              />
            </div>
          )}

          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block text-[11px] font-bold text-slate-500 mb-1">ملاحظات (اختياري)</label>
            <input
              type="text"
              value={trainNotes}
              onChange={e => setTrainNotes(e.target.value)}
              placeholder="مثال: يقف بمحطة سمنود وطنطا وبنها"
              className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
            <Cloud className="w-3.5 h-3.5" />
            <span>نشر لحظي أونلاين مع حفظ محلي فوري</span>
          </div>
          <button
            type="submit"
            disabled={isSaving}
            className="px-5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-black inline-flex items-center gap-2 shadow-md shadow-emerald-600/20 cursor-pointer active:scale-95 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>{isSaving ? 'جارٍ النشر...' : editingId ? 'حفظ التعديلات أونلاين' : 'نشر موعد القطار فوراً'}</span>
          </button>
        </div>
      </form>

      {/* Trains List */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h4 className="font-black text-sm text-slate-900 dark:text-white">
            القطارات المسجلة حالياً ({filteredTrains.length})
          </h4>
          {trains.length > 0 && (
            <div className="relative w-full sm:w-64">
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="بحث برقم القطار أو المحطة..."
                className="w-full pr-9 pl-3 py-2 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold focus:outline-none focus:border-emerald-500"
              />
              <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          )}
        </div>

        {filteredTrains.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 p-8 text-center space-y-1.5">
            <TrainFront className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
            <p className="text-xs font-black text-slate-600 dark:text-slate-300">
              {trains.length === 0 ? 'لا توجد قطارات مضافة بعد' : 'لا توجد نتائج مطابقة للبحث'}
            </p>
            <p className="text-[11px] text-slate-400">
              أضف أول موعد قطار من النموذج أعلاه ليظهر فوراً في صفحة مواعيد القطارات.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredTrains.map(t => (
              <div
                key={t.id}
                className={`rounded-2xl border p-3.5 flex flex-wrap items-center justify-between gap-3 transition-all ${
                  t.isActive
                    ? 'bg-slate-50/80 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700'
                    : 'bg-slate-100/60 dark:bg-slate-900/60 border-slate-200/60 dark:border-slate-800 opacity-65'
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-lg bg-emerald-600 text-white text-xs font-black">
                      قطار {t.trainNumber}
                    </span>
                    <span className="text-xs font-black text-slate-900 dark:text-white">
                      {t.fromStation} ← {t.toStation}
                    </span>
                    <span className="text-[11px] font-bold text-slate-500">({t.trainType})</span>
                    {!t.isActive && (
                      <span className="px-2 py-0.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-[10px] font-black">
                        مخفي
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 text-[11px] font-bold text-slate-500 dark:text-slate-400 flex-wrap">
                    <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-black">
                      <Clock className="w-3 h-3" />
                      قيام {t.departureTime}
                    </span>
                    {t.arrivalTime && <span>وصول {t.arrivalTime}</span>}
                    <span>• {t.days}</span>
                    {t.notes && <span className="text-slate-400">• {t.notes}</span>}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => void updateTrainStatus(t.id, 'on_time')}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black cursor-pointer inline-flex items-center gap-1 transition-colors ${
                      t.status === 'on_time'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    في الموعد
                  </button>
                  <button
                    type="button"
                    onClick={() => void updateTrainStatus(t.id, 'delayed', 15)}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black cursor-pointer inline-flex items-center gap-1 transition-colors ${
                      t.status === 'delayed'
                        ? 'bg-amber-500 text-white'
                        : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <AlertTriangle className="w-3 h-3" />
                    متأخر
                  </button>
                  <button
                    type="button"
                    onClick={() => void updateTrainStatus(t.id, 'cancelled')}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black cursor-pointer inline-flex items-center gap-1 transition-colors ${
                      t.status === 'cancelled'
                        ? 'bg-rose-600 text-white'
                        : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <XCircle className="w-3 h-3" />
                    ملغي
                  </button>
                  <button
                    type="button"
                    onClick={() => handleEdit(t)}
                    className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 hover:bg-blue-100 cursor-pointer"
                    title="تعديل"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleTrainActive(t.id)}
                    className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 cursor-pointer"
                    title={t.isActive ? 'إخفاء مؤقت' : 'إظهار'}
                  >
                    {t.isActive ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteTrainSchedule(t.id);
                      onSuccessToast('تم حذف موعد القطار');
                    }}
                    className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 hover:bg-rose-100 cursor-pointer"
                    title="حذف القطار"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
