import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  X,
  Stethoscope,
  GraduationCap,
  Pill,
  Wrench,
  Car,
  ShoppingBag,
  Mic,
  MicOff,
  Clock,
  Sparkles,
  TrainFront,
  Heart
} from 'lucide-react';
import {
  getRecentSearches,
  saveRecentSearch,
  clearRecentSearches
} from '../../utils/search';
import { useUniversalSearch } from '../../hooks/useUniversalSearch';
import {
  UniversalSearchResultsPanel,
  navigateForUniversalResult
} from '../search/UniversalSearchResultsPanel';
import { Listing } from '../../types';
import { navigateTo } from '../../utils/navigation';

interface HeroSearchProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectListing: (listing: Listing) => void;
  onSelectCategory: (categoryId: string) => void;
  onOpenAddService: () => void;
}

const QUICK_CHIPS = [
  { id: 'doctors', label: 'أطباء', icon: Stethoscope },
  { id: 'pharmacies', label: 'صيدليات', icon: Pill },
  { id: 'teachers', label: 'مدرسون', icon: GraduationCap },
  { id: 'groceries', label: 'بقالة ومحلات', icon: ShoppingBag },
  { id: 'craftsmen', label: 'مهن وحرفيون', icon: Wrench },
  { id: 'drivers', label: 'مواصلات', icon: Car },
  { id: '__trains__', label: 'القطارات', icon: TrainFront },
  { id: '__sadaqah__', label: 'صدقة جارية', icon: Heart }
];

