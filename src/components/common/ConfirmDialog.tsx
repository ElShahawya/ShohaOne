import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { AlertTriangle, LogOut, ShieldAlert, X } from 'lucide-react';

interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'logout';
  isLoading?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  title,
  description,
  confirmLabel = 'تأكيد',
  cancelLabel = 'إلغاء',
  variant = 'danger',
  isLoading = false,
  onConfirm,
  onCancel
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isLoading) onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, isLoading, onCancel]);

  const Icon = variant === 'logout' ? LogOut : variant === 'warning' ? AlertTriangle : ShieldAlert;
  const iconTone =
    variant === 'warning'
      ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-400/30'
      : 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-400/30';
  const confirmBtnTone =
    variant === 'warning'
      ? 'bg-amber-500 hover:bg-amber-600 text-slate-950'
      : 'bg-rose-600 hover:bg-rose-700 text-white shadow-lg shadow-rose-600/25';

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-md"
          dir="rtl"
          onClick={() => {
            if (!isLoading) onCancel();
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 10 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            onClick={e => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-dialog-title"
            className="liquid-glass-panel relative w-full max-w-sm rounded-[2rem] p-6 text-center space-y-4 overflow-hidden"
          >
            <button
              type="button"
              disabled={isLoading}
              onClick={onCancel}
              aria-label="إغلاق"
              className="absolute top-4 left-4 p-1.5 rounded-full bg-slate-900/5 dark:bg-white/10 text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <div className={`w-14 h-14 mx-auto rounded-2xl border flex items-center justify-center ${iconTone}`}>
              <Icon className="w-6 h-6" />
            </div>

            <div className="space-y-1.5">
              <h3 id="confirm-dialog-title" className="font-display text-base sm:text-lg font-black text-slate-900 dark:text-white">
                {title}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {description}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={isLoading}
                onClick={onCancel}
                className="py-2.5 px-4 rounded-2xl bg-slate-100/90 dark:bg-slate-800/90 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-black cursor-pointer transition-colors"
              >
                {cancelLabel}
              </button>
              <button
                type="button"
                disabled={isLoading}
                onClick={() => void onConfirm()}
                className={`py-2.5 px-4 rounded-2xl text-xs font-black cursor-pointer active:scale-95 transition-all disabled:opacity-60 ${confirmBtnTone}`}
              >
                {isLoading ? 'جارٍ التنفيذ...' : confirmLabel}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
