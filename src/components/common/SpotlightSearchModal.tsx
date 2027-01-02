import React, { useState, useEffect, useRef } from 'react';
import { Search, X, Clock, Sparkles, Mic, MicOff } from 'lucide-react';
import { Listing } from '../../types';
import { navigateTo } from '../../utils/navigation';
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
import { ModalPortal } from './ModalPortal';

interface SpotlightSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectListing: (listing: Listing) => void;
  onCallListing?: (listing: Listing) => void;
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const POPULAR_TAGS = ['دكتور', 'صيدلية', 'قطارات', 'طوارئ', 'صدقة جارية', 'pharmacy', 'doctor', 'سوبر ماركت'];

export const SpotlightSearchModal: React.FC<SpotlightSearchModalProps> = ({
  isOpen,
  onClose,
  onSelectListing
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => getRecentSearches());
  const [isListening, setIsListening] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Uses the EXACT same Universal Smart Search Engine (zero duplicated logic!)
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
  } = useUniversalSearch(isOpen ? query : '', { debounceMs: 140, limit: 35 });

  useEffect(() => {
    if (isOpen) {
      setRecentSearches(getRecentSearches());
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setQuery('');
      setActiveIndex(-1);
      resetFilters();
    }
  }, [isOpen]);

  useEffect(() => {
    setActiveIndex(-1);
  }, [query, response.results.length]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const toggleVoice = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;
    if (!SpeechRec) return;
    try {
      const rec = new SpeechRec() as {
        lang: string;
        interimResults: boolean;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onend: () => void;
        start: () => void;
      };
      rec.lang = 'ar-EG';
      rec.interimResults = false;
      rec.onresult = ev => {
        const spoken = ev.results?.[0]?.[0]?.transcript?.trim();
        if (spoken) setQuery(spoken);
      };
      rec.onend = () => setIsListening(false);
      setIsListening(true);
      rec.start();
    } catch {
      setIsListening(false);
    }
  };

  if (!isOpen) return null;

  const handleSelectResult = (res: (typeof response.results)[number]) => {
    if (query.trim()) {
      setRecentSearches(saveRecentSearch(query.trim()));
    }
    navigateForUniversalResult(res, {
      onSelectListing,
      onSelectCategory: catId => navigateTo({ page: 'category', categoryId: catId }),
      onDone: onClose
    });
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const list = response.results;
    if (e.key === 'ArrowDown' && list.length > 0) {
      e.preventDefault();
      setActiveIndex(prev => (prev + 1) % list.length);
    } else if (e.key === 'ArrowUp' && list.length > 0) {
      e.preventDefault();
      setActiveIndex(prev => (prev <= 0 ? list.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0 && list[activeIndex]) {
      e.preventDefault();
      handleSelectResult(list[activeIndex]);
    }
  };

  return (
    <ModalPortal isOpen={isOpen} onClose={onClose} zIndexClass="z-[120]">
    <div
      className="fixed inset-0 flex items-start sm:items-center justify-center p-3 sm:p-6 bg-slate-950/60 backdrop-blur-md animate-fade-in"
      onClick={onClose}
      dir="rtl"
    >
      <div
        className="liquid-glass-panel relative w-full max-w-2xl rounded-[2rem] overflow-hidden flex flex-col max-h-[88vh] mt-4 sm:mt-0"
        onClick={e => e.stopPropagation()}
      >
        {/* Liquid Glass Search Header */}
        <div className="p-3.5 sm:p-4 border-b border-white/60 dark:border-white/10 flex items-center gap-2.5 bg-white/50 dark:bg-slate-900/50">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-800 to-teal-600 text-white flex items-center justify-center shrink-0 shadow-sm">
            <Search className="w-5 h-5" />
          </div>

          <input
            ref={inputRef}
            type="text"
            dir="auto"
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="بحث ذكي شامل (عربي / English / اسم العائلة / رقم الهاتف...)"
            className="flex-1 min-w-0 bg-transparent text-sm sm:text-base font-bold text-slate-900 dark:text-white placeholder-slate-400 outline-none"
          />

          <button
            type="button"
            onClick={toggleVoice}
            className={`p-2 rounded-xl cursor-pointer transition-colors ${
              isListening ? 'bg-rose-600 text-white animate-pulse' : 'text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
            title="بحث صوتي"
          >
            {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>

          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="p-1.5 rounded-xl hover:bg-slate-200/80 dark:hover:bg-slate-700 text-slate-400 cursor-pointer"
              title="مسح البحث"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="text-[11px] font-mono text-slate-500 bg-white/75 dark:bg-slate-800 px-2.5 py-1 rounded-xl border border-slate-200/70 dark:border-slate-700 cursor-pointer"
          >
            ESC
          </button>
        </div>

        {/* Body */}
        <div className="p-3.5 sm:p-4 overflow-y-auto space-y-4">
          {query.trim() ? (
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
              onSelectResult={handleSelectResult}
              onSelectSuggestionQuery={q => setQuery(q)}
              maxHeightClass="max-h-[58vh]"
            />
          ) : (
            <div className="space-y-4 py-1">
              {recentSearches.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-black text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-emerald-600" />
                      <span>عمليات البحث الأخيرة</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        clearRecentSearches();
                        setRecentSearches([]);
                      }}
                      className="text-rose-500 font-bold text-[11px] cursor-pointer"
                    >
                      مسح
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {recentSearches.map(term => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => setQuery(term)}
                        className="px-3 py-1.5 rounded-full bg-white/85 dark:bg-slate-800/85 border border-slate-200/80 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-emerald-500 cursor-pointer"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <div className="text-xs font-black text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  <span>جرّب البحث السريع (عربي أو إنجليزي):</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {POPULAR_TAGS.map(tag => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setQuery(tag)}
                      className="px-3 py-1.5 rounded-full bg-emerald-50/90 dark:bg-emerald-950/60 border border-emerald-200/70 dark:border-emerald-800/50 text-xs font-black text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100 cursor-pointer"
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
    </ModalPortal>
  );
};
