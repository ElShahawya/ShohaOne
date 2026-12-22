import React, { useMemo, useState } from 'react';
import { useDirectory } from '../context/DirectoryContext';
import { NativeTopBar } from '../components/common/NativeTopBar';
import { CategoryIconBadge } from '../components/common/CategoryIcon';
import { DynamicLiveModulesSection } from '../components/home/DynamicLiveModulesSection';
import { navigateTo, goBack } from '../utils/navigation';
import { matchesQuery } from '../utils/search';
import { recordCategoryInterest, sortCategoriesSmartly } from '../utils/categoryInterest';
import { Category } from '../types';
import {
  Search,
  ArrowLeft,
  X,
  Sparkles,
  LayoutGrid,
  List,
  Flame,
  Tag,
  Stethoscope,
  ShoppingBag,
  GraduationCap,
  Truck,
  Layers
} from 'lucide-react';

type CategoryGroupKey = 'all' | 'health' | 'commerce' | 'education_pro' | 'transport_community';

interface CategorySectionDef {
  id: Exclude<CategoryGroupKey, 'all'>;
  label: string;
  subtitle: string;
  icon: React.FC<{ className?: string }>;
  accentBadge: string;
  accentBorder: string;
  catIds: string[];
}

const CATEGORY_SECTIONS: CategorySectionDef[] = [
  {
    id: 'health',
    label: 'الرعاية الصحية والطوارئ',
    subtitle: 'الأطباء والعيادات، الصيدليات، المعامل، وبنك الدم',
    icon: Stethoscope,
    accentBadge: 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200/70 dark:border-rose-800/50',
    accentBorder: 'border-rose-200/60 dark:border-rose-900/40',
    catIds: ['doctors', 'pharmacies', 'labs', 'blood']
  },
  {
    id: 'commerce',
    label: 'التسوق والمطاعم والاحتياجات',
    subtitle: 'البقالة والمحلات، المطاعم، والمكتبات',
    icon: ShoppingBag,
    accentBadge: 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200/70 dark:border-amber-800/50',
    accentBorder: 'border-amber-200/60 dark:border-amber-900/40',
    catIds: ['groceries', 'restaurants', 'bookstores']
  },
  {
    id: 'education_pro',
    label: 'التعليم والخدمات المهنية',
    subtitle: 'المدرسون، المدارس، المحامون، والمهن الحرة والحرفيون',
    icon: GraduationCap,
    accentBadge: 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border-sky-200/70 dark:border-sky-800/50',
    accentBorder: 'border-sky-200/60 dark:border-sky-900/40',
    catIds: ['teachers', 'schools', 'lawyers', 'craftsmen']
  },
  {
    id: 'transport_community',
    label: 'النقل والتوصيل والمجتمع',
    subtitle: 'السائقون، توصيل الطلبات، المساجد، والمبادرات الخيرية',
    icon: Truck,
    accentBadge: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200/70 dark:border-emerald-800/50',
    accentBorder: 'border-emerald-200/60 dark:border-emerald-900/40',
    catIds: ['drivers', 'delivery', 'mosques', 'charity']
  }
];

const GROUP_FILTERS: { id: CategoryGroupKey; label: string }[] = [
  { id: 'all', label: 'كل الفئات' },
  { id: 'health', label: 'الصحة والطوارئ' },
  { id: 'commerce', label: 'التسوق والمطاعم' },
  { id: 'education_pro', label: 'التعليم والمهن' },
  { id: 'transport_community', label: 'النقل والمجتمع' }
];

