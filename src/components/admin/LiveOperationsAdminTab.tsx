import React, { useState } from 'react';
import {
  TrainFront,
  Sparkles,
  Bell,
  Plus,
  Trash2,
  Send,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Radio,
  Layers
} from 'lucide-react';
import {
  useLiveUpdates,
  TrainType,
  TrainStatus,
  DynamicModuleType,
  DynamicModulePlacement,
  DynamicModuleAccent,
  BroadcastCategory
} from '../../context/LiveUpdatesContext';
import { CustomSelect } from '../common/CustomSelect';

interface LiveOperationsAdminTabProps {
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

const MODULE_TYPE_OPTIONS: { value: DynamicModuleType; label: string }[] = [
  { value: 'info_card', label: 'بطاقة خدمة / معلومة جديدة' },
  { value: 'urgent_alert', label: 'تنبيه فوري عاجل' },
  { value: 'schedule_list', label: 'جدول مواعيد / قائمة بنود' },
  { value: 'quick_shortcut', label: 'اختصار تنقل سريع' },
  { value: 'external_link', label: 'رابط خدمة خارجية موثق' }
];

const PLACEMENT_OPTIONS: { value: DynamicModulePlacement; label: string }[] = [
  { value: 'home_top', label: 'أعلى الرئيسية (بعد البحث)' },
  { value: 'home_middle', label: 'منتصف الرئيسية' },
  { value: 'categories', label: 'صفحة الأقسام' }
];

const ACCENT_OPTIONS: { value: DynamicModuleAccent; label: string }[] = [
  { value: 'emerald', label: 'زمردي (هوية شها ون)' },
  { value: 'amber', label: 'ذهبي مميز' },
  { value: 'rose', label: 'أحمر عاجل' },
  { value: 'sky', label: 'أزرق معلوماتي' },
  { value: 'violet', label: 'بنفسجي مجتمعي' }
];

const TARGET_PAGE_OPTIONS = [
  { value: '', label: 'بدون انتقال محدد' },
  { value: 'trains', label: 'صفحة مواعيد القطارات' },
  { value: 'emergency', label: 'صفحة الطوارئ والمستشفيات' },
  { value: 'blood', label: 'صفحة بنك الدم' },
  { value: 'news', label: 'صفحة أخبار شها' },
  { value: 'categories', label: 'صفحة جميع الأقسام' },
  { value: 'charity', label: 'المبادرات الخيرية' },
  { value: 'ads', label: 'العروض والإعلانات' }
];

const BROADCAST_CAT_OPTIONS: { value: BroadcastCategory; label: string }[] = [
  { value: 'general', label: 'إشعار عام' },
  { value: 'urgent', label: 'تنبيه عاجل جداً' },
  { value: 'trains', label: 'تحديث مواعيد القطارات' },
  { value: 'news', label: 'خبر جديد بشها' },
  { value: 'offers', label: 'عرض أو خصم جديد' }
];

export const LiveOperationsAdminTab: React.FC<LiveOperationsAdminTabProps> = ({ onSuccessToast }) => {
  const {
    trains,
    dynamicModules,
    broadcasts,
    saveTrainSchedule,
    deleteTrainSchedule,
    updateTrainStatus,
    saveDynamicModule,
    deleteDynamicModule,
    sendLiveBroadcast,
    deleteBroadcast
  } = useLiveUpdates();

  const [subTab, setSubTab] = useState<'trains' | 'modules' | 'broadcast'>('trains');

  // Train form state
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

  // Dynamic module form state
  const [modTitle, setModTitle] = useState('');
  const [modSubtitle, setModSubtitle] = useState('');
  const [modBody, setModBody] = useState('');
  const [modType, setModType] = useState<DynamicModuleType>('info_card');
  const [modPlacement, setModPlacement] = useState<DynamicModulePlacement>('home_top');
  const [modAccent, setModAccent] = useState<DynamicModuleAccent>('emerald');
  const [modBadge, setModBadge] = useState('جديد');
  const [modActionPage, setModActionPage] = useState('');
  const [modActionUrl, setModActionUrl] = useState('');
  const [modScheduleLines, setModScheduleLines] = useState('');

  // Instant broadcast form state
  const [bcTitle, setBcTitle] = useState('');
  const [bcBody, setBcBody] = useState('');
  const [bcCategory, setBcCategory] = useState<BroadcastCategory>('general');
  const [bcTargetPage, setBcTargetPage] = useState('');

  const handleAddTrain = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trainNumber.trim() || !fromStation.trim() || !toStation.trim() || !departureTime) return;
    await saveTrainSchedule({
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
    setTrainNumber('');
    setArrivalTime('');
    setTrainNotes('');
    onSuccessToast('تم نشر موعد القطار فوراً أونلاين بنجاح!');
  };

  const handleAddModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modTitle.trim()) return;
    const parsedItems = modScheduleLines
      .split('\n')
      .map(line => line.trim())
      .filter(Boolean)
      .map(line => {
        const [label, ...rest] = line.split(':');
        return { label: label.trim(), value: rest.join(':').trim() || 'متاح' };
      });