export const HeroSearch: React.FC<HeroSearchProps> = ({
  searchQuery,
  onSearchChange,
  onSelectListing,
  onSelectCategory
}) => {
  const [internalQuery, setInternalQuery] = useState(searchQuery || '');
  const [isFocused, setIsFocused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => getRecentSearches());
  const [isListening, setIsListening] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  const supportsVoice =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }).SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition
    );

  // Single Universal Smart Search Engine execution (debounced + cached + deduplicated + AbortController)
  const {
    response,
    isSearching,
    categories,
    scope,
    setScope,
    categoryId,
    setCategoryId,
    verifiedOnly,
    setVerifiedOnly,
    openNowOnly,
    setOpenNowOnly,
    sortBy,
    setSortBy,
    resetFilters
  } = useUniversalSearch(internalQuery, { debounceMs: 160, limit: 25 });

  useEffect(() => {
    if (searchQuery !== undefined && searchQuery !== internalQuery) {
      setInternalQuery(searchQuery);
    }
  }, [searchQuery]);

  useEffect(() => {
    setActiveIndex(-1);
  }, [internalQuery, response.results.length]);

  // Close recent-only dropdown when clicking outside
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsFocused(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const applyQuery = (val: string) => {
    setInternalQuery(val);
    onSearchChange?.(val);
  };

  const handleClear = () => {
    applyQuery('');
    resetFilters();
  };

  const toggleVoiceSearch = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;
    if (!SpeechRec) return;

    try {
      const rec = new SpeechRec() as {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
      rec.lang = 'ar-EG';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = ev => {
        const spoken = ev.results?.[0]?.[0]?.transcript?.trim();
        if (spoken) {
          applyQuery(spoken);
          setRecentSearches(saveRecentSearch(spoken));
          setIsFocused(true);
        }
      };
      rec.onerror = () => setIsListening(false);
      rec.onend = () => setIsListening(false);
      recognitionRef.current = rec;
      setIsListening(true);
      rec.start();
    } catch {
      setIsListening(false);
    }
  };

  const handleResultSelect = (res: (typeof response.results)[number]) => {
    if (internalQuery.trim()) {
      setRecentSearches(saveRecentSearch(internalQuery.trim()));
    }
    setIsFocused(false);
    navigateForUniversalResult(res, {
      onSelectListing,
      onSelectCategory
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const list = response.results;
    if (e.key === 'ArrowDown' && list.length > 0) {
      e.preventDefault();
      setActiveIndex(prev => (prev + 1) % list.length);
    } else if (e.key === 'ArrowUp' && list.length > 0) {
      e.preventDefault();
      setActiveIndex(prev => (prev <= 0 ? list.length - 1 : prev - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIndex >= 0 && list[activeIndex]) {
        handleResultSelect(list[activeIndex]);
      } else if (internalQuery.trim()) {
        setRecentSearches(saveRecentSearch(internalQuery.trim()));
      }
    } else if (e.key === 'Escape') {
      setIsFocused(false);
    }
  };

  const hasTypedQuery = internalQuery.trim().length > 0;

  return (
    <section
      ref={containerRef}
      aria-label="البحث الذكي الشامل في شها ون"
      className="relative overflow-visible rounded-[2rem] shadow-xl shadow-emerald-950/15"
      dir="rtl"
    >
      {/* Clipped Emerald-Gold Hero Background Layer */}
      <div className="absolute inset-0 overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#06241f] via-[#0c352e] to-[#0b1513] border border-emerald-500/25 pointer-events-none">
        <div className="absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-amber-300/75 to-transparent" />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 86% 14%, rgba(251, 191, 36, 0.20) 0%, transparent 45%), radial-gradient(circle at 14% 88%, rgba(16, 185, 129, 0.24) 0%, transparent 48%)'
          }}
        />
      </div>

      {/* Foreground Content */}
      <div className="relative z-10 p-4 sm:p-6 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-black text-amber-200">
              <Sparkles className="w-3.5 h-3.5" />
              <span>محرك بحث ذكي موحد • عربي وإنجليزي وفرانكو</span>
            </div>
            <h1 className="font-display text-lg sm:text-2xl font-black text-white leading-tight">
              شها كلها.. في مكان واحد
            </h1>
          </div>
          <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[10.5px] font-bold text-emerald-100/90">
            يبحث بالاسم أو العائلة أو بالإنجليزي أو الرقم
          </span>
        </div>

        {/* Apple Liquid Glass Search Input Bar (auto RTL/LTR direction) */}
        <div className="relative flex items-center gap-2 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border border-white/80 dark:border-emerald-500/30 p-1.5 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.32),inset_0_1px_1px_rgba(255,255,255,0.9)] focus-within:ring-2 focus-within:ring-amber-300/80 transition-all">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-800 to-teal-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Search className="w-4.5 h-4.5" />
          </div>

          <input
            type="text"
            dir="auto"
            value={internalQuery}
            onFocus={() => setIsFocused(true)}
            onChange={e => applyQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="ابحث بأي لغة أو حرفين: دكتور، صيدلية، Ahmed، الشهاوي، قطار، صدقة..."
            aria-label="ابحث في جميع خدمات وأقسام شها ون"
            className="flex-1 min-w-0 bg-transparent px-1.5 py-2 text-xs sm:text-sm font-bold text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
          />

          {hasTypedQuery && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="مسح البحث"
              className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          {supportsVoice && (
            <button
              type="button"
              onClick={toggleVoiceSearch}
              aria-label="بحث صوتي"
              title="بحث صوتي بالعربية"
              className={`p-2 rounded-xl cursor-pointer transition-colors ${
                isListening
                  ? 'bg-rose-600 text-white animate-pulse'
                  : 'bg-slate-100 dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50'
              }`}
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
          )}
        </div>

        {/* Recent Searches Bar (Only when focused & input empty) */}
        {isFocused && !hasTypedQuery && recentSearches.length > 0 && (
          <div className="liquid-glass-panel rounded-2xl p-3 space-y-2 animate-fade-in">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-black text-slate-700 dark:text-slate-200 inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-emerald-600" />
                <span>عمليات البحث الأخيرة</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  clearRecentSearches();
                  setRecentSearches([]);
                }}
                className="text-rose-500 font-bold hover:underline cursor-pointer"
              >
                مسح السجل
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {recentSearches.map(term => (
                <button
                  key={term}
                  type="button"
                  onClick={() => applyQuery(term)}
                  className="px-3 py-1 rounded-full bg-white/90 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-emerald-500 cursor-pointer transition-colors"
                >
                  {term}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* UNIFIED SINGLE RESULTS PANEL (Appears inline inside Liquid Glass shell — zero duplication!) */}
        {hasTypedQuery && (
          <div className="liquid-glass-panel rounded-3xl p-3.5 sm:p-4 animate-fade-in">
            <UniversalSearchResultsPanel
              response={response}
              isSearching={isSearching}
              categories={categories}
              scope={scope}
              onScopeChange={setScope}
              categoryId={categoryId}
              onCategoryChange={setCategoryId}
              verifiedOnly={verifiedOnly}
              onToggleVerified={() => setVerifiedOnly(v => !v)}
              openNowOnly={openNowOnly}
              onToggleOpenNow={() => setOpenNowOnly(v => !v)}
              sortBy={sortBy}
              onSortChange={setSortBy}
              onResetFilters={resetFilters}
              activeIndex={activeIndex}
              onSelectResult={handleResultSelect}
              onSelectSuggestionQuery={q => applyQuery(q)}
              onClearSearch={handleClear}
              maxHeightClass="max-h-[460px]"
            />
          </div>
        )}

        {/* Quick Category Shortcut Chips (Hidden while typing to keep focus clean) */}
        {!hasTypedQuery && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {QUICK_CHIPS.map(chip => {
              const Icon = chip.icon;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => {
                    if (chip.id === '__trains__') navigateTo({ page: 'trains' });
                    else if (chip.id === '__sadaqah__') navigateTo({ page: 'sadaqah' });
                    else onSelectCategory(chip.id);
                  }}
                  className="px-3 py-1.5 rounded-full bg-white/12 hover:bg-white/22 border border-white/15 text-emerald-50 text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer active:scale-95 transition-all"
                >
                  <Icon className="w-3.5 h-3.5 text-amber-300" />
                  <span>{chip.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