export const CategoriesPage: React.FC = () => {
  const { categories, listings } = useDirectory();
  const [searchCat, setSearchCat] = useState('');
  const [activeGroup, setActiveGroup] = useState<CategoryGroupKey>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'detailed'>('grid');

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const l of listings) {
      if (l.status === 'active') counts[l.categoryId] = (counts[l.categoryId] || 0) + 1;
    }
    return counts;
  }, [listings]);

  const activeCategories = useMemo(
    () => categories.filter(c => c.isActive !== false),
    [categories]
  );

  const { sorted: smartCategories, isPersonalized } = useMemo(
    () => sortCategoriesSmartly(activeCategories, categoryCounts),
    [activeCategories, categoryCounts]
  );

  const topCategories = useMemo(() => smartCategories.slice(0, 4), [smartCategories]);

  const quickSpecialties = useMemo(() => {
    const out: { label: string; catId: string; catName: string }[] = [];
    for (const c of smartCategories) {
      if (!c.subcategories) continue;
      for (const sub of c.subcategories.slice(0, 2)) {
        if (out.length < 14) {
          out.push({ label: sub, catId: c.id, catName: c.nameAr });
        }
      }
    }
    return out;
  }, [smartCategories]);

  const filteredCategories = useMemo(() => {
    const q = searchCat.trim();
    const sectionDef = CATEGORY_SECTIONS.find(s => s.id === activeGroup);

    return smartCategories.filter(c => {
      if (sectionDef && !sectionDef.catIds.includes(c.id)) return false;
      if (!q) return true;
      return (
        matchesQuery(c.nameAr, q) ||
        matchesQuery(c.descriptionAr, q) ||
        c.subcategories?.some(sub => matchesQuery(sub, q))
      );
    });
  }, [smartCategories, searchCat, activeGroup]);

  // Organized category sections when viewing All without search
  const groupedSections = useMemo(() => {
    const knownIds = new Set(CATEGORY_SECTIONS.flatMap(s => s.catIds));
    const sections = CATEGORY_SECTIONS.map(sec => ({
      ...sec,
      items: sec.catIds
        .map(id => activeCategories.find(c => c.id === id))
        .filter((c): c is Category => Boolean(c))
    })).filter(sec => sec.items.length > 0);

    const extra = activeCategories.filter(c => !knownIds.has(c.id));
    if (extra.length > 0) {
      sections.push({
        id: 'transport_community',
        label: 'أقسام وخدمات إضافية',
        subtitle: 'أقسام مضافة حديثاً من إدارة شها ون',
        icon: Layers,
        accentBadge: 'bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 border-violet-200/70 dark:border-violet-800/50',
        accentBorder: 'border-violet-200/60 dark:border-violet-900/40',
        catIds: extra.map(e => e.id),
        items: extra
      });
    }
    return sections;
  }, [activeCategories]);

  const handleOpenCategory = (catId: string) => {
    recordCategoryInterest(catId, 2);
    navigateTo({ page: 'category', categoryId: catId });
  };

  const isSearchingOrFiltered = Boolean(searchCat.trim()) || activeGroup !== 'all';

  const renderCategoryCards = (items: Category[]) =>
    viewMode === 'grid' ? (
      <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-3">
        {items.map(cat => {
          const count = categoryCounts[cat.id] || 0;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => handleOpenCategory(cat.id)}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3 sm:p-4 hover:border-emerald-500/80 hover:-translate-y-0.5 active:scale-[0.97] transition-all flex flex-col items-center justify-between text-center gap-2 shadow-2xs cursor-pointer group touch-manipulation select-none"
            >
              <div className="group-hover:scale-105 transition-transform">
                <CategoryIconBadge category={cat} size="md" />
              </div>
              <div className="w-full min-w-0 space-y-1">
                <h3 className="font-display text-[11px] sm:text-xs font-black text-slate-900 dark:text-white group-hover:text-emerald-700 dark:group-hover:text-emerald-400 leading-snug line-clamp-2">
                  {cat.nameAr}
                </h3>
                <span className="inline-block text-[9px] sm:text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 tabular-nums">
                  {count > 0 ? `${count} جهة` : 'تصفح'}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3">
        {items.map(cat => {
          const count = categoryCounts[cat.id] || 0;
          return (
            <div
              key={cat.id}
              onClick={() => handleOpenCategory(cat.id)}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5 hover:border-emerald-500/80 active:scale-[0.99] transition-all cursor-pointer group flex items-start gap-3 shadow-2xs"
            >
              <CategoryIconBadge category={cat} size="md" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-black text-slate-900 dark:text-white group-hover:text-emerald-700 dark:group-hover:text-emerald-400 truncate">
                    {cat.nameAr}
                  </h3>
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 shrink-0 tabular-nums">
                    {count > 0 ? `${count} جهة` : 'متاح'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                  {cat.descriptionAr}
                </p>
                {cat.subcategories && cat.subcategories.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {cat.subcategories.slice(0, 3).map((sub, i) => (
                      <span
                        key={i}
                        className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                      >
                        {sub}
                      </span>
                    ))}
                    {cat.subcategories.length > 3 && (
                      <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 px-1">
                        +{cat.subcategories.length - 3}
                      </span>
                    )}
                  </div>
                )}
              </div>
              <ArrowLeft className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 group-hover:-translate-x-0.5 transition-all shrink-0 mt-1" />
            </div>
          );
        })}
      </div>
    );

  return (
    <div className="space-y-4 pb-28 md:pb-10" dir="rtl">
      {/* 1. Native Top Bar */}
      <NativeTopBar
        title="أقسام شها ون"
        subtitle="منظمة حسب الفئات للوصول الأسرع"
        backLabel="الرئيسية"
        onBack={() => goBack({ page: 'home' })}
        badgeText={`${activeCategories.length} قسماً`}
        badgeVariant="emerald"
      />

      {/* 2. Compact Emerald-Gold Search & Group Filter Header */}
      <section className="relative overflow-hidden rounded-3xl p-4 sm:p-5 bg-gradient-to-br from-[#062823] via-[#0d3e37] to-slate-950 text-white border border-emerald-500/25 shadow-lg space-y-3">
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 85% 20%, rgba(245, 158, 11, 0.18) 0%, transparent 45%), radial-gradient(circle at 12% 88%, rgba(16, 185, 129, 0.22) 0%, transparent 45%)'
          }}
        />

        <div className="relative z-10 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="font-display text-base sm:text-xl font-black text-white leading-tight">
              دليل أقسام شها ({activeCategories.length})
            </h1>
            <p className="text-[11px] sm:text-xs text-emerald-100/80 mt-0.5 truncate">
              مرتّبة في فئات واضحة — ابحث بالقسم أو التخصص فوراً
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-white/10 border border-white/15 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewMode === 'grid' ? 'bg-amber-400 text-slate-950' : 'text-white/80 hover:text-white'
              }`}
              title="عرض شبكي مختصر"
              aria-label="عرض شبكي مختصر"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('detailed')}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewMode === 'detailed' ? 'bg-amber-400 text-slate-950' : 'text-white/80 hover:text-white'
              }`}
              title="عرض تفصيلي بالتخصصات"
              aria-label="عرض تفصيلي بالتخصصات"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Instant Search Input */}
        <div className="relative z-10">
          <input
            type="text"
            value={searchCat}
            onChange={(e) => setSearchCat(e.target.value)}
            placeholder="ابحث عن قسم أو تخصص فرعي داخل شها..."
            className="w-full pl-9 pr-10 py-3 rounded-2xl text-xs sm:text-sm font-bold bg-white/95 dark:bg-slate-900/95 text-slate-900 dark:text-white border border-white/25 focus:outline-none focus:ring-2 focus:ring-amber-300 shadow-md"
          />
          <Search className="w-4 h-4 text-emerald-700 dark:text-emerald-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          {searchCat && (
            <button
              type="button"
              onClick={() => setSearchCat('')}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              title="مسح البحث"
              aria-label="مسح البحث"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Group Filter Chips */}
        <div className="relative z-10 flex items-center gap-1.5 overflow-x-auto scrollbar-hide pb-0.5 max-w-full overscroll-x-contain">
          {GROUP_FILTERS.map(grp => {
            const active = activeGroup === grp.id;
            return (
              <button
                key={grp.id}
                type="button"
                onClick={() => setActiveGroup(grp.id)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-black whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                  active
                    ? 'bg-amber-400 text-slate-950 shadow-xs'
                    : 'bg-white/10 hover:bg-white/20 text-emerald-50 border border-white/15'
                }`}
              >
                {grp.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Admin Live Modules for Categories Page */}
      <DynamicLiveModulesSection placement="categories" />

      {/* 3. Most Used / Personalized Top 4 Bento */}
      {!isSearchingOrFiltered && topCategories.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-1.5">
              {isPersonalized ? (
                <Sparkles className="w-4 h-4 text-amber-500" />
              ) : (
                <Flame className="w-4 h-4 text-amber-500" />
              )}
              <span>{isPersonalized ? 'الأكثر استخداماً لديك' : 'الأقسام الأكثر طلباً'}</span>
            </h2>
            <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
              وصول بنقرة واحدة
            </span>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
            {topCategories.map((cat: Category) => {
              const count = categoryCounts[cat.id] || 0;
              return (
                <button
                  key={`top-${cat.id}`}
                  type="button"
                  onClick={() => handleOpenCategory(cat.id)}
                  className="rounded-2xl bg-white dark:bg-slate-900 border border-emerald-200/70 dark:border-emerald-900/50 p-3 sm:p-3.5 hover:border-emerald-500 active:scale-[0.98] transition-all text-right flex flex-col justify-between gap-2 shadow-2xs cursor-pointer group"
                >
                  <div className="flex items-start justify-between gap-2">
                    <CategoryIconBadge category={cat} size="sm" />
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 tabular-nums shrink-0">
                      {count > 0 ? `${count} جهة` : 'متاح'}
                    </span>
                  </div>

                  <div className="min-w-0">
                    <h3 className="font-display text-xs sm:text-sm font-black text-slate-900 dark:text-white group-hover:text-emerald-700 dark:group-hover:text-emerald-400 truncate">
                      {cat.nameAr}
                    </h3>
                    {cat.subcategories && cat.subcategories.length > 0 && (
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {cat.subcategories.slice(0, 2).join(' · ')}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 4. Quick Specialties Horizontal Rail */}
      {!searchCat.trim() && quickSpecialties.length > 0 && (
        <section className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-black text-slate-700 dark:text-slate-200">
            <Tag className="w-3.5 h-3.5 text-emerald-600" />
            <span>تخصصات سريعة</span>
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide pb-1 max-w-full overscroll-x-contain">
            {quickSpecialties.map((spec, idx) => (
              <button
                key={`${spec.catId}-${idx}`}
                type="button"
                onClick={() => handleOpenCategory(spec.catId)}
                className="px-3 py-1.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-emerald-400 text-[11px] font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 active:scale-95 transition-all cursor-pointer"
              >
                {spec.label}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 5. Organized Category Groups (when All + no search) OR Filtered Results */}
      {!isSearchingOrFiltered ? (
        <div className="space-y-5">
          {groupedSections.map(section => {
            const Icon = section.icon;
            return (
              <section
                key={section.label}
                className={`rounded-3xl bg-slate-50/70 dark:bg-slate-900/40 border ${section.accentBorder} p-3.5 sm:p-4 space-y-3`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`w-9 h-9 rounded-2xl border flex items-center justify-center shrink-0 ${section.accentBadge}`}>
                      <Icon className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <h2 className="font-display text-sm sm:text-base font-black text-slate-900 dark:text-white truncate">
                        {section.label}
                      </h2>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {section.subtitle}
                      </p>
                    </div>
                  </div>
                  <span className={`text-[10px] font-black px-2.5 py-1 rounded-full border shrink-0 tabular-nums ${section.accentBadge}`}>
                    {section.items.length} أقسام
                  </span>
                </div>

                {renderCategoryCards(section.items)}
              </section>
            );
          })}
        </div>
      ) : (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm sm:text-base font-black text-slate-900 dark:text-white">
              النتائج ({filteredCategories.length})
            </h2>
            <button
              type="button"
              onClick={() => {
                setSearchCat('');
                setActiveGroup('all');
              }}
              className="text-[11px] font-black text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              عرض كل الفئات
            </button>
          </div>

          {filteredCategories.length > 0 ? (
            renderCategoryCards(filteredCategories)
          ) : (
            <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center space-y-2">
              <p className="font-display text-sm font-black text-slate-900 dark:text-white">
                لا يوجد قسم أو تخصص مطابق لـ «{searchCat}»
              </p>
              <p className="text-xs text-slate-500">جرب كلمة أخرى مثل: طبيب، صيدلية، مدرس، سباك، أو مطعم.</p>
              <button
                type="button"
                onClick={() => {
                  setSearchCat('');
                  setActiveGroup('all');
                }}
                className="mt-2 px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-black cursor-pointer"
              >
                عرض كل الفئات
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
