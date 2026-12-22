import React, { useState, useEffect, useMemo } from 'react';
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
  ShoppingBag
} from 'lucide-react';
import { useDirectory } from '../../context/DirectoryContext';
import { matchesQuery, matchesPhone } from '../../utils/search';
import { Listing } from '../../types';

interface HeroSearchProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectListing: (listing: Listing) => void;
  onSelectCategory: (categoryId: string) => void;
  onOpenAddService: () => void;
}

export const HeroSearch: React.FC<HeroSearchProps> = ({
  searchQuery,
  onSearchChange,
  onSelectListing,
  onSelectCategory
}) => {
  const { listings, categories } = useDirectory();
  const [internalQuery, setInternalQuery] = useState(searchQuery || '');
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    if (searchQuery !== undefined && searchQuery !== internalQuery) {
      setInternalQuery(searchQuery);
    }
  }, [searchQuery]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setInternalQuery(val);
    if (onSearchChange) onSearchChange(val);
  };

  const handleClear = () => {
    setInternalQuery('');
    if (onSearchChange) onSearchChange('');
  };

  const liveSuggestions = useMemo(() => {
    const trimmed = internalQuery.trim();
    if (!trimmed) return [];
    return listings
      .filter(item => {
        if (item.status === 'hidden') return false;
        return (
          matchesQuery(item.name, trimmed) ||
          matchesQuery(item.titleOrSpecialty, trimmed) ||
          matchesQuery(item.address, trimmed) ||
          matchesQuery(item.subcategoryId, trimmed) ||
          matchesPhone(item.phone, trimmed)
        );
      })
      .slice(0, 6);
  }, [listings, internalQuery]);

  const handleSearchSubmit = () => {
    if (liveSuggestions.length > 0) {
      onSelectListing(liveSuggestions[0]);
    } else if (internalQuery.trim()) {
      const matchCat = categories.find(c => matchesQuery(c.nameAr, internalQuery));
      if (matchCat) onSelectCategory(matchCat.id);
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

  return (
    <div className="relative px-4 sm:px-8 pt-5 pb-5 sm:pt-7 sm:pb-7 text-center isolate overflow-hidden rounded-3xl sm:rounded-[2rem] border border-emerald-400/25 bg-gradient-to-br from-[#05231e] via-[#0b3830] to-[#0f1d1b] text-white shadow-xl shadow-emerald-950/20 animate-reveal-up">
      <div
        className="absolute inset-0 -z-10 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 86% 16%, rgba(245, 158, 11, 0.22) 0%, transparent 44%), radial-gradient(circle at 12% 88%, rgba(16, 185, 129, 0.24) 0%, transparent 48%)'
        }}
      />
      <div className="absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-amber-400/75 to-transparent pointer-events-none" />
      <div className="absolute inset-0 -z-20 brand-pattern opacity-[0.07] pointer-events-none" />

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
        أطباء، صيدليات، محلات، سوق، عقارات، وظائف، أخبار وطوارئ القرية بتجربة سريعة بضغطة واحدة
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
            onBlur={() => setTimeout(() => setIsFocused(false), 250)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleSearchSubmit();
              }
            }}
            placeholder="ابحث عن طبيب، صيدلية، مدرس، محل، أو رقم..."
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
            >
              <X className="w-4 h-4" />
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

        {/* Live Autocomplete Dropdown */}
        {isFocused && liveSuggestions.length > 0 && (
          <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 z-50 overflow-hidden text-right animate-fade-in">
            <div className="p-2 text-xs font-bold text-slate-400 border-b border-slate-100 dark:border-slate-800 flex justify-between px-3">
              <span>نتائج فورية مقترحة لـ «{internalQuery}»</span>
              <span>{liveSuggestions.length} نتيجة</span>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {liveSuggestions.map((item) => (
                <div
                  key={item.id}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onSelectListing(item);
                  }}
                  className="p-3 hover:bg-emerald-50/70 dark:hover:bg-slate-800/80 cursor-pointer flex items-center justify-between gap-3 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 flex items-center justify-center shrink-0 text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-white truncate">{item.name}</div>
                      <div className="text-[11px] text-slate-500 flex items-center gap-1 truncate">
                        <MapPin className="w-3 h-3 shrink-0" />
                        <span className="truncate">{item.titleOrSpecialty || item.address}</span>
                      </div>
                    </div>
                  </div>
                  {item.phone && (
                    <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400 shrink-0 flex items-center gap-1">
                      <Phone className="w-3 h-3" />
                      {item.phone}
                    </span>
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
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-emerald-50 text-[11px] sm:text-xs font-bold transition-all active:scale-95 cursor-pointer"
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
