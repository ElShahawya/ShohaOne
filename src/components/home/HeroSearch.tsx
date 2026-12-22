import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Search,
  X,
  Phone,
  MapPin,
  CheckCircle2,
  Stethoscope,
  GraduationCap,
  Pill,
  Wrench,
  Car,
  ShoppingBag,
  Mic,
  MicOff,
  Clock,
  TrainFront,
  PhoneCall,
  Heart,
  Layers,
  Newspaper,
  Store,
  Building,
  Briefcase,
  ArrowLeft
} from 'lucide-react';
import { useDirectory } from '../../context/DirectoryContext';
import { useCommunityHub } from '../../context/CommunityHubContext';
import { useLiveUpdates } from '../../context/LiveUpdatesContext';
import { useSadaqah } from '../../context/SadaqahContext';
import {
  scoreSearchMatch,
  matchesPhone,
  getRecentSearches,
  saveRecentSearch,
  clearRecentSearches
} from '../../utils/search';
import { navigateTo } from '../../utils/navigation';
import { Listing } from '../../types';

interface HeroSearchProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectListing: (listing: Listing) => void;
  onSelectCategory: (categoryId: string) => void;
  onOpenAddService: () => void;
}

type SuggestionItem =
  | { kind: 'listing'; id: string; title: string; subtitle: string; phone?: string; score: number; listing: Listing }
  | { kind: 'category'; id: string; title: string; subtitle: string; score: number; categoryId: string }
  | { kind: 'train'; id: string; title: string; subtitle: string; score: number }
  | { kind: 'emergency'; id: string; title: string; subtitle: string; phone: string; score: number }
  | { kind: 'sadaqah'; id: string; title: string; subtitle: string; score: number; memorialId?: string }
  | { kind: 'news'; id: string; title: string; subtitle: string; score: number; articleId: string }
  | { kind: 'market'; id: string; title: string; subtitle: string; score: number }
  | { kind: 'realestate'; id: string; title: string; subtitle: string; score: number }
  | { kind: 'job'; id: string; title: string; subtitle: string; score: number };

