// DevMeDoAnDrOiD
import React, { useState } from 'react';
import {
  ExternalLink,
  Users,
  CheckCircle2,
  Share2,
  Copy,
  Check,
  Radio
} from 'lucide-react';
import { CommunityFacebookPage } from '../../types';
import { useDirectory } from '../../context/DirectoryContext';

interface ShahaFacebookPagesProps {
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const ShahaFacebookPages: React.FC<ShahaFacebookPagesProps> = ({ onShowToast }) => {
  const { communityPages } = useDirectory();
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activePages = communityPages
    .filter(p => p.isActive)
    .sort((a, b) => (a.order || 0) - (b.order || 0));

  if (activePages.length === 0) {
    return null;
  }

  const handleCopyLink = (page: CommunityFacebookPage) => {
    navigator.clipboard.writeText(page.url);
    setCopiedId(page.id);
    if (onShowToast) {
      onShowToast(`تم نسخ رابط صفحة «${page.name}» بنجاح`, 'success');
    }
    setTimeout(() => {
      setCopiedId(null);
    }, 2500);
  };

  const handleSharePage = (page: CommunityFacebookPage) => {
    if (navigator.share) {
      navigator.share({
        title: `${page.name} | SHAHA ONE - شها ون`,
        text: `تابع صفحة ${page.name} على فيسبوك من خلال منصة شها ون:`,
        url: page.url
      }).catch(() => {});
    } else {
      handleCopyLink(page);
    }
  };

  return (
    <section className="space-y-3" dir="rtl" aria-label="صفحات شها على فيسبوك">
      {/* Compact Inline Section Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#1877F2] to-blue-700 text-white flex items-center justify-center font-black text-lg shadow-sm shadow-blue-500/25 shrink-0">
            f
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h3 className="font-display text-sm sm:text-base font-black text-slate-900 dark:text-white tracking-tight">
                صفحات شها على فيسبوك
              </h3>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/50">
                <Radio className="w-2.5 h-2.5 text-emerald-500 animate-pulse" />
                <span>معتمدة</span>
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              روابط مجتمع شها الرقمي لمتابعة الأخبار والمناسبات
            </p>
          </div>
        </div>

        <span className="text-[11px] font-black px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0 tabular-nums">
          {activePages.length} صفحة
        </span>
      </div>

      {/* Horizontal snap-scroll rail on mobile, compact 3-column grid on desktop */}
      <div className="flex md:grid md:grid-cols-3 gap-2.5 sm:gap-3 overflow-x-auto md:overflow-visible snap-x snap-mandatory pb-1 max-w-full overscroll-x-contain scrollbar-hide">
        {activePages.map(page => {
          const isCopied = copiedId === page.id;

          return (
            <article
              key={page.id}
              className="w-[268px] sm:w-[295px] md:w-auto shrink-0 snap-start rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5 hover:border-blue-400/80 dark:hover:border-blue-500/60 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between gap-3"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {page.imageUrl ? (
                      <img
                        src={page.imageUrl}
                        alt={page.name}
                        loading="lazy"
                        className="w-11 h-11 rounded-2xl object-cover border-2 border-blue-500/25 shadow-xs shrink-0"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#1877F2] to-blue-700 text-white flex items-center justify-center font-black text-xl shadow-xs shrink-0">
                        f
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1">
                        <h4
                          className="font-display text-xs sm:text-sm font-black text-slate-900 dark:text-white truncate"
                          title={page.name}
                        >
                          {page.name}
                        </h4>
                        {page.isVerified && (
                          <CheckCircle2
                            className="w-3.5 h-3.5 text-[#1877F2] shrink-0"
                            aria-label="صفحة معتمدة"
                          />
                        )}
                      </div>
                      {page.category && (
                        <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block truncate">
                          {page.category}
                        </span>
                      )}
                    </div>
                  </div>

                  {page.followers && (
                    <span className="text-[10px] font-black text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-200/60 dark:border-emerald-800/50 shrink-0 inline-flex items-center gap-1 tabular-nums">
                      <Users className="w-2.5 h-2.5" />
                      <span>{page.followers}</span>
                    </span>
                  )}
                </div>

                {page.description && (
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2">
                    {page.description}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <a
                  href={/^https?:\/\//i.test(page.url) ? page.url : '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 h-9 px-3 rounded-xl bg-[#1877F2] hover:bg-blue-700 active:scale-[0.98] text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-2xs transition-all cursor-pointer"
                >
                  <span>زيارة الصفحة</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </a>

                <button
                  type="button"
                  onClick={() => handleCopyLink(page)}
                  className="h-9 w-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/50 text-slate-600 dark:text-slate-300 hover:text-blue-600 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  title="نسخ الرابط"
                  aria-label={`نسخ رابط صفحة ${page.name}`}
                >
                  {isCopied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleSharePage(page)}
                  className="h-9 w-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/50 text-slate-600 dark:text-slate-300 hover:text-blue-600 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  title="مشاركة الصفحة"
                  aria-label={`مشاركة صفحة ${page.name}`}
                >
                  <Share2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};

// Copyright (c) 2026 MeDoAnDrOiD. All Rights Reserved.
