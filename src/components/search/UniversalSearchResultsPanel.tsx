import React from 'react';
import {
  Phone,
  CheckCircle2,
  TrainFront,
  PhoneCall,
  Heart,
  Layers,
  Newspaper,
  Store,
  Building,
  Briefcase,
  Megaphone,
  Droplet,
  HelpCircle,
  Globe,
  Sparkles,
  Clock,
  SlidersHorizontal,
  ArrowLeft,
  Loader2,
  X
} from 'lucide-react';
import {
  UniversalSearchResponse,
  UniversalSearchResult,
  SearchScopeFilter,
  SearchSortMode
} from '../../utils/universalSearchEngine';
import { MatchReason, getHighlightParts } from '../../utils/search';
import { sanitizeExternalUrl } from '../../utils/clientCrypto';
import { navigateTo } from '../../utils/navigation';
import { Category, Listing } from '../../types';

const HighlightedText: React.FC<{ text: string; query: string }> = ({ text, query }) => {
  const parts = getHighlightParts(text, query);
  return (
    <>
      {parts.map((p, i) =>
        p.matched ? (
          <mark
            key={i}
            className="bg-amber-300/60 dark:bg-amber-400/30 text-inherit rounded px-0.5 font-black"
          >
            {p.text}
          </mark>
        ) : (
          <React.Fragment key={i}>{p.text}</React.Fragment>
        )
      )}
    </>
  );
};

interface UniversalSearchResultsPanelProps {
  response: UniversalSearchResponse;
  isSearching: boolean;
  categories?: Category[];
  scope: SearchScopeFilter;
  onScopeChange: (scope: SearchScopeFilter) => void;
  categoryId?: string;
  onCategoryChange?: (catId: string) => void;
  verifiedOnly: boolean;
  onToggleVerified: () => void;
  openNowOnly: boolean;
  onToggleOpenNow: () => void;
  sortBy: SearchSortMode;
  onSortChange: (sort: SearchSortMode) => void;
  onResetFilters?: () => void;
  activeIndex?: number;
  onSelectResult: (result: UniversalSearchResult) => void;
  onSelectSuggestionQuery: (q: string) => void;
  onClearSearch?: () => void;
  maxHeightClass?: string;
}

const MATCH_REASON_LABELS: Partial<Record<MatchReason, string>> = {
  transliteration: 'ترجمة صوتية ذكية',
  fuzzy: 'تصحيح إملائي',
  keyboard: 'تصحيح لوحة المفاتيح',
  synonym: 'مرادف ذكي',
  phone: 'تطابق رقم'
};

export function navigateForUniversalResult(
  result: UniversalSearchResult,
  callbacks: {
    onSelectListing?: (listing: Listing) => void;
    onSelectCategory?: (categoryId: string) => void;
    onDone?: () => void;
  }
): void {
  if (result.domain === 'listing' && result.listing) {
    callbacks.onSelectListing?.(result.listing);
  } else if (result.domain === 'category' && result.categoryId) {
    if (callbacks.onSelectCategory) callbacks.onSelectCategory(result.categoryId);
    else navigateTo({ page: 'category', categoryId: result.categoryId });
  } else if (result.domain === 'train') {
    navigateTo({ page: 'trains' });
  } else if (result.domain === 'emergency') {
    navigateTo({ page: 'emergency' });
  } else if (result.domain === 'blood') {
    navigateTo({ page: 'blood' });
  } else if (result.domain === 'sadaqah') {
    navigateTo({ page: 'sadaqah', memorialId: result.memorialId });
  } else if (result.domain === 'news') {
    navigateTo({ page: 'news', articleId: result.articleId });
  } else if (result.domain === 'ad') {
    navigateTo({ page: 'ads' });
  } else if (result.domain === 'marketplace') {
    navigateTo({ page: 'marketplace' });
  } else if (result.domain === 'realestate') {
    navigateTo({ page: 'realestate' });
  } else if (result.domain === 'job') {
    navigateTo({ page: 'jobs' });
  } else if (result.domain === 'question') {
    navigateTo({ page: 'home' });
    setTimeout(() => document.getElementById('ask-village-section')?.scrollIntoView({ behavior: 'smooth' }), 250);
  } else if (result.domain === 'community_page' && result.externalUrl) {
    const safe = sanitizeExternalUrl(result.externalUrl);
    if (safe) window.open(safe, '_blank', 'noopener,noreferrer');
  }
  callbacks.onDone?.();
}

