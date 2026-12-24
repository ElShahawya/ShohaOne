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
  const itemClass = (active: boolean, activeText: string, activeBg: string) =>
    `relative flex h-[54px] w-full select-none flex-col items-center justify-center gap-0.5 rounded-[1.35rem] px-1 text-center transition-all duration-200 touch-manipulation active:scale-92 cursor-pointer ${
      active
        ? `${activeText} ${activeBg} font-black shadow-[inset_0_1px_1px_rgba(255,255,255,0.75)] dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.18)]`
        : 'font-semibold text-slate-600/90 hover:text-slate-950 dark:text-slate-300/85 dark:hover:text-white'
    }`;

  return (
    <nav
      aria-label="التنقل السفلي للهاتف"
      className="liquid-glass-dock fixed inset-x-3 bottom-3 z-40 mx-auto max-w-md rounded-[2.1rem] transition-all md:hidden"
      style={{ paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 4px)' }}
    >
      {/* Subtle Apple Liquid Glass top specular edge */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-6 top-[1px] h-[1px] bg-gradient-to-r from-transparent via-white/90 to-transparent dark:via-white/30"
      />

      <div className="mx-auto grid h-[68px] max-w-md grid-cols-5 items-center justify-around gap-1 px-2">
        <button
          type="button"
          onClick={() => onNavigateTab('home')}
          aria-current={activeTab === 'home' ? 'page' : undefined}
          className={itemClass(
            activeTab === 'home',
            'text-emerald-800 dark:text-emerald-200',
            'bg-emerald-600/14 ring-1 ring-emerald-600/20 dark:bg-emerald-400/18 dark:ring-emerald-300/25'
          )}
        >
          <Home
            className={`h-5 w-5 transition-transform duration-200 ${
              activeTab === 'home' ? 'scale-110 stroke-[2.4]' : 'stroke-[1.9]'
            }`}
            aria-hidden="true"
          />
          <span className="whitespace-nowrap text-[10.5px] leading-none">الرئيسية</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('categories')}
          aria-current={activeTab === 'categories' ? 'page' : undefined}
          className={itemClass(
            activeTab === 'categories',
            'text-emerald-800 dark:text-emerald-200',
            'bg-emerald-600/14 ring-1 ring-emerald-600/20 dark:bg-emerald-400/18 dark:ring-emerald-300/25'
          )}
        >
          <LayoutGrid
            className={`h-5 w-5 transition-transform duration-200 ${
              activeTab === 'categories' ? 'scale-110 stroke-[2.4]' : 'stroke-[1.9]'
            }`}
            aria-hidden="true"
          />
          <span className="whitespace-nowrap text-[10.5px] leading-none">الأقسام</span>
        </button>

        {/* Center Liquid Glass Emerald Action Orb */}
        <div className="-mt-6 flex items-center justify-center">
          <button
            type="button"
            onClick={onOpenAddService}
            className="relative flex h-14 w-14 items-center justify-center rounded-full border-2 border-white/90 bg-gradient-to-b from-emerald-600 via-emerald-700 to-emerald-900 text-white ring-2 ring-amber-400/50 shadow-[0_10px_24px_-4px_rgba(6,95,70,0.55),inset_0_2px_4px_rgba(255,255,255,0.4)] transition-transform duration-200 hover:scale-105 active:scale-90 dark:border-slate-900 dark:from-emerald-500 dark:via-emerald-700 dark:to-teal-900 dark:ring-amber-300/45 cursor-pointer"
            title="إضافة رقم أو خدمة جديدة"
            aria-label="إضافة رقم أو خدمة جديدة"
          >
            <Plus className="h-7 w-7 stroke-[2.7]" aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => onNavigateTab('emergency')}
          aria-current={activeTab === 'emergency' ? 'page' : undefined}
          className={itemClass(
            activeTab === 'emergency',
            'text-rose-700 dark:text-rose-200',
            'bg-rose-500/14 ring-1 ring-rose-500/25 dark:bg-rose-400/18 dark:ring-rose-300/25'
          )}
        >
          <span className="relative flex items-center justify-center">
            <PhoneCall
              className={`h-5 w-5 transition-transform duration-200 ${
                activeTab === 'emergency' ? 'scale-110 stroke-[2.4]' : 'stroke-[1.9]'
              }`}
              aria-hidden="true"
            />
            <span className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-rose-600 ring-2 ring-white/80 dark:ring-slate-900" />
          </span>
          <span className="whitespace-nowrap text-[10.5px] leading-none">الطوارئ</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('account')}
          aria-current={activeTab === 'account' ? 'page' : undefined}
          className={itemClass(
            activeTab === 'account',
            'text-emerald-800 dark:text-emerald-200',
            'bg-emerald-600/14 ring-1 ring-emerald-600/20 dark:bg-emerald-400/18 dark:ring-emerald-300/25'
          )}
        >
          <User
            className={`h-5 w-5 transition-transform duration-200 ${
              activeTab === 'account' ? 'scale-110 stroke-[2.4]' : 'stroke-[1.9]'
            }`}
            aria-hidden="true"
          />
          <span className="whitespace-nowrap text-[10.5px] leading-none">حسابي</span>
        </button>
      </div>
    </nav>
  );
};
