import React from 'react';
import { PhoneCall, Mail, PlusCircle, Info, ArrowLeft, Flag } from 'lucide-react';
import { PlatformCreditsFooter } from '../common/PlatformCreditsFooter';
import { BrandMark } from '../common/BrandMark';
import { useSiteTexts } from '../../hooks/useSiteTexts';

interface FooterProps {
  onNavigateTab: (tab: string) => void;
  onOpenReport: () => void;
  onOpenAddService: () => void;
  onOpenContactAdmin?: () => void;
}

export const Footer: React.FC<FooterProps> = ({
  onNavigateTab,
  onOpenReport,
  onOpenAddService,
  onOpenContactAdmin
}) => {
  const siteTexts = useSiteTexts();

  return (
    <footer
      className="relative overflow-hidden bg-slate-950 text-slate-300 pt-7 pb-28 md:pb-10 border-t border-emerald-900/50"
      dir="rtl"
    >
      <div className="absolute inset-0 brand-pattern opacity-30 pointer-events-none" aria-hidden="true" />
      <div className="relative max-w-5xl mx-auto px-4 sm:px-6 space-y-5">
        {/* Top Native Brand Row + Prominent "حول شها ون" CTA */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800/80">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandMark size="sm" withRing />
            <div className="min-w-0">
              <h3 className="font-display text-sm sm:text-base font-black text-white truncate">
                {siteTexts.siteTitle}
              </h3>
              <p className="text-[11px] text-emerald-300/90 font-semibold truncate">
                {siteTexts.tagline}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('about')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-gradient-to-l from-emerald-700 to-teal-700 hover:from-emerald-600 hover:to-teal-600 text-white text-xs font-black border border-emerald-400/30 shadow-sm shadow-emerald-950/40 active:scale-95 transition-all cursor-pointer shrink-0"
          >
            <Info className="w-4 h-4 text-amber-300" />
            <span>حول شها ون</span>
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Compact Single-Row Quick Utility Strip (Emergency, Contact, Add, Report) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <button
            type="button"
            onClick={() => onNavigateTab('emergency')}
            className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-red-950/50 hover:bg-red-900/60 border border-red-800/40 text-red-200 text-xs font-bold transition-colors cursor-pointer"
          >
            <PhoneCall className="w-3.5 h-3.5 text-red-400 shrink-0" />
            <span>طوارئ 123 · 122</span>
          </button>

          {onOpenContactAdmin && (
            <button
              type="button"
              onClick={onOpenContactAdmin}
              className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 text-slate-200 text-xs font-bold transition-colors cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>مراسلة الإدارة</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenAddService}
            className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-emerald-950/60 hover:bg-emerald-900/60 border border-emerald-800/50 text-emerald-200 text-xs font-bold transition-colors cursor-pointer"
          >
            <PlusCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>أضف خدمتك</span>
          </button>

          <button
            type="button"
            onClick={onOpenReport}
            className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 text-slate-300 text-xs font-bold transition-colors cursor-pointer"
          >
            <Flag className="w-3.5 h-3.5 text-rose-400 shrink-0" />
            <span>بلّغ عن خطأ</span>
          </button>
        </div>

        {/* Ultra-Compact Mini Developer & Founder Strip (Homepage ONLY; full version lives in AboutPage) */}
        <PlatformCreditsFooter variant="mini" onOpenAbout={() => onNavigateTab('about')} />

        {/* Minimal Native Copyright Line */}
        <div className="pt-3 border-t border-slate-800/70 flex flex-col sm:flex-row items-center justify-between text-[11px] text-slate-500 gap-2 text-center sm:text-right">
          <p>© {new Date().getFullYear()} SHAHA ONE | شها ون · لخدمة أهالي قرية شها</p>
          <span className="font-mono text-slate-600 select-none">DevMeDoAnDrOiD</span>
        </div>
      </div>
    </footer>
  );
};