function getDomainIconMeta(domain: UniversalSearchResult['domain']) {
  switch (domain) {
    case 'category':
      return { Icon: Layers, bg: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' };
    case 'listing':
      return { Icon: CheckCircle2, bg: 'bg-teal-500/15 text-teal-700 dark:text-teal-300' };
    case 'emergency':
      return { Icon: PhoneCall, bg: 'bg-rose-500/15 text-rose-700 dark:text-rose-300' };
    case 'train':
      return { Icon: TrainFront, bg: 'bg-emerald-900/15 dark:bg-emerald-400/15 text-emerald-800 dark:text-amber-300' };
    case 'blood':
      return { Icon: Droplet, bg: 'bg-rose-500/15 text-rose-600 dark:text-rose-300' };
    case 'sadaqah':
      return { Icon: Heart, bg: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' };
    case 'news':
      return { Icon: Newspaper, bg: 'bg-sky-500/15 text-sky-700 dark:text-sky-300' };
    case 'ad':
      return { Icon: Megaphone, bg: 'bg-amber-500/15 text-amber-700 dark:text-amber-300' };
    case 'marketplace':
      return { Icon: Store, bg: 'bg-amber-500/15 text-amber-700 dark:text-amber-300' };
    case 'realestate':
      return { Icon: Building, bg: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' };
    case 'job':
      return { Icon: Briefcase, bg: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300' };
    case 'question':
      return { Icon: HelpCircle, bg: 'bg-purple-500/15 text-purple-700 dark:text-purple-300' };
    default:
      return { Icon: Globe, bg: 'bg-slate-500/15 text-slate-700 dark:text-slate-300' };
  }
}

export const UniversalSearchResultsPanel: React.FC<UniversalSearchResultsPanelProps> = ({
  response,
  isSearching,
  categories = [],
  scope,
  onScopeChange,
  categoryId = '',
  onCategoryChange,
  verifiedOnly,
  onToggleVerified,
  openNowOnly,
  onToggleOpenNow,
  sortBy,
  onSortChange,
  onResetFilters,
  activeIndex = -1,
  onSelectResult,
  onSelectSuggestionQuery,
  onClearSearch,
  maxHeightClass = 'max-h-[430px]'
}) => {
  const hasActiveFilters = Boolean(scope !== 'all' || categoryId || verifiedOnly || openNowOnly || sortBy !== 'relevance');
  const scopeTabs: Array<{ id: SearchScopeFilter; label: string; count: number }> = [
    { id: 'all', label: 'الكل', count: response.countsByScope.all },
    { id: 'services', label: 'الخدمات والأقسام', count: response.countsByScope.services },
    { id: 'urgent_trains', label: 'طوارئ وقطارات', count: response.countsByScope.urgent_trains },
    { id: 'market_jobs', label: 'سوق وعقار ووظائف', count: response.countsByScope.market_jobs },
    { id: 'news_ads', label: 'أخبار وعروض', count: response.countsByScope.news_ads },
    { id: 'sadaqah_community', label: 'صدقة ومجتمع', count: response.countsByScope.sadaqah_community }
  ];

  return (
    <div className="space-y-2.5" dir="rtl">
      {/* Header Meta + Transliteration Hint */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2 flex-wrap">
          {isSearching ? (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-black text-emerald-700 dark:text-emerald-300">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>جارٍ البحث الذكي...</span>
            </span>
          ) : (
            <span className="text-[11px] font-black text-slate-700 dark:text-slate-200 tabular-nums">
              {response.countsByScope.all} نتيجة شاملة
              {response.tookMs > 0 && (
                <span className="text-[10px] font-semibold text-slate-400 mr-1.5">
                  ({response.fromCache ? 'فوري من الكاش' : `${response.tookMs}ms`})
                </span>
              )}
            </span>
          )}

          {response.transliterationHint && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/35 text-amber-900 dark:text-amber-200 text-[10px] font-black">
              <Sparkles className="w-3 h-3" />
              <span>فهم ثنائي اللغة: «{response.transliterationHint}»</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {hasActiveFilters && onResetFilters && (
            <button
              type="button"
              onMouseDown={e => e.preventDefault()}
              onClick={onResetFilters}
              className="text-[10.5px] font-black text-amber-700 dark:text-amber-300 hover:underline cursor-pointer"
            >
              إعادة ضبط الفلاتر
            </button>
          )}
          {onClearSearch && (
            <button
              type="button"
              onMouseDown={e => e.preventDefault()}
              onClick={onClearSearch}
              className="text-[11px] font-bold text-slate-500 hover:text-rose-600 inline-flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>مسح</span>
            </button>
          )}
        </div>
      </div>

      {/* Domain Scope Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {scopeTabs.map(t => {
          const active = scope === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onMouseDown={e => e.preventDefault()}
              onClick={() => onScopeChange(t.id)}
              className={`px-2.5 py-1.5 rounded-full text-[11px] font-black whitespace-nowrap cursor-pointer transition-all inline-flex items-center gap-1 ${
                active
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'bg-white/75 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 text-slate-600 dark:text-slate-300 hover:border-emerald-400'
              }`}
            >
              <span>{t.label}</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full tabular-nums ${
                  active ? 'bg-white/20 text-white' : 'bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {t.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Category Filter Rail (when filtering services or all) */}
      {onCategoryChange && categories.length > 0 && (scope === 'all' || scope === 'services') && (
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            onMouseDown={e => e.preventDefault()}
            onClick={() => onCategoryChange('')}
            className={`px-2.5 py-1 rounded-xl text-[10.5px] font-black whitespace-nowrap cursor-pointer transition-colors ${
              !categoryId
                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950'
                : 'bg-slate-100/85 dark:bg-slate-800/75 text-slate-600 dark:text-slate-300 hover:bg-emerald-50'
            }`}
          >
            كل الأقسام
          </button>
          {categories.slice(0, 12).map(cat => {
            const active = categoryId === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onMouseDown={e => e.preventDefault()}
                onClick={() => onCategoryChange(active ? '' : cat.id)}
                className={`px-2.5 py-1 rounded-xl text-[10.5px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-emerald-700 text-white'
                    : 'bg-slate-100/85 dark:bg-slate-800/75 text-slate-600 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/60'
                }`}
              >
                {cat.nameAr}
              </button>
            );
          })}
        </div>
      )}

      {/* Advanced Refinement Bar (Verified / Open Now / Sort) */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[10px] font-bold text-slate-400 inline-flex items-center gap-1">
            <SlidersHorizontal className="w-3 h-3" />
            تصفية:
          </span>
          <button
            type="button"
            onMouseDown={e => e.preventDefault()}
            onClick={onToggleVerified}
            className={`px-2.5 py-1 rounded-xl text-[10.5px] font-black inline-flex items-center gap-1 cursor-pointer transition-colors ${
              verifiedOnly
                ? 'bg-emerald-700 text-white'
                : 'bg-slate-100/90 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-emerald-50'
            }`}
          >
            <CheckCircle2 className="w-3 h-3" />
            <span>موثّق فقط</span>
          </button>
          <button
            type="button"
            onMouseDown={e => e.preventDefault()}
            onClick={onToggleOpenNow}
            className={`px-2.5 py-1 rounded-xl text-[10.5px] font-black inline-flex items-center gap-1 cursor-pointer transition-colors ${
              openNowOnly
                ? 'bg-emerald-700 text-white'
                : 'bg-slate-100/90 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-emerald-50'
            }`}
          >
            <Clock className="w-3 h-3" />
            <span>فاتح الآن</span>
          </button>
        </div>

        <div className="flex items-center gap-1">
          {([
            { id: 'relevance', label: 'الأدق' },
            { id: 'verified', label: 'الموثّق' },
            { id: 'rating', label: 'التقييم' }
          ] as const).map(s => (
            <button
              key={s.id}
              type="button"
              onMouseDown={e => e.preventDefault()}
              onClick={() => onSortChange(s.id)}
              className={`px-2 py-1 rounded-lg text-[10px] font-black cursor-pointer transition-colors ${
                sortBy === s.id
                  ? 'bg-amber-400/25 text-amber-900 dark:text-amber-200 border border-amber-400/40'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Live Corpus Autocomplete Completions */}
      {response.autocompleteSuggestions.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar px-1">
          <span className="text-[10px] font-bold text-slate-400 shrink-0">إكمال تلقائي:</span>
          {response.autocompleteSuggestions.map(term => (
            <button
              key={term}
              type="button"
              onMouseDown={e => e.preventDefault()}
              onClick={() => onSelectSuggestionQuery(term)}
              className="px-2.5 py-0.5 rounded-full bg-emerald-50/90 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/70 text-emerald-800 dark:text-emerald-200 border border-emerald-200/70 dark:border-emerald-800/50 text-[10.5px] font-bold whitespace-nowrap cursor-pointer transition-colors"
            >
              {term}
            </button>
          ))}
        </div>
      )}

      {/* Results List */}
      <div className={`${maxHeightClass} overflow-y-auto space-y-1.5 pl-0.5`}>
        {response.results.length > 0 ? (
          response.results.map((item, idx) => {
            const { Icon, bg } = getDomainIconMeta(item.domain);
            const reasonBadge = item.matchReason ? MATCH_REASON_LABELS[item.matchReason] : undefined;
            const isActive = idx === activeIndex;

            return (
              <div
                key={item.id}
                onMouseDown={e => e.preventDefault()}
                onClick={() => onSelectResult(item)}
                className={`w-full px-3 py-2.5 rounded-2xl border flex items-center justify-between gap-2.5 text-right cursor-pointer transition-all ${
                  isActive
                    ? 'bg-emerald-50/95 dark:bg-emerald-950/60 border-emerald-500/70 shadow-xs'
                    : 'bg-white/80 dark:bg-slate-900/75 border-slate-200/70 dark:border-slate-800/80 hover:border-emerald-400/70 hover:bg-white dark:hover:bg-slate-800/80'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${bg}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs sm:text-sm font-black text-slate-900 dark:text-white truncate">
                        <HighlightedText text={item.title} query={response.query} />
                      </span>
                      {item.badge && (
                        <span className="text-[9.5px] font-black px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
                          {item.badge}
                        </span>
                      )}
                      {reasonBadge && (
                        <span className="text-[9.5px] font-black px-2 py-0.5 rounded-full bg-amber-100/90 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 shrink-0">
                          {reasonBadge}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      <HighlightedText text={item.subtitle} query={response.query} />
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {item.phone && (
                    <a
                      href={`tel:${item.phone}`}
                      onMouseDown={e => e.stopPropagation()}
                      onClick={e => e.stopPropagation()}
                      className="px-2.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-[10.5px] font-black inline-flex items-center gap-1 transition-colors"
                      title={`اتصال: ${item.phone}`}
                    >
                      <Phone className="w-3 h-3" />
                      <span className="hidden sm:inline tabular-nums" dir="ltr">{item.phone}</span>
                    </a>
                  )}
                  <ArrowLeft className="w-4 h-4 text-slate-400" />
                </div>
              </div>
            );
          })
        ) : (
          !isSearching && (
            <div className="py-7 px-4 text-center space-y-3 rounded-2xl bg-slate-50/80 dark:bg-slate-900/60 border border-dashed border-slate-200 dark:border-slate-700">
              <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                لم يتم العثور على نتائج مطابقة لـ «{response.query}»{(verifiedOnly || openNowOnly) ? ' مع الفلاتر المحددة' : ''}.
              </p>
              {response.didYouMean && response.didYouMean.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold text-slate-400">اقتراحات ذكية قريبة:</div>
                  <div className="flex items-center justify-center gap-1.5 flex-wrap">
                    {response.didYouMean.map(term => (
                      <button
                        key={term}
                        type="button"
                        onMouseDown={e => e.preventDefault()}
                        onClick={() => onSelectSuggestionQuery(term)}
                        className="px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 text-emerald-800 dark:text-emerald-200 border border-emerald-200/70 dark:border-emerald-800/50 text-[11px] font-black cursor-pointer"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )
        )}
      </div>
    </div>
  );
};