export const HeroSearch: React.FC<HeroSearchProps> = ({
  searchQuery,
  onSearchChange,
  onSelectListing,
  onSelectCategory
}) => {
  const { listings, categories, emergencyNumbers, villageNews } = useDirectory();
  const { marketplaceItems, realEstateListings, jobPosts } = useCommunityHub();
  const { trains } = useLiveUpdates();
  const { memorials } = useSadaqah();

  const [internalQuery, setInternalQuery] = useState(searchQuery || '');
  const [isFocused, setIsFocused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => getRecentSearches());
  const [isListening, setIsListening] = useState(false);

  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const supportsVoice =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }).SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition
    );

  useEffect(() => {
    if (searchQuery !== undefined && searchQuery !== internalQuery) {
      setInternalQuery(searchQuery);
    }
  }, [searchQuery]);

  useEffect(() => {
    setActiveIndex(-1);
  }, [internalQuery]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setInternalQuery(val);
    onSearchChange?.(val);
  };

  const applyQuery = (val: string) => {
    setInternalQuery(val);
    onSearchChange?.(val);
  };

  const handleClear = () => {
    applyQuery('');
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

  const liveSuggestions = useMemo<SuggestionItem[]>(() => {
    const trimmed = internalQuery.trim();
    if (!trimmed) return [];
    const results: SuggestionItem[] = [];

    // 1. Categories & Subcategories
    for (const cat of categories) {
      if (cat.isActive === false) continue;
      const sc = scoreSearchMatch([cat.nameAr, cat.descriptionAr, ...(cat.subcategories || [])], trimmed);
      if (sc > 0) {
        results.push({
          kind: 'category',
          id: `cat-${cat.id}`,
          title: cat.nameAr,
          subtitle: cat.subcategories?.slice(0, 3).join(' · ') || 'قسم خدمات شها',
          score: sc + 8,
          categoryId: cat.id
        });
      }
    }

    // 2. Directory Listings (with phone matching + verified boost)
    for (const item of listings) {
      if (item.status === 'hidden') continue;
      const textScore = scoreSearchMatch(
        [item.name, item.titleOrSpecialty, item.subcategoryId, item.address, item.description],
        trimmed
      );
      const phoneHit = matchesPhone(item.phone, trimmed) || matchesPhone(item.whatsapp, trimmed);
      const sc = Math.max(textScore, phoneHit ? 90 : 0);
      if (sc > 0) {
        results.push({
          kind: 'listing',
          id: `lst-${item.id}`,
          title: item.name,
          subtitle: item.titleOrSpecialty || item.address || 'خدمة بشها',
          phone: item.phone,
          score: sc + (item.isVerified ? 5 : 0),
          listing: item
        });
      }
    }

    // 3. Emergency Numbers
    for (const em of emergencyNumbers) {
      const sc = Math.max(
        scoreSearchMatch([em.titleAr, em.descriptionAr, 'طوارئ اسعاف نجده مطافي'], trimmed),
        matchesPhone(em.phone, trimmed) ? 95 : 0
      );
      if (sc > 0) {
        results.push({
          kind: 'emergency',
          id: `em-${em.id}`,
          title: em.titleAr,
          subtitle: em.descriptionAr || 'رقم طوارئ معتمد',
          phone: em.phone,
          score: sc + 6
        });
      }
    }

    // 4. Trains shortcut & live schedules
    const trainKeywordScore = scoreSearchMatch(['مواعيد القطارات', 'قطار المنصوره القاهره محطه سكة حديد'], trimmed);
    if (trainKeywordScore >= 40) {
      results.push({
        kind: 'train',
        id: 'train-hub',
        title: 'مواعيد القطارات المباشرة',
        subtitle: trains.length > 0 ? `${trains.length} موعد قطار مسجل حالياً` : 'متابعة مواعيد قطارات المنصورة وشها',
        score: trainKeywordScore + 10
      });
    }
    for (const t of trains) {
      if (!t.isActive) continue;
      const sc = scoreSearchMatch([`قطار ${t.trainNumber}`, t.fromStation, t.toStation, t.trainType, t.notes], trimmed);
      if (sc > 0) {
        results.push({
          kind: 'train',
          id: `tr-${t.id}`,
          title: `قطار ${t.trainNumber} (${t.fromStation} ← ${t.toStation})`,
          subtitle: `قيام ${t.departureTime} • ${t.trainType}`,
          score: sc + 4
        });
      }
    }

    // 5. Sadaqah Jariyah Memorials
    const sadaqahKeywordScore = scoreSearchMatch(['صدقه جاريه لاهل شها', 'الدعاء للمتوفين وفيات رحمه تسبيح قران'], trimmed);
    if (sadaqahKeywordScore >= 40) {
      results.push({
        kind: 'sadaqah',
        id: 'sadaqah-hub',
        title: 'صدقة جارية لأهل شها',
        subtitle: 'الدعاء للمتوفين والتسبيح وقراءة القرآن',
        score: sadaqahKeywordScore + 8
      });
    }
    for (const mem of memorials) {
      if (mem.status !== 'approved') continue;
      const sc = scoreSearchMatch([mem.fullName, mem.relationNote, mem.bio], trimmed);
      if (sc > 0) {
        results.push({
          kind: 'sadaqah',
          id: `mem-${mem.id}`,
          title: mem.fullName,
          subtitle: mem.relationNote || 'صفحة صدقة جارية ودعاء',
          score: sc + 3,
          memorialId: mem.id
        });
      }
    }

    // 6. Village News, Marketplace, Real Estate, Jobs
    for (const n of villageNews) {
      const sc = scoreSearchMatch([n.title, n.summary], trimmed);
      if (sc > 0) {
        results.push({ kind: 'news', id: `news-${n.id}`, title: n.title, subtitle: 'أخبار شها', score: sc, articleId: n.id });
      }
    }
    for (const m of marketplaceItems) {
      if (m.status !== 'active') continue;
      const sc = scoreSearchMatch([m.title, m.description], trimmed);
      if (sc > 0) {
        results.push({ kind: 'market', id: `mkt-${m.id}`, title: m.title, subtitle: 'سوق شها (بيع واستبدال)', score: sc });
      }
    }
    for (const r of realEstateListings) {
      if (r.status !== 'active') continue;
      const sc = scoreSearchMatch([r.title, r.location, r.description], trimmed);
      if (sc > 0) {
        results.push({ kind: 'realestate', id: `re-${r.id}`, title: r.title, subtitle: r.location || 'عقارات شها', score: sc });
      }
    }
    for (const j of jobPosts) {
      if (j.status !== 'active') continue;
      const sc = scoreSearchMatch([j.title, j.companyOrPerson, j.requirements], trimmed);
      if (sc > 0) {
        results.push({ kind: 'job', id: `job-${j.id}`, title: j.title, subtitle: j.companyOrPerson || 'وظائف شها', score: sc });
      }
    }

    return results.sort((a, b) => b.score - a.score).slice(0, 8);
  }, [internalQuery, categories, listings, emergencyNumbers, trains, memorials, villageNews, marketplaceItems, realEstateListings, jobPosts]);

  const handleSelectSuggestion = (item: SuggestionItem) => {
    if (internalQuery.trim()) {
      setRecentSearches(saveRecentSearch(internalQuery.trim()));
    }
    setIsFocused(false);
    switch (item.kind) {
      case 'listing':
        onSelectListing(item.listing);
        break;
      case 'category':
        onSelectCategory(item.categoryId);
        break;
      case 'train':
        navigateTo({ page: 'trains' });
        break;
      case 'emergency':
        navigateTo({ page: 'emergency' });
        break;
      case 'sadaqah':
        navigateTo(item.memorialId ? { page: 'sadaqah', memorialId: item.memorialId } : { page: 'sadaqah' });
        break;
      case 'news':
        navigateTo({ page: 'news', articleId: item.articleId });
        break;
      case 'market':
        navigateTo({ page: 'marketplace' });
        break;
      case 'realestate':
        navigateTo({ page: 'realestate' });
        break;
      case 'job':
        navigateTo({ page: 'jobs' });
        break;
    }
  };

  const handleSearchSubmit = () => {
    const trimmed = internalQuery.trim();
    if (!trimmed) return;
    setRecentSearches(saveRecentSearch(trimmed));
    if (activeIndex >= 0 && liveSuggestions[activeIndex]) {
      handleSelectSuggestion(liveSuggestions[activeIndex]);
      return;
    }
    if (liveSuggestions.length > 0) {
      handleSelectSuggestion(liveSuggestions[0]);
    }
  };

  const renderSuggestionIcon = (item: SuggestionItem) => {
    switch (item.kind) {
      case 'category':
        return <Layers className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />;
      case 'train':
        return <TrainFront className="w-4 h-4 text-emerald-700 dark:text-amber-300" />;
      case 'emergency':
        return <PhoneCall className="w-4 h-4 text-rose-600" />;
      case 'sadaqah':
        return <Heart className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />;
      case 'news':
        return <Newspaper className="w-4 h-4 text-amber-600" />;
      case 'market':
        return <Store className="w-4 h-4 text-amber-600" />;
      case 'realestate':
        return <Building className="w-4 h-4 text-teal-600" />;
      case 'job':
        return <Briefcase className="w-4 h-4 text-sky-600" />;
      default:
        return <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />;
    }
  };

  const quickChips = [
    { label: 'أطباء', id: 'doctors', icon: Stethoscope },
    { label: 'صيدليات', id: 'pharmacies', icon: Pill },
    { label: 'مدرسين', id: 'teachers', icon: GraduationCap },
    { label: 'صنايعية', id: 'craftsmen', icon: Wrench },
    { label: 'سواقين', id: 'drivers', icon: Car },
    { label: 'مطاعم', id: 'restaurants', icon: ShoppingBag }
  ];

  const showRecentDropdown = isFocused && !internalQuery.trim() && recentSearches.length > 0;
  const showResultsDropdown = isFocused && internalQuery.trim().length > 0 && liveSuggestions.length > 0;

  return (
    <div className="relative px-4 sm:px-8 pt-5 pb-5 sm:pt-7 sm:pb-7 text-center isolate overflow-visible rounded-3xl sm:rounded-[2rem] border border-emerald-400/25 bg-gradient-to-br from-[#05231e] via-[#0b3830] to-[#0f1d1b] text-white shadow-xl shadow-emerald-950/20 animate-reveal-up">
      <div className="absolute inset-0 rounded-3xl sm:rounded-[2rem] overflow-hidden -z-10 pointer-events-none">
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 86% 16%, rgba(245, 158, 11, 0.22) 0%, transparent 44%), radial-gradient(circle at 12% 88%, rgba(16, 185, 129, 0.24) 0%, transparent 48%)'
          }}
        />
        <div className="absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-amber-400/75 to-transparent" />
        <div className="absolute inset-0 brand-pattern opacity-[0.07]" />
      </div>

      <div className="relative inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-amber-300/25 backdrop-blur-md text-emerald-50 text-[11px] sm:text-xs font-bold mb-3">
        <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0 animate-pulse" />
        <span>SHAHA ONE | شها ون — المنصة المجتمعية الشاملة</span>
      </div>

      <h1 className="font-display text-2xl sm:text-4xl lg:text-[2.85rem] font-black text-white tracking-tight leading-[1.2] max-w-3xl mx-auto mb-2">
        شها كلها..{' '}
        <span className="bg-gradient-to-l from-amber-300 via-amber-200 to-emerald-300 bg-clip-text text-transparent">
          في مكان واحد
        </span>
      </h1>

      <p className="text-xs sm:text-sm text-emerald-100/85 max-w-xl mx-auto mb-5 font-medium leading-relaxed">
        ابحث بذكاء عن طبيب، صيدلية، قطار، طوارئ، سوق، عقار، وظيفة، أو صدقة جارية
      </p>

      <div className="max-w-2xl mx-auto relative">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSearchSubmit();
          }}
          className={`relative flex items-center bg-white dark:bg-slate-900 rounded-2xl border transition-all duration-200 shadow-2xl shadow-black/25 ${
            isFocused ? 'border-amber-400 ring-4 ring-amber-400/20' : 'border-white/25'
          }`}
        >
          <button
            type="submit"
            className="pr-3.5 pl-2 text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 transition-colors cursor-pointer shrink-0"
            title="بدء البحث"
          >
            <Search className="w-5 h-5" />
          </button>

          <input
            type="text"
            value={internalQuery}
            onChange={handleInputChange}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setTimeout(() => setIsFocused(false), 220)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown' && liveSuggestions.length > 0) {
                e.preventDefault();
                setActiveIndex(prev => (prev + 1) % liveSuggestions.length);
              } else if (e.key === 'ArrowUp' && liveSuggestions.length > 0) {
                e.preventDefault();
                setActiveIndex(prev => (prev <= 0 ? liveSuggestions.length - 1 : prev - 1));
              } else if (e.key === 'Escape') {
                setIsFocused(false);
              } else if (e.key === 'Enter') {
                e.preventDefault();
                handleSearchSubmit();
              }
            }}
            placeholder="ابحث عن طبيب، صيدلية، قطار، رقم، عقار، وظيفة..."
            className="w-full min-w-0 py-3.5 px-1.5 bg-transparent text-slate-900 dark:text-white placeholder:text-slate-400 text-xs sm:text-sm font-bold focus:outline-none truncate"
            dir="rtl"
            autoComplete="off"
            autoCorrect="off"
            spellCheck="false"
          />

          {internalQuery && (
            <button
              type="button"
              onClick={handleClear}
              className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer shrink-0"
              title="مسح البحث"
              aria-label="مسح البحث"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          {supportsVoice && (
            <button
              type="button"
              onClick={toggleVoiceSearch}
              className={`p-2 rounded-xl transition-colors cursor-pointer shrink-0 ${
                isListening
                  ? 'bg-rose-100 text-rose-600 animate-pulse'
                  : 'text-slate-500 hover:text-emerald-700 dark:text-slate-300'
              }`}
              title={isListening ? 'إيقاف البحث الصوتي' : 'البحث بالصوت (العربية)'}
              aria-label="البحث بالصوت"
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
          )}

          <div className="pl-2 pr-1 flex items-center">
            <button
              type="submit"
              className="px-4 sm:px-5 py-2 rounded-xl bg-gradient-to-l from-emerald-700 to-teal-600 hover:from-emerald-800 hover:to-teal-700 text-white font-black text-xs sm:text-sm shadow-md active:scale-95 transition-all cursor-pointer shrink-0"
            >
              بحث
            </button>
          </div>
        </form>

        {/* Recent Searches Dropdown */}
        {showRecentDropdown && (
          <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 z-50 overflow-hidden text-right animate-fade-in">
            <div className="px-3.5 py-2 text-[11px] font-bold text-slate-400 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                عمليات البحث الأخيرة
              </span>
              <button
                type="button"
                onMouseDown={e => {
                  e.preventDefault();
                  clearRecentSearches();
                  setRecentSearches([]);
                }}
                className="text-rose-500 hover:underline cursor-pointer"
              >
                مسح السجل
              </button>
            </div>
            <div className="p-2 flex flex-wrap gap-1.5">
              {recentSearches.map(term => (
                <button
                  key={term}
                  type="button"
                  onMouseDown={e => {
                    e.preventDefault();
                    applyQuery(term);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer transition-colors"
                >
                  {term}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Smart Unified Live Autocomplete Dropdown */}
        {showResultsDropdown && (
          <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 z-50 overflow-hidden text-right animate-fade-in">
            <div className="p-2 text-[11px] font-bold text-slate-400 border-b border-slate-100 dark:border-slate-800 flex justify-between px-3.5">
              <span>اقتراحات ذكية فورية لـ «{internalQuery}»</span>
              <span>{liveSuggestions.length} نتيجة</span>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto">
              {liveSuggestions.map((item, idx) => (
                <div
                  key={item.id}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleSelectSuggestion(item);
                  }}
                  className={`p-3 cursor-pointer flex items-center justify-between gap-3 transition-colors ${
                    idx === activeIndex
                      ? 'bg-emerald-50 dark:bg-emerald-950/50'
                      : 'hover:bg-emerald-50/70 dark:hover:bg-slate-800/80'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 flex items-center justify-center shrink-0">
                      {renderSuggestionIcon(item)}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-white truncate">
                        {item.title}
                      </div>
                      <div className="text-[11px] text-slate-500 flex items-center gap-1 truncate">
                        <MapPin className="w-3 h-3 shrink-0" />
                        <span className="truncate">{item.subtitle}</span>
                      </div>
                    </div>
                  </div>
                  {'phone' in item && item.phone ? (
                    <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400 shrink-0 flex items-center gap-1">
                      <Phone className="w-3 h-3" />
                      {item.phone}
                    </span>
                  ) : (
                    <ArrowLeft className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Quick Search Category Chips */}
      <div className="mt-4 flex items-center justify-center gap-1.5 sm:gap-2 flex-wrap">
        {quickChips.map(chip => {
          const Icon = chip.icon;
          return (
            <button
              key={chip.id}
              type="button"
              onClick={() => onSelectCategory(chip.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-emerald-50 text-[11px] sm:text-xs font-bold active:scale-95 transition-all cursor-pointer"
            >
              <Icon className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>{chip.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