    await saveDynamicModule({
      title: modTitle.trim(),
      subtitle: modSubtitle.trim(),
      body: modBody.trim() || undefined,
      moduleType: modType,
      placement: modPlacement,
      accent: modAccent,
      badgeText: modBadge.trim() || undefined,
      actionPage: modActionPage || undefined,
      actionUrl: modActionUrl.trim() || undefined,
      items: parsedItems.length > 0 ? parsedItems : undefined,
      order: dynamicModules.length + 1,
      isActive: true
    });

    setModTitle('');
    setModSubtitle('');
    setModBody('');
    setModActionUrl('');
    setModScheduleLines('');
    onSuccessToast('تم نشر الإضافة الجديدة فوراً أونلاين لجميع المستخدمين!');
  };

  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bcTitle.trim() || !bcBody.trim()) return;
    await sendLiveBroadcast({
      title: bcTitle.trim(),
      body: bcBody.trim(),
      category: bcCategory,
      targetPage: bcTargetPage || undefined,
      senderName: 'إدارة شها ون'
    });
    setBcTitle('');
    setBcBody('');
    onSuccessToast('تم بث الإشعار الفوري بنجاح لجميع المستخدمين المتصلين!');
  };

  return (
    <div className="space-y-5" dir="rtl">
      {/* Header */}
      <div className="rounded-3xl bg-gradient-to-l from-emerald-900 via-teal-900 to-slate-950 text-white p-5 border border-emerald-500/25 shadow-lg flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-black text-amber-300">
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            <span>تحديث فوري أونلاين — Real-Time Control Center</span>
          </div>
          <h3 className="font-display text-lg font-black">
            مواعيد القطارات + الإضافات الفورية + بث الإشعارات
          </h3>
          <p className="text-xs text-emerald-100/80">
            أي موعد قطار أو بطاقة خدمة جديدة أو إشعار تنشره هنا يظهر للمستخدمين فوراً دون الحاجة لتعديل الكود.
          </p>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="grid grid-cols-3 gap-2 p-1.5 rounded-2xl bg-slate-100 dark:bg-slate-800">
        <button
          type="button"
          onClick={() => setSubTab('trains')}
          className={`py-2.5 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            subTab === 'trains'
              ? 'bg-emerald-700 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <TrainFront className="w-4 h-4" />
          <span>القطارات ({trains.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('modules')}
          className={`py-2.5 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            subTab === 'modules'
              ? 'bg-emerald-700 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>إضافات فورية ({dynamicModules.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('broadcast')}
          className={`py-2.5 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            subTab === 'broadcast'
              ? 'bg-emerald-700 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Bell className="w-4 h-4" />
          <span>بث إشعار ({broadcasts.length})</span>
        </button>
      </div>

      {/* TAB 1: TRAINS */}
      {subTab === 'trains' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddTrain}
            className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3.5"
          >
            <h4 className="font-display text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-emerald-600" />
              <span>إضافة موعد قطار جديد أونلاين</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={trainNumber}
                onChange={e => setTrainNumber(e.target.value)}
                placeholder="رقم القطار (مثال: 948)"
                className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
              />
              <CustomSelect
                size="sm"
                searchable={false}
                value={trainType}
                onChange={val => setTrainType(val as TrainType)}
                options={TRAIN_TYPE_OPTIONS}
              />
              <CustomSelect
                size="sm"
                searchable={false}
                value={trainStatus}
                onChange={val => setTrainStatus(val as TrainStatus)}
                options={TRAIN_STATUS_OPTIONS}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input
                type="text"
                required
                value={fromStation}
                onChange={e => setFromStation(e.target.value)}
                placeholder="محطة القيام"
                className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
              />
              <input
                type="text"
                required
                value={toStation}
                onChange={e => setToStation(e.target.value)}
                placeholder="محطة الوصول"
                className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
              />
              <input
                type="time"
                required
                value={departureTime}
                onChange={e => setDepartureTime(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                title="وقت القيام"
              />
              <input
                type="time"
                value={arrivalTime}
                onChange={e => setArrivalTime(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                title="وقت الوصول (اختياري)"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={days}
                onChange={e => setDays(e.target.value)}
                placeholder="أيام التشغيل (مثال: يومياً)"
                className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
              />
              {trainStatus === 'delayed' && (
                <input
                  type="number"
                  min={1}
                  value={delayMinutes}
                  onChange={e => setDelayMinutes(e.target.value)}
                  placeholder="مدة التأخير بالدقائق"
                  className="px-3.5 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 text-xs font-bold"
                />
              )}
              <input
                type="text"
                value={trainNotes}
                onChange={e => setTrainNotes(e.target.value)}
                placeholder="ملاحظات اختيارية (مثل: يقف بمحطة شها / رصيف 2)"
                className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold sm:col-span-2"
              />
            </div>

            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>حفظ ونشر القطار فوراً</span>
            </button>
          </form>

          <div className="space-y-2.5">
            {trains.map(tr => (
              <div
                key={tr.id}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <div className="text-xs font-black text-slate-900 dark:text-white">
                    قطار {tr.trainNumber} ({tr.trainType}) · {tr.fromStation} ← {tr.toStation}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    قيام {tr.departureTime} {tr.arrivalTime ? `· وصول ${tr.arrivalTime}` : ''} · {tr.days}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => updateTrainStatus(tr.id, 'on_time').then(() => onSuccessToast('تم التحديث: في الموعد'))}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-black cursor-pointer inline-flex items-center gap-1 ${
                      tr.status === 'on_time' ? 'bg-emerald-700 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600'
                    }`}
                  >
                    <CheckCircle2 className="w-3 h-3" /> في الموعد
                  </button>
                  <button
                    type="button"
                    onClick={() => updateTrainStatus(tr.id, 'delayed', 15).then(() => onSuccessToast('تم التحديث: متأخر 15 دقيقة'))}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-black cursor-pointer inline-flex items-center gap-1 ${
                      tr.status === 'delayed' ? 'bg-amber-500 text-slate-950' : 'bg-slate-100 dark:bg-slate-800 text-slate-600'
                    }`}
                  >
                    <AlertTriangle className="w-3 h-3" /> متأخر
                  </button>
                  <button
                    type="button"
                    onClick={() => updateTrainStatus(tr.id, 'cancelled').then(() => onSuccessToast('تم التحديث: ملغي اليوم'))}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-black cursor-pointer inline-flex items-center gap-1 ${
                      tr.status === 'cancelled' ? 'bg-rose-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600'
                    }`}
                  >
                    <XCircle className="w-3 h-3" /> ملغي
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      sendLiveBroadcast({
                        title: `تحديث قطار ${tr.trainNumber} (${tr.fromStation} ← ${tr.toStation})`,
                        body:
                          tr.status === 'delayed'
                            ? `تنبيه: القطار متأخر حوالي ${tr.delayMinutes || 15} دقيقة عن موعده (${tr.departureTime}).`
                            : tr.status === 'cancelled'
                              ? `تنبيه عاجل: تم إلغاء رحلة قطار ${tr.trainNumber} اليوم.`
                              : `قطار ${tr.trainNumber} ينطلق في موعده (${tr.departureTime}).`,
                        category: 'trains',
                        targetPage: 'trains',
                        senderName: 'إدارة شها ون'
                      }).then(() => onSuccessToast('تم بث تنبيه فوري بهذا القطار للجميع!'))
                    }
                    className="px-2.5 py-1 rounded-lg bg-sky-100 dark:bg-sky-950 text-sky-700 dark:text-sky-300 text-[10px] font-black cursor-pointer inline-flex items-center gap-1"
                  >
                    <Bell className="w-3 h-3" /> بث تنبيه
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteTrainSchedule(tr.id).then(() => onSuccessToast('تم حذف القطار'))}
                    className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-600 cursor-pointer"
                    title="حذف"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: LIVE DYNAMIC MODULES */}
      {subTab === 'modules' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddModule}
            className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3.5"
          >
            <h4 className="font-display text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span>إنشاء إضافة أو بطاقة خدمة فورية أونلاين</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={modTitle}
                onChange={e => setModTitle(e.target.value)}
                placeholder="العنوان (مثال: جدول القافلة الطبية / مواعيد أتوبيس شها)"
                className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
              />
              <input
                type="text"
                value={modSubtitle}
                onChange={e => setModSubtitle(e.target.value)}
                placeholder="وصف مختصر يظهر أسفل العنوان"
                className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <CustomSelect
                label="نوع الإضافة"
                size="sm"
                searchable={false}
                value={modType}
                onChange={val => setModType(val as DynamicModuleType)}
                options={MODULE_TYPE_OPTIONS}
              />
              <CustomSelect
                label="مكان الظهور"
                size="sm"
                searchable={false}
                value={modPlacement}
                onChange={val => setModPlacement(val as DynamicModulePlacement)}
                options={PLACEMENT_OPTIONS}
              />
              <CustomSelect
                label="لون البطاقة"
                size="sm"
                searchable={false}
                value={modAccent}
                onChange={val => setModAccent(val as DynamicModuleAccent)}
                options={ACCENT_OPTIONS}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={modBadge}
                onChange={e => setModBadge(e.target.value)}
                placeholder="شارة صغيرة (مثال: جديد / مباشر)"
                className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
              />
              <CustomSelect
                size="sm"
                searchable={false}
                value={modActionPage}
                onChange={setModActionPage}
                options={TARGET_PAGE_OPTIONS}
                placeholder="فتح صفحة داخل المنصة"
              />
              <input
                type="url"
                value={modActionUrl}
                onChange={e => setModActionUrl(e.target.value)}
                placeholder="أو رابط خارجي https://..."
                className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
              />
            </div>

            <textarea
              rows={2}
              value={modBody}
              onChange={e => setModBody(e.target.value)}
              placeholder="محتوى أو تفاصيل إضافية (اختياري)..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium"
            />

            {modType === 'schedule_list' && (
              <textarea
                rows={3}
                value={modScheduleLines}
                onChange={e => setModScheduleLines(e.target.value)}
                placeholder={'اكتب كل بند في سطر بصيغة "الاسم: الموعد أو القيمة"\nمثال:\nأتوبيس المنصورة الأول: 6:30 ص\nأتوبيس المنصورة الثاني: 7:15 ص'}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono"
              />
            )}

            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>نشر الإضافة أونلاين فوراً</span>
            </button>
          </form>

          <div className="space-y-2.5">
            {dynamicModules.map(mod => (
              <div
                key={mod.id}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-xs font-black text-slate-900 dark:text-white truncate">{mod.title}</div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {mod.placement} · {mod.moduleType} {mod.subtitle ? `· ${mod.subtitle}` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => deleteDynamicModule(mod.id).then(() => onSuccessToast('تم حذف الإضافة الفورية'))}
                  className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 cursor-pointer shrink-0"
                  title="حذف"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: INSTANT LIVE BROADCAST NOTIFICATIONS */}
      {subTab === 'broadcast' && (
        <div className="space-y-4">
          <form
            onSubmit={handleSendBroadcast}
            className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3.5"
          >
            <h4 className="font-display text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Bell className="w-4 h-4 text-rose-600" />
              <span>إرسال إشعار فوري للجميع الآن</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <CustomSelect
                label="تصنيف الإشعار"
                size="sm"
                searchable={false}
                value={bcCategory}
                onChange={val => setBcCategory(val as BroadcastCategory)}
                options={BROADCAST_CAT_OPTIONS}
              />
              <CustomSelect
                label="الصفحة عند الضغط (اختياري)"
                size="sm"
                searchable={false}
                value={bcTargetPage}
                onChange={setBcTargetPage}
                options={TARGET_PAGE_OPTIONS}
              />
            </div>

            <input
              type="text"
              required
              value={bcTitle}
              onChange={e => setBcTitle(e.target.value)}
              placeholder="عنوان الإشعار الفوري (مثال: تعديل موعد قطار 948 / تنبيه هام لأهالي شها)"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
            />

            <textarea
              rows={3}
              required
              value={bcBody}
              onChange={e => setBcBody(e.target.value)}
              placeholder="نص الإشعار الذي سيصل للمستخدمين فوراً على الشاشة وإشعارات الجهاز..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium"
            />

            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
            >
              <Send className="w-4 h-4" />
              <span>بث الإشعار الفوري الآن</span>
            </button>
          </form>

          <div className="space-y-2">
            {broadcasts.map(bc => (
              <div
                key={bc.id}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-xs font-black text-slate-900 dark:text-white">{bc.title}</div>
                  <p className="text-[11px] text-slate-500 mt-0.5">{bc.body}</p>
                  <span className="text-[10px] text-slate-400 mt-1 inline-block">
                    {new Date(bc.createdAt).toLocaleString('ar-EG')}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => deleteBroadcast(bc.id).then(() => onSuccessToast('تم حذف الإشعار'))}
                  className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-600 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
