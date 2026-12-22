import React, { useState } from 'react';
import {
  Sparkles,
  Plus,
  Trash2,
  Edit3,
  Eye,
  EyeOff,
  Layers,
  AlertTriangle,
  Link2,
  CalendarClock,
  Compass,
  FileText,
  CloudOff
} from 'lucide-react';
import {
  useLiveUpdates,
  DynamicModuleType,
  DynamicModulePlacement,
  DynamicModuleAccent,
  DynamicLiveModule
} from '../../context/LiveUpdatesContext';
import { CustomSelect } from '../common/CustomSelect';

interface DynamicModulesAdminTabProps {
  onSuccessToast: (msg: string) => void;
}

const MODULE_TEMPLATES: {
  type: DynamicModuleType;
  label: string;
  desc: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { type: 'info_card', label: 'بطاقة خدمة / معلومة', desc: 'بطاقة مميزة لعرض خدمة أو مبادرة جديدة', icon: FileText },
  { type: 'urgent_alert', label: 'تنبيه فوري عاجل', desc: 'شريط تنبيه بارز للأخبار والقرارات العاجلة', icon: AlertTriangle },
  { type: 'schedule_list', label: 'جدول مواعيد / قائمة', desc: 'قائمة بنود ومواعيد منظمة (صحة، مرافق، مواصلات)', icon: CalendarClock },
  { type: 'quick_shortcut', label: 'اختصار تنقل سريع', desc: 'زر مباشر ينقل المستخدم لأي صفحة بالمنصة', icon: Compass },
  { type: 'external_link', label: 'رابط خدمة خارجية', desc: 'رابط موثق لبوابة حكومية أو استمارة رسمية', icon: Link2 }
];

const PLACEMENT_OPTIONS: { value: DynamicModulePlacement; label: string }[] = [
  { value: 'home_top', label: 'أعلى الصفحة الرئيسية (بعد البحث)' },
  { value: 'home_middle', label: 'منتصف الصفحة الرئيسية' },
  { value: 'categories', label: 'صفحة جميع الأقسام' }
];

const ACCENT_OPTIONS: { value: DynamicModuleAccent; label: string }[] = [
  { value: 'emerald', label: 'زمردي (هوية شها ون)' },
  { value: 'amber', label: 'ذهبي مميز' },
  { value: 'rose', label: 'أحمر عاجل' },
  { value: 'sky', label: 'أزرق معلوماتي' },
  { value: 'violet', label: 'بنفسجي مجتمعي' }
];

const TARGET_PAGE_OPTIONS = [
  { value: '', label: 'بدون انتقال داخلي' },
  { value: 'trains', label: 'صفحة مواعيد القطارات' },
  { value: 'emergency', label: 'صفحة الطوارئ والمستشفيات' },
  { value: 'blood', label: 'صفحة بنك الدم' },
  { value: 'news', label: 'صفحة أخبار شها' },
  { value: 'categories', label: 'صفحة جميع الأقسام' },
  { value: 'charity', label: 'المبادرات الخيرية' },
  { value: 'ads', label: 'العروض والإعلانات' },
  { value: 'marketplace', label: 'سوق شها' },
  { value: 'jobs', label: 'الوظائف' }
];

const PLACEMENT_LABELS: Record<DynamicModulePlacement, string> = {
  home_top: 'أعلى الرئيسية',
  home_middle: 'منتصف الرئيسية',
  categories: 'صفحة الأقسام'
};

