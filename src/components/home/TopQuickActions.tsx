// DevMeDoAnDrOiD
import React from 'react';
import { Plus, Megaphone } from 'lucide-react';

interface TopQuickActionsProps {
  onOpenAddService: () => void;
  onOpenReport: () => void;
}

export const TopQuickActions: React.FC<TopQuickActionsProps> = ({
  onOpenAddService,
  onOpenReport
}) => {
  return (
    <div className="w-full" dir="rtl">
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={onOpenAddService}
          className="rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-50/70 dark:from-emerald-950/60 dark:to-slate-900 border border-emerald-200/80 dark:border-emerald-800/60 flex items-center justify-between gap-2 p-3 sm:p-4 hover:border-emerald-500 active:scale-[0.98] cursor-pointer group text-right select-none transition-all"
        >
          <div className="min-w-0">
            <h3 className="font-display text-xs sm:text-sm font-black text-emerald-950 dark:text-emerald-100 leading-tight">
              أضف خدمتك
            </h3>
            <p className="text-[10px] sm:text-xs text-emerald-800/80 dark:text-emerald-300/80 font-semibold leading-snug mt-0.5">
              إضافة رقم مجاناً
            </p>
          </div>

          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-emerald-700 text-white flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform shadow-xs">
            <Plus className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.5]" />
          </div>
        </button>

        <button
          type="button"
          onClick={onOpenReport}
          className="rounded-2xl bg-gradient-to-br from-rose-50 to-amber-50/60 dark:from-rose-950/50 dark:to-slate-900 border border-rose-200/80 dark:border-rose-800/60 flex items-center justify-between gap-2 p-3 sm:p-4 hover:border-rose-400 active:scale-[0.98] cursor-pointer group text-right select-none transition-all"
        >
          <div className="min-w-0">
            <h3 className="font-display text-xs sm:text-sm font-black text-rose-950 dark:text-rose-100 leading-tight">
              بلّغ عن خطأ
            </h3>
            <p className="text-[10px] sm:text-xs text-rose-800/80 dark:text-rose-300/80 font-semibold leading-snug mt-0.5">
              تصحيح رقم بالدليل
            </p>
          </div>

          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform shadow-xs">
            <Megaphone className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
        </button>
      </div>
    </div>
  );
};

// Copyright (c) 2026 MeDoAnDrOiD. All Rights Reserved.
