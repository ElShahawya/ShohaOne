import React, { useMemo, useState } from 'react';
import {
  Sparkles,
  Plus,
  RotateCcw,
  Trash2,
  Smartphone,
  ShieldCheck,
  CheckCircle2,
  X,
  Volume2,
  VolumeX,
  Type,
  Pencil
} from 'lucide-react';
import { useSadaqah } from '../../context/SadaqahContext';
import { AuthenticDhikr } from '../../data/sadaqahContent';
import { requestConfirm } from '../../lib/notify';

interface TasbeehWidgetProps {
  memorialName?: string;
  onLogForMemorial?: (dhikr: AuthenticDhikr, count: number) => Promise<void>;
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const TARGET_PRESETS = [
  { value: 33, label: '33' },
  { value: 99, label: '99' },
  { value: 100, label: '100' },
  { value: 0, label: 'مفتوح' }
];

export const TasbeehWidget: React.FC<TasbeehWidgetProps> = ({
  memorialName,
  onLogForMemorial,
  onShowToast
}) => {
  const { activeAdhkar, addLocalDhikr, updateLocalDhikr, deleteLocalDhikr } = useSadaqah();

  const [sourceFilter, setSourceFilter] = useState<'all' | 'authentic' | 'admin' | 'local'>('all');
  const [selectedId, setSelectedId] = useState<string>(() => activeAdhkar[0]?.id || 'dhikr_1');
  const [countsById, setCountsById] = useState<Record<string, number>>({});
  const [customTargetOverride, setCustomTargetOverride] = useState<number | null>(null);
  const [hapticEnabled, setHapticEnabled] = useState(true);
  const [largeFont, setLargeFont] = useState(false);

  // Add / edit local-only dhikr form
  const [showLocalForm, setShowLocalForm] = useState(false);
  const [editingLocalId, setEditingLocalId] = useState<string | null>(null);
  const [localText, setLocalText] = useState('');
  const [localShortLabel, setLocalShortLabel] = useState('');
  const [localVirtue, setLocalVirtue] = useState('');
  const [localTarget, setLocalTarget] = useState('33');

  const filteredAdhkar = useMemo(() => {
    if (sourceFilter === 'all') return activeAdhkar;
    if (sourceFilter === 'local') return activeAdhkar.filter(d => d.isLocalOnly);
    if (sourceFilter === 'admin') return activeAdhkar.filter(d => d.isAdminAdded && !d.isLocalOnly);
    return activeAdhkar.filter(d => !d.isAdminAdded && !d.isLocalOnly);
  }, [activeAdhkar, sourceFilter]);

  const activeDhikr: AuthenticDhikr = useMemo(() => {
    const found = activeAdhkar.find(d => d.id === selectedId);
    return found || filteredAdhkar[0] || activeAdhkar[0];
  }, [activeAdhkar, filteredAdhkar, selectedId]);

  const currentCount = activeDhikr ? countsById[activeDhikr.id] || 0 : 0;
  const effectiveTarget =
    customTargetOverride !== null ? customTargetOverride : activeDhikr?.suggestedTarget ?? 33;
  const progressRatio =
    effectiveTarget > 0 ? Math.min(1, currentCount / effectiveTarget) : 0;
  const isTargetReached = effectiveTarget > 0 && currentCount >= effectiveTarget;

  const handleSelectDhikr = (dhikr: AuthenticDhikr) => {
    setSelectedId(dhikr.id);
    setCustomTargetOverride(null);
  };

  const handleTap = () => {
    if (!activeDhikr) return;
    const nextVal = currentCount + 1;
    setCountsById(prev => ({ ...prev, [activeDhikr.id]: nextVal }));
    if (hapticEnabled && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(effectiveTarget > 0 && nextVal === effectiveTarget ? [25, 40, 35] : 14);
      } catch {}
    }
  };

  const handleReset = () => {
    if (!activeDhikr) return;
    setCountsById(prev => ({ ...prev, [activeDhikr.id]: 0 }));
  };

  const handleSaveToMemorial = async () => {
    if (!activeDhikr || currentCount <= 0 || !onLogForMemorial) return;
    await onLogForMemorial(activeDhikr, currentCount);
    setCountsById(prev => ({ ...prev, [activeDhikr.id]: 0 }));
  };

  const openAddLocal = () => {
    setEditingLocalId(null);
    setLocalText('');
    setLocalShortLabel('');
    setLocalVirtue('');
    setLocalTarget('33');
    setShowLocalForm(true);
  };