export const DynamicModulesAdminTab: React.FC<DynamicModulesAdminTabProps> = ({ onSuccessToast }) => {
  const {
    dynamicModules,
    lastSyncError,
    saveDynamicModule,
    deleteDynamicModule,
    toggleDynamicModuleActive
  } = useLiveUpdates();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [modType, setModType] = useState<DynamicModuleType>('info_card');
  const [modTitle, setModTitle] = useState('');
  const [modSubtitle, setModSubtitle] = useState('');
  const [modBody, setModBody] = useState('');
  const [modPlacement, setModPlacement] = useState<DynamicModulePlacement>('home_top');
  const [modAccent, setModAccent] = useState<DynamicModuleAccent>('emerald');
  const [modBadge, setModBadge] = useState('جديد');
  const [modActionPage, setModActionPage] = useState('');
  const [modActionUrl, setModActionUrl] = useState('');
  const [modScheduleLines, setModScheduleLines] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const resetForm = () => {
    setEditingId(null);
    setModType('info_card');
    setModTitle('');
    setModSubtitle('');
    setModBody('');
    setModPlacement('home_top');
    setModAccent('emerald');
    setModBadge('جديد');
    setModActionPage('');
    setModActionUrl('');
    setModScheduleLines('');
  };

  const handleEdit = (m: DynamicLiveModule) => {
    setEditingId(m.id);
    setModType(m.moduleType);
    setModTitle(m.title);
    setModSubtitle(m.subtitle || '');
    setModBody(m.body || '');
    setModPlacement(m.placement);
    setModAccent(m.accent);
    setModBadge(m.badgeText || '');
    setModActionPage(m.actionPage || '');
    setModActionUrl(m.actionUrl || '');
    setModScheduleLines(m.items ? m.items.map(i => `${i.label}: ${i.value}`).join('\n') : '');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modTitle.trim()) return;
    setIsSaving(true);
    try {
      const parsedItems = modScheduleLines
        .split('\n')
        .map(line => line.trim())
        .filter(Boolean)
        .map(line => {
          const [label, ...rest] = line.split(':');
          return { label: label.trim(), value: rest.join(':').trim() || 'متاح' };
        });

      const res = await saveDynamicModule({
        id: editingId || undefined,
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
        order: editingId
          ? dynamicModules.find(m => m.id === editingId)?.order || 1
          : dynamicModules.length + 1,
        isActive: true
      });
      resetForm();
      onSuccessToast(
        res.cloudSynced
          ? editingId
            ? 'تم تحديث الإضافة الفورية أونلاين ✓'
            : 'تم نشر الإضافة الجديدة فوراً أونلاين لجميع المستخدمين ✓'
          : 'تم حفظ الإضافة محلياً (تحقق من تسجيل دخول المشرف للمزامنة السحابية)'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-5" dir="rtl">
      {/* Focused CMS Header */}
      <div className="rounded-3xl bg-gradient-to-l from-indigo-900 via-violet-900 to-slate-950 text-white p-5 border border-violet-500/25 shadow-lg flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-black text-amber-300">
            <Sparkles className="w-3.5 h-3.5" />
            <span>نظام الإضافات والأقسام الفورية أونلاين — Live CMS</span>
          </div>
          <h3 className="font-display text-lg sm:text-xl font-black">
            أضف أي بطاقة أو قسم أو جدول جديد فوراً دون تعديل الكود
          </h3>
          <p className="text-xs text-violet-100/80">
            صمّم بطاقات خدمية أو جداول مواعيد أو تنبيهات عاجلة ووجّهها للرئيسية أو صفحة الأقسام لتظهر لحظياً.
          </p>
        </div>
        <div className="px-4 py-2 rounded-2xl bg-white/10 border border-white/15 text-center">
          <div className="text-xl font-black tabular-nums">{dynamicModules.length}</div>
          <div className="text-[10px] text-violet-100/80 font-bold">إضافة منشورة</div>
        </div>
      </div>

      {lastSyncError && (
        <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 px-4 py-3 text-xs font-bold text-amber-900 dark:text-amber-200 flex items-center gap-2">
          <CloudOff className="w-4 h-4 shrink-0 text-amber-600" />
          <span>ملاحظة مزامنة: {lastSyncError}</span>
        </div>
      )}

      {/* Visual Template Selector + Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-xs"
      >
        <div className="flex items-center justify-between gap-2">
          <h4 className="font-black text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <Layers className="w-4 h-4 text-violet-600" />
            <span>{editingId ? 'تعديل الإضافة الفورية' : '1) اختر نوع الإضافة'}</span>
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

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {MODULE_TEMPLATES.map(tpl => {
            const Icon = tpl.icon;
            const active = modType === tpl.type;
            return (
              <button
                key={tpl.type}
                type="button"
                onClick={() => setModType(tpl.type)}
                className={`p-3 rounded-2xl border text-right transition-all cursor-pointer ${
                  active
                    ? 'bg-violet-50 dark:bg-violet-950/50 border-violet-500 ring-2 ring-violet-500/20'
                    : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 hover:border-violet-400'
                }`}
              >
                <Icon className={`w-4 h-4 mb-1.5 ${active ? 'text-violet-600 dark:text-violet-400' : 'text-slate-500'}`} />
                <div className="text-xs font-black text-slate-900 dark:text-white">{tpl.label}</div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">{tpl.desc}</div>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
          <div className="sm:col-span-2 lg:col-span-1">
            <label className="block text-[11px] font-bold text-slate-500 mb-1">العنوان الرئيسي *</label>
            <input
              type="text"
              required
              value={modTitle}
              onChange={e => setModTitle(e.target.value)}
              placeholder="مثال: مواعيد تطعيمات الوحدة الصحية"
              className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold focus:outline-none focus:border-violet-500"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">وصف مختصر</label>
            <input
              type="text"
              value={modSubtitle}
              onChange={e => setModSubtitle(e.target.value)}
              placeholder="وصف سريع يظهر أسفل العنوان"
              className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold focus:outline-none focus:border-violet-500"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">الشارة (اختياري)</label>
            <input
              type="text"
              value={modBadge}
              onChange={e => setModBadge(e.target.value)}
              placeholder="جديد / عاجل / محدث"
              className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold focus:outline-none focus:border-violet-500"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">مكان الظهور</label>
            <CustomSelect
              value={modPlacement}
              onChange={v => setModPlacement(v as DynamicModulePlacement)}
              options={PLACEMENT_OPTIONS}
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">لون التصميم</label>
            <CustomSelect
              value={modAccent}
              onChange={v => setModAccent(v as DynamicModuleAccent)}
              options={ACCENT_OPTIONS}
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">فتح صفحة داخلية (اختياري)</label>
            <CustomSelect value={modActionPage} onChange={setModActionPage} options={TARGET_PAGE_OPTIONS} />
          </div>

          {modType === 'external_link' && (
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block text-[11px] font-bold text-slate-500 mb-1">الرابط الخارجي (https://...)</label>
              <input
                type="url"
                value={modActionUrl}
                onChange={e => setModActionUrl(e.target.value)}
                placeholder="https://example.com"
                className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold focus:outline-none focus:border-violet-500"
              />
            </div>
          )}

          {modType === 'schedule_list' ? (
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block text-[11px] font-bold text-slate-500 mb-1">
                بنود الجدول (سطر لكل بند بصيغة: الاسم: القيمة أو الموعد)
              </label>
              <textarea
                rows={3}
                value={modScheduleLines}
                onChange={e => setModScheduleLines(e.target.value)}
                placeholder={'مثال:\nالسبت - الثلاثاء: 9 صباحاً حتى 2 ظهراً\nالأربعاء: متابعة أطفال'}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold focus:outline-none focus:border-violet-500"
              />
            </div>
          ) : (
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block text-[11px] font-bold text-slate-500 mb-1">تفاصيل إضافية (اختياري)</label>
              <textarea
                rows={2}
                value={modBody}
                onChange={e => setModBody(e.target.value)}
                placeholder="اكتب التفاصيل التي تظهر داخل البطاقة..."
                className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold focus:outline-none focus:border-violet-500"
              />
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={isSaving}
          className="px-5 py-2.5 rounded-2xl bg-violet-600 hover:bg-violet-700 disabled:opacity-60 text-white text-xs font-black inline-flex items-center gap-2 shadow-md shadow-violet-600/20 cursor-pointer active:scale-95 transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>{isSaving ? 'جارٍ النشر...' : editingId ? 'حفظ التعديلات أونلاين' : 'نشر الإضافة فوراً أونلاين'}</span>
        </button>
      </form>

      {/* Published Dynamic Modules */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3 shadow-xs">
        <h4 className="font-black text-sm text-slate-900 dark:text-white">
          الإضافات المنشورة حالياً ({dynamicModules.length})
        </h4>
        {dynamicModules.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 p-8 text-center space-y-1.5">
            <Sparkles className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
            <p className="text-xs font-black text-slate-600 dark:text-slate-300">لا توجد إضافات ديناميكية منشورة بعد</p>
            <p className="text-[11px] text-slate-400">
              اختر قالباً من الأعلى وأضف أي خدمة أو تنبيه جديد ليظهر فوراً لجميع المستخدمين.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {dynamicModules.map(m => (
              <div
                key={m.id}
                className={`rounded-2xl border p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                  m.isActive
                    ? 'bg-slate-50/80 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700'
                    : 'bg-slate-100/60 dark:bg-slate-900/60 border-slate-200/60 dark:border-slate-800 opacity-65'
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-black text-slate-900 dark:text-white">{m.title}</span>
                    {m.badgeText && (
                      <span className="px-2 py-0.5 rounded-lg bg-violet-100 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 text-[10px] font-black">
                        {m.badgeText}
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10px] font-bold">
                      {PLACEMENT_LABELS[m.placement]}
                    </span>
                    {!m.isActive && (
                      <span className="px-2 py-0.5 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-[10px] font-black">
                        مخفي
                      </span>
                    )}
                  </div>
                  {m.subtitle && <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{m.subtitle}</p>}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleEdit(m)}
                    className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 hover:bg-blue-100 cursor-pointer"
                    title="تعديل"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleDynamicModuleActive(m.id)}
                    className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 cursor-pointer"
                    title={m.isActive ? 'إخفاء مؤقت' : 'إظهار'}
                  >
                    {m.isActive ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteDynamicModule(m.id);
                      onSuccessToast('تم حذف الإضافة');
                    }}
                    className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 hover:bg-rose-100 cursor-pointer"
                    title="حذف"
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
