import React from 'react';
import {
  Sparkles,
  AlertTriangle,
  ExternalLink,
  ArrowLeft,
  CalendarClock,
  Info
} from 'lucide-react';
import {
  useLiveUpdates,
  DynamicModulePlacement,
  DynamicModuleAccent
} from '../../context/LiveUpdatesContext';
import { navigateTo, AppRoute } from '../../utils/navigation';
import { safeExternalUrl } from '../../lib/security';

const ACCENT_STYLES: Record<
  DynamicModuleAccent,
  { card: string; badge: string; icon: string }
> = {
  emerald: {
    card: 'bg-gradient-to-br from-emerald-50 to-teal-50/70 dark:from-emerald-950/60 dark:to-slate-900 border-emerald-200/80 dark:border-emerald-800/60',
    badge: 'bg-emerald-700 text-white',
    icon: 'bg-emerald-100 dark:bg-emerald-900/70 text-emerald-700 dark:text-emerald-300'
  },
  amber: {
    card: 'bg-gradient-to-br from-amber-50 to-orange-50/60 dark:from-amber-950/50 dark:to-slate-900 border-amber-200/80 dark:border-amber-800/60',
    badge: 'bg-amber-500 text-slate-950',
    icon: 'bg-amber-100 dark:bg-amber-900/70 text-amber-700 dark:text-amber-300'
  },
  rose: {
    card: 'bg-gradient-to-br from-rose-50 to-red-50/60 dark:from-rose-950/60 dark:to-slate-900 border-rose-200/80 dark:border-rose-800/60',
    badge: 'bg-rose-600 text-white',
    icon: 'bg-rose-100 dark:bg-rose-900/70 text-rose-700 dark:text-rose-300'
  },
  sky: {
    card: 'bg-gradient-to-br from-sky-50 to-blue-50/60 dark:from-sky-950/50 dark:to-slate-900 border-sky-200/80 dark:border-sky-800/60',
    badge: 'bg-sky-600 text-white',
    icon: 'bg-sky-100 dark:bg-sky-900/70 text-sky-700 dark:text-sky-300'
  },
  violet: {
    card: 'bg-gradient-to-br from-violet-50 to-indigo-50/60 dark:from-violet-950/50 dark:to-slate-900 border-violet-200/80 dark:border-violet-800/60',
    badge: 'bg-violet-600 text-white',
    icon: 'bg-violet-100 dark:bg-violet-900/70 text-violet-700 dark:text-violet-300'
  }
};

interface DynamicLiveModulesSectionProps {
  placement: DynamicModulePlacement;
}

export const DynamicLiveModulesSection: React.FC<DynamicLiveModulesSectionProps> = ({
  placement
}) => {
  const { dynamicModules } = useLiveUpdates();

  const items = dynamicModules
    .filter(m => m.isActive !== false && m.placement === placement)
    .sort((a, b) => (a.order || 0) - (b.order || 0));

  if (items.length === 0) return null;

  return (
    <section className="space-y-2.5" dir="rtl" aria-label="إضافات وتحديثات فورية">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {items.map(mod => {
          const style = ACCENT_STYLES[mod.accent] || ACCENT_STYLES.emerald;
          const Icon =
            mod.moduleType === 'urgent_alert'
              ? AlertTriangle
              : mod.moduleType === 'schedule_list'
                ? CalendarClock
                : mod.moduleType === 'external_link'
                  ? ExternalLink
                  : mod.moduleType === 'quick_shortcut'
                    ? Sparkles
                    : Info;

          const handleAction = () => {
            if (mod.actionUrl) {
              const safe = safeExternalUrl(mod.actionUrl);
              if (safe !== '#') window.open(safe, '_blank', 'noopener,noreferrer');
              return;
            }
            if (mod.actionPage) {
              navigateTo({ page: mod.actionPage as AppRoute['page'] } as AppRoute);
            }
          };

          const clickable = Boolean(mod.actionUrl || mod.actionPage);

          return (
            <div
              key={mod.id}
              onClick={clickable ? handleAction : undefined}
              className={`rounded-3xl border p-4 shadow-2xs space-y-2.5 transition-all ${style.card} ${
                clickable ? 'cursor-pointer hover:-translate-y-0.5 active:scale-[0.99]' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${style.icon}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display text-sm font-black text-slate-900 dark:text-white leading-tight">
                      {mod.title}
                    </h3>
                    {mod.subtitle && (
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 leading-snug">
                        {mod.subtitle}
                      </p>
                    )}
                  </div>
                </div>

                {mod.badgeText && (
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 ${style.badge}`}>
                    {mod.badgeText}
                  </span>
                )}
              </div>

              {mod.body && (
                <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                  {mod.body}
                </p>
              )}

              {mod.items && mod.items.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  {mod.items.map((row, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-white/80 dark:bg-slate-900/70 text-xs"
                    >
                      <span className="font-bold text-slate-700 dark:text-slate-200">{row.label}</span>
                      <span className="font-black text-emerald-700 dark:text-emerald-400">{row.value}</span>
                    </div>
                  ))}
                </div>
              )}

              {clickable && (
                <div className="flex items-center justify-end gap-1 pt-1 text-[11px] font-black text-emerald-700 dark:text-emerald-400">
                  <span>{mod.actionUrl ? 'فتح الرابط' : 'انتقال مباشر'}</span>
                  {mod.actionUrl ? <ExternalLink className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
