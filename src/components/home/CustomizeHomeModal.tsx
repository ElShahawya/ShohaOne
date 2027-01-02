import React from 'react';
import { X, ArrowUp, ArrowDown, Eye, EyeOff, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { ModalPortal } from '../common/ModalPortal';
import {
  useCommunityHub,
  DEFAULT_HOME_WIDGETS,
  HOME_WIDGET_LABELS
} from '../../context/CommunityHubContext';

interface CustomizeHomeModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CustomizeHomeModal: React.FC<CustomizeHomeModalProps> = ({ isOpen, onClose }) => {
  const { preferences, updatePreferences, resetHomeWidgets } = useCommunityHub();

  if (!isOpen) return null;

  const order = preferences.homeWidgetsOrder.length > 0 ? preferences.homeWidgetsOrder : DEFAULT_HOME_WIDGETS;
  const hidden = new Set(preferences.hiddenHomeWidgets);

  const toggleWidget = (id: string) => {
    const nextHidden = new Set(hidden);
    if (nextHidden.has(id)) nextHidden.delete(id);
    else nextHidden.add(id);
    updatePreferences({ hiddenHomeWidgets: Array.from(nextHidden) });
  };

  const moveWidget = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= order.length) return;
    const next = [...order];
    [next[index], next[target]] = [next[target], next[index]];
    updatePreferences({ homeWidgetsOrder: next });
  };

  return (
    <ModalPortal isOpen={isOpen} onClose={onClose}>
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-sm"
      onClick={onClose}
      dir="rtl"
    >
      <div
        className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[85vh] flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
              <SlidersHorizontal className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-black text-slate-900 dark:text-white">
                تخصيص الصفحة الرئيسية
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                رتّب الويدجت أو أظهر وأخفِ الأقسام بما يناسب استخدامك اليومي
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-2 flex-1">
          {order.map((widgetId, idx) => {
            const isHidden = hidden.has(widgetId);
            return (
              <div
                key={widgetId}
                className={`flex items-center justify-between gap-2 p-3 rounded-2xl border transition-all ${
                  isHidden
                    ? 'bg-slate-50 dark:bg-slate-900/40 border-slate-200/60 dark:border-slate-800 opacity-60'
                    : 'bg-white dark:bg-slate-800/70 border-slate-200 dark:border-slate-700'
                }`}
              >
                <span className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 truncate">
                  {HOME_WIDGET_LABELS[widgetId] || widgetId}
                </span>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveWidget(idx, -1)}
                    className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-30 cursor-pointer"
                    title="تحريك لأعلى"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === order.length - 1}
                    onClick={() => moveWidget(idx, 1)}
                    className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-30 cursor-pointer"
                    title="تحريك لأسفل"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleWidget(widgetId)}
                    className={`p-1.5 rounded-lg cursor-pointer ${
                      isHidden
                        ? 'bg-slate-200 dark:bg-slate-700 text-slate-500'
                        : 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300'
                    }`}
                    title={isHidden ? 'إظهار القسم' : 'إخفاء القسم'}
                  >
                    {isHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={resetHomeWidgets}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>استعادة الافتراضي</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer"
          >
            حفظ وإغلاق
          </button>
        </div>
      </div>
    </div>
    </ModalPortal>
  );
};
