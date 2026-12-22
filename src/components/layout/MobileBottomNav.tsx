import React from 'react';
import {
  Home,
  LayoutGrid,
  Plus,
  PhoneCall,
  User
} from 'lucide-react';

interface MobileBottomNavProps {
  activeTab: string;
  onNavigateTab: (tab: string) => void;
  onOpenAddService: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  onNavigateTab,
  onOpenAddService
}) => {
  const itemClass = (active: boolean, accent: string) =>
    `flex h-full w-full select-none flex-col items-center justify-center gap-1 rounded-2xl py-1 text-center transition-all touch-manipulation active:scale-95 cursor-pointer ${
      active ? `${accent} font-black` : 'font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
    }`;

  return (
    <nav
      aria-label="التنقل السفلي للهاتف"
      className="fixed inset-x-3 bottom-3 z-40 mx-auto max-w-md rounded-[1.85rem] border border-slate-200/80 bg-white/95 backdrop-blur-2xl shadow-2xl shadow-slate-950/15 transition-colors dark:border-slate-800/85 dark:bg-slate-900/95 dark:shadow-black/60 md:hidden"
      style={{ paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 4px)' }}
    >
      <div className="mx-auto grid h-[70px] max-w-md grid-cols-5 items-center justify-around px-1.5">
        <button
          type="button"
          onClick={() => onNavigateTab('home')}
          aria-current={activeTab === 'home' ? 'page' : undefined}
          className={itemClass(activeTab === 'home', 'text-emerald-700 dark:text-emerald-300')}
        >
          <span className="relative flex items-center justify-center">
            <Home
              className={`h-5.5 w-5.5 transition-transform duration-200 ${
                activeTab === 'home' ? 'scale-110 stroke-[2.5]' : 'stroke-[1.9]'
              }`}
              aria-hidden="true"
            />
            {activeTab === 'home' && (
              <span className="absolute -bottom-1.5 h-1.5 w-1.5 rounded-full bg-emerald-700 dark:bg-emerald-300" />
            )}
          </span>
          <span className="whitespace-nowrap text-[11px] leading-none">الرئيسية</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('categories')}
          aria-current={activeTab === 'categories' ? 'page' : undefined}
          className={itemClass(activeTab === 'categories', 'text-emerald-700 dark:text-emerald-300')}
        >
          <span className="relative flex items-center justify-center">
            <LayoutGrid
              className={`h-5.5 w-5.5 transition-transform duration-200 ${
                activeTab === 'categories' ? 'scale-110 stroke-[2.5]' : 'stroke-[1.9]'
              }`}
              aria-hidden="true"
            />
            {activeTab === 'categories' && (
              <span className="absolute -bottom-1.5 h-1.5 w-1.5 rounded-full bg-emerald-700 dark:bg-emerald-300" />
            )}
          </span>
          <span className="whitespace-nowrap text-[11px] leading-none">الأقسام</span>
        </button>

        <div className="-mt-7 flex items-center justify-center">
          <button
            type="button"
            onClick={onOpenAddService}
            className="flex h-14 w-14 items-center justify-center rounded-full border-4 border-white bg-gradient-to-tr from-emerald-800 via-emerald-600 to-amber-500 text-white shadow-xl shadow-emerald-900/35 transition-transform active:scale-90 dark:border-slate-900 cursor-pointer"
            title="إضافة رقم أو خدمة جديدة"
            aria-label="إضافة رقم أو خدمة جديدة"
          >
            <Plus className="h-7 w-7 stroke-[3]" aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => onNavigateTab('emergency')}
          aria-current={activeTab === 'emergency' ? 'page' : undefined}
          className={itemClass(activeTab === 'emergency', 'text-red-700 dark:text-red-300')}
        >
          <span className="relative flex items-center justify-center">
            <PhoneCall
              className={`h-5.5 w-5.5 transition-transform duration-200 ${
                activeTab === 'emergency' ? 'scale-110 stroke-[2.5]' : 'stroke-[1.9]'
              }`}
              aria-hidden="true"
            />
            <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-red-600" />
            {activeTab === 'emergency' && (
              <span className="absolute -bottom-1.5 h-1.5 w-1.5 rounded-full bg-red-600 dark:bg-red-300" />
            )}
          </span>
          <span className="whitespace-nowrap text-[11px] leading-none">الطوارئ</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('account')}
          aria-current={activeTab === 'account' ? 'page' : undefined}
          className={itemClass(activeTab === 'account', 'text-emerald-700 dark:text-emerald-300')}
        >
          <span className="relative flex items-center justify-center">
            <User
              className={`h-5.5 w-5.5 transition-transform duration-200 ${
                activeTab === 'account' ? 'scale-110 stroke-[2.5]' : 'stroke-[1.9]'
              }`}
              aria-hidden="true"
            />
            {activeTab === 'account' && (
              <span className="absolute -bottom-1.5 h-1.5 w-1.5 rounded-full bg-emerald-700 dark:bg-emerald-300" />
            )}
          </span>
          <span className="whitespace-nowrap text-[11px] leading-none">حسابي</span>
        </button>
      </div>
    </nav>
  );
};
