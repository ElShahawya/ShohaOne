import React from 'react';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X, ArrowUpLeft } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastMessage {
  id: string;
  type: ToastType;
  title?: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  durationMs?: number;
}

interface ToastContainerProps {
  toasts: ToastMessage[];
  onRemove: (id: string) => void;
}

const TOAST_STYLES: Record<
  ToastType,
  {
    wrapper: string;
    iconWrap: string;
    bar: string;
    Icon: React.FC<{ className?: string }>;
  }
> = {
  success: {
    wrapper:
      'bg-white/92 dark:bg-slate-900/92 border-emerald-300/80 dark:border-emerald-700/70 text-slate-900 dark:text-white shadow-emerald-950/15',
    iconWrap: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
    bar: 'bg-emerald-500',
    Icon: CheckCircle2
  },
  error: {
    wrapper:
      'bg-white/92 dark:bg-slate-900/92 border-rose-300/85 dark:border-rose-700/70 text-slate-900 dark:text-white shadow-rose-950/15',
    iconWrap: 'bg-rose-500/15 text-rose-600 dark:text-rose-400',
    bar: 'bg-rose-500',
    Icon: AlertCircle
  },
  warning: {
    wrapper:
      'bg-white/92 dark:bg-slate-900/92 border-amber-300/85 dark:border-amber-700/70 text-slate-900 dark:text-white shadow-amber-950/15',
    iconWrap: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
    bar: 'bg-amber-500',
    Icon: AlertTriangle
  },
  info: {
    wrapper:
      'bg-white/92 dark:bg-slate-900/92 border-sky-300/80 dark:border-sky-700/70 text-slate-900 dark:text-white shadow-sky-950/15',
    iconWrap: 'bg-sky-500/15 text-sky-600 dark:text-sky-400',
    bar: 'bg-sky-500',
    Icon: Info
  }
};

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onRemove }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      dir="rtl"
      className="fixed bottom-24 sm:bottom-6 inset-x-3 sm:inset-x-auto sm:left-6 z-[70] flex flex-col gap-2.5 sm:max-w-sm sm:w-full pointer-events-none"
      role="status"
      aria-live="polite"
      aria-atomic="false"
    >
      {toasts.map(toast => {
        const meta = TOAST_STYLES[toast.type] || TOAST_STYLES.info;
        const Icon = meta.Icon;

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto relative overflow-hidden rounded-2xl border backdrop-blur-xl shadow-2xl px-3.5 py-3 transition-all duration-300 animate-fade-in ${meta.wrapper}`}
          >
            {/* Accent bar */}
            <div className={`absolute top-0 right-0 bottom-0 w-1 ${meta.bar}`} aria-hidden="true" />

            <div className="flex items-start gap-2.5 pr-1">
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${meta.iconWrap}`}>
                <Icon className="w-4 h-4" />
              </div>

              <div className="flex-1 min-w-0">
                {toast.title && (
                  <div className="text-xs font-black text-slate-900 dark:text-white leading-snug mb-0.5 truncate">
                    {toast.title}
                  </div>
                )}
                <p className="text-xs font-bold text-slate-700 dark:text-slate-200 leading-relaxed break-words">
                  {toast.message}
                </p>

                {toast.actionLabel && toast.onAction && (
                  <button
                    type="button"
                    onClick={() => {
                      toast.onAction?.();
                      onRemove(toast.id);
                    }}
                    className="mt-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-black cursor-pointer transition-colors"
                  >
                    <span>{toast.actionLabel}</span>
                    <ArrowUpLeft className="w-3 h-3" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => onRemove(toast.id)}
                aria-label="إغلاق التنبيه"
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-100 p-1 rounded-lg transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
};