  const openEditLocal = (dhikr: AuthenticDhikr) => {
    setEditingLocalId(dhikr.id);
    setLocalText(dhikr.text);
    setLocalShortLabel(dhikr.shortLabel || '');
    setLocalVirtue(dhikr.virtue || '');
    setLocalTarget(String(dhikr.suggestedTarget || 33));
    setShowLocalForm(true);
  };

  const handleSubmitLocal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!localText.trim()) return;
    const parsedTarget = Math.max(1, Math.min(10000, parseInt(localTarget, 10) || 33));

    if (editingLocalId) {
      updateLocalDhikr(editingLocalId, {
        text: localText.trim(),
        shortLabel: localShortLabel.trim() || localText.trim().slice(0, 28),
        virtue: localVirtue.trim() || 'تسبيح خاص محفوظ محلياً على جهازك فقط',
        suggestedTarget: parsedTarget
      });
      onShowToast?.('تم تحديث التسبيح المحلي على جهازك', 'success');
    } else {
      const created = addLocalDhikr({
        text: localText.trim(),
        shortLabel: localShortLabel.trim() || undefined,
        virtue: localVirtue.trim() || undefined,
        suggestedTarget: parsedTarget
      });
      setSelectedId(created.id);
      setCustomTargetOverride(null);
      setSourceFilter('all');
      onShowToast?.('تمت إضافة التسبيح محلياً على جهازك فقط', 'success');
    }

    setShowLocalForm(false);
    setEditingLocalId(null);
  };

  const localCount = activeAdhkar.filter(d => d.isLocalOnly).length;
  const adminCount = activeAdhkar.filter(d => d.isAdminAdded && !d.isLocalOnly).length;

  // SVG Ring geometry
  const radius = 78;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progressRatio);

  if (!activeDhikr) return null;

  return (
    <div className="space-y-4" dir="rtl">
      {/* Header & Source Filter Row */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 space-y-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <h3 className="font-display text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span>السبحة الإلكترونية الهادئة</span>
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
              اختر الذكر ليظهر نصه كاملًا أمامك — عبادة هادئة دون منافسة أو ترتيب
            </p>
          </div>

          <button
            type="button"
            onClick={openAddLocal}
            className="px-3.5 py-2 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 border border-emerald-200/80 dark:border-emerald-800/60 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>إضافة تسبيح محلي خاص بك</span>
          </button>
        </div>

        {/* Filter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {[
            { id: 'all' as const, label: `الكل (${activeAdhkar.length})` },
            { id: 'authentic' as const, label: 'أذكار مأثورة' },
            ...(adminCount > 0 ? [{ id: 'admin' as const, label: `من الإدارة (${adminCount})` }] : []),
            { id: 'local' as const, label: `تسبيحي المحلي (${localCount})` }
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSourceFilter(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-black whitespace-nowrap cursor-pointer transition-all ${
                sourceFilter === tab.id
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Dhikr Selector Cards Grid */}
        {filteredAdhkar.length === 0 ? (
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-dashed border-slate-200 dark:border-slate-700 p-5 text-center space-y-2">
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
              {sourceFilter === 'local'
                ? 'لم تضف أي تسبيح محلي خاص بك بعد. أضف تسبيحك الخاص وسيُحفظ على جهازك فقط.'
                : 'لا توجد أذكار في هذا التصنيف حالياً.'}
            </p>
            {sourceFilter === 'local' && (
              <button
                type="button"
                onClick={openAddLocal}
                className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>أضف أول تسبيح محلي</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {filteredAdhkar.map(dhikr => {
              const selected = activeDhikr.id === dhikr.id;
              const chipCount = countsById[dhikr.id] || 0;
              return (
                <button
                  key={dhikr.id}
                  type="button"
                  onClick={() => handleSelectDhikr(dhikr)}
                  className={`text-right rounded-2xl p-3 border transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                    selected
                      ? 'bg-emerald-50/90 dark:bg-emerald-950/50 border-emerald-500 ring-2 ring-emerald-500/20 shadow-xs'
                      : 'bg-slate-50/80 dark:bg-slate-800/50 border-slate-200/70 dark:border-slate-700/70 hover:border-emerald-400/70'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-black text-slate-900 dark:text-white leading-snug line-clamp-2">
                      {dhikr.shortLabel || dhikr.text}
                    </span>
                    {chipCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200 text-[10px] font-black tabular-nums shrink-0">
                        {chipCount}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span
                      className={`inline-flex items-center gap-1 font-bold px-2 py-0.5 rounded-full ${
                        dhikr.isLocalOnly
                          ? 'bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300'
                          : dhikr.isAdminAdded
                          ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                          : 'bg-emerald-100/80 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300'
                      }`}
                    >
                      {dhikr.isLocalOnly ? (
                        <>
                          <Smartphone className="w-2.5 h-2.5" />
                          <span>محلي على جهازك</span>
                        </>
                      ) : dhikr.isAdminAdded ? (
                        <>
                          <ShieldCheck className="w-2.5 h-2.5" />
                          <span>مخصص من الإدارة</span>
                        </>
                      ) : (
                        <span>ذكر مأثور</span>
                      )}
                    </span>
                    <span className="text-slate-400 font-bold tabular-nums">
                      الهدف: {dhikr.suggestedTarget || 'مفتوح'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Edit Local-Only Personal Tasbeeh Form */}
      {showLocalForm && (
        <form
          onSubmit={handleSubmitLocal}
          className="rounded-3xl bg-white dark:bg-slate-900 border-2 border-sky-400/70 dark:border-sky-700 p-4 sm:p-5 space-y-3.5 shadow-lg"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h4 className="font-display text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                <Smartphone className="w-4 h-4 text-sky-600" />
                <span>{editingLocalId ? 'تعديل التسبيح المحلي' : 'إضافة تسبيح مخصص (محلي على جهازك فقط)'}</span>
              </h4>
              <p className="text-[11px] text-sky-700 dark:text-sky-300 font-semibold mt-0.5">
                يُحفظ هذا التسبيح على جهازك فقط ولا يظهر لأي مستخدم آخر ولا يُرفع للخادم.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowLocalForm(false)}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              نص التسبيح أو الذكر الكامل *
            </label>
            <textarea
              required
              rows={3}
              maxLength={600}
              value={localText}
              onChange={e => setLocalText(e.target.value)}
              placeholder="اكتب نص التسبيح أو الذكر كاملاً كما تحب أن يظهر أمامك..."
              className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                عنوان مختصر للزر (اختياري)
              </label>
              <input
                type="text"
                maxLength={50}
                value={localShortLabel}
                onChange={e => setLocalShortLabel(e.target.value)}
                placeholder="مثال: ورد الاستغفار"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                العدد المستهدف
              </label>
              <input
                type="number"
                min={1}
                max={10000}
                value={localTarget}
                onChange={e => setLocalTarget(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                فضل الذكر / ملاحظة (اختياري)
              </label>
              <input
                type="text"
                maxLength={140}
                value={localVirtue}
                onChange={e => setLocalVirtue(e.target.value)}
                placeholder="مثال: بعد صلاة الفجر"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowLocalForm(false)}
              className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer"
            >
              {editingLocalId ? 'حفظ التعديل' : 'حفظ على جهازي'}
            </button>
          </div>
        </form>
      )}

      {/* ACTIVE FULL DHIKR DISPLAY + INTERACTIVE MISBAHA RING */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-b from-[#06241f] via-[#0b312a] to-[#0d1917] text-white border border-emerald-500/25 p-5 sm:p-7 shadow-xl space-y-5">
        <div className="absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-amber-300/70 to-transparent" />

        {/* Top Utility Bar inside Misbaha */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span
              className={`inline-flex items-center gap-1 text-[10px] font-black px-2.5 py-1 rounded-full border ${
                activeDhikr.isLocalOnly
                  ? 'bg-sky-500/20 border-sky-400/35 text-sky-200'
                  : activeDhikr.isAdminAdded
                  ? 'bg-amber-500/20 border-amber-400/35 text-amber-200'
                  : 'bg-emerald-500/20 border-emerald-400/35 text-emerald-200'
              }`}
            >
              {activeDhikr.isLocalOnly
                ? 'محلي على جهازك فقط'
                : activeDhikr.isAdminAdded
                ? 'تسبيح مخصص من الإدارة'
                : 'ذكر مأثور'}
            </span>
            {activeDhikr.isLocalOnly && (
              <>
                <button
                  type="button"
                  onClick={() => openEditLocal(activeDhikr)}
                  className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-emerald-100 cursor-pointer"
                  title="تعديل التسبيح المحلي"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await requestConfirm({
                      title: 'حذف التسبيح المحلي',
                      description: 'هل تريد حذف هذا التسبيح المحلي من جهازك؟',
                      confirmLabel: 'حذف',
                      variant: 'danger'
                    });
                    if (!ok) return;
                    deleteLocalDhikr(activeDhikr.id);
                    onShowToast?.('تم حذف التسبيح المحلي', 'info');
                  }}
                  className="p-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 cursor-pointer"
                  title="حذف التسبيح المحلي"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setLargeFont(v => !v)}
              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold inline-flex items-center gap-1 border cursor-pointer transition-colors ${
                largeFont
                  ? 'bg-amber-400/25 border-amber-300/40 text-amber-200'
                  : 'bg-white/10 border-white/15 text-emerald-100'
              }`}
              title="تكبير / تصغير خط التسبيح"
            >
              <Type className="w-3.5 h-3.5" />
              <span>{largeFont ? 'خط كبير' : 'حجم الخط'}</span>
            </button>
            <button
              type="button"
              onClick={() => setHapticEnabled(v => !v)}
              className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-emerald-100 cursor-pointer"
              title={hapticEnabled ? 'إيقاف الاهتزاز الخفيف' : 'تفعيل الاهتزاز الخفيف'}
            >
              {hapticEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5 opacity-60" />}
            </button>
          </div>
        </div>

        {/* FULL SELECTED TASBEEH TEXT CARD (Always shown in full, never truncated) */}
        <div className="rounded-2xl bg-white/8 border border-amber-300/25 p-4 sm:p-5 text-center space-y-2 backdrop-blur-xs">
          <p
            className={`font-display font-black text-white leading-[2.1] select-text ${
              largeFont ? 'text-xl sm:text-2xl' : 'text-base sm:text-xl'
            }`}
          >
            {activeDhikr.text}
          </p>
          {activeDhikr.virtue && (
            <p className="text-[11px] sm:text-xs text-amber-200/90 font-semibold leading-relaxed">
              {activeDhikr.virtue}
            </p>
          )}
        </div>

        {/* Interactive Circular Progress Ring + Tap Area */}
        <div className="flex flex-col items-center gap-4">
          <div className="relative w-48 h-48 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 180 180">
              <circle
                cx="90"
                cy="90"
                r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.12)"
                strokeWidth="8"
              />
              {effectiveTarget > 0 && (
                <circle
                  cx="90"
                  cy="90"
                  r={radius}
                  fill="none"
                  stroke={isTargetReached ? '#fbbf24' : '#34d399'}
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  className="transition-all duration-200"
                />
              )}
            </svg>

            <button
              type="button"
              onClick={handleTap}
              className={`absolute inset-3 rounded-full bg-gradient-to-br from-emerald-700 via-teal-800 to-slate-900 border-2 ${
                isTargetReached ? 'border-amber-300 shadow-amber-400/30' : 'border-emerald-400/40'
              } shadow-2xl flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform cursor-pointer select-none touch-manipulation`}
            >
              <span className="text-4xl sm:text-5xl font-black tabular-nums text-amber-200">
                {currentCount}
              </span>
              <span className="text-[11px] font-bold text-emerald-100/90">
                {effectiveTarget > 0 ? `من ${effectiveTarget}` : 'اضغط للتسبيح'}
              </span>
              {isTargetReached && (
                <span className="inline-flex items-center gap-1 text-[10px] font-black text-amber-300 mt-0.5">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>أتممت الورد</span>
                </span>
              )}
            </button>
          </div>

          {/* Target Selector */}
          <div className="flex items-center gap-1.5 flex-wrap justify-center">
            <span className="text-[11px] text-emerald-100/75 font-bold ml-1">الهدف:</span>
            {TARGET_PRESETS.map(preset => {
              const active = effectiveTarget === preset.value;
              return (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => setCustomTargetOverride(preset.value)}
                  className={`px-3 py-1 rounded-xl text-[11px] font-black cursor-pointer transition-colors tabular-nums ${
                    active
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-white/10 hover:bg-white/20 text-emerald-100'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          {/* Controls: Reset & Optional Save to Memorial */}
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleReset}
              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>تصفير العداد</span>
            </button>

            {onLogForMemorial && (
              <button
                type="button"
                disabled={currentCount <= 0}
                onClick={() => void handleSaveToMemorial()}
                className="px-5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 text-xs font-black cursor-pointer transition-colors"
              >
                حفظ في سجل الدعاء {memorialName ? `لـ ${memorialName}` : ''} ({currentCount})
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
