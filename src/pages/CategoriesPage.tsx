import React, { useMemo, useState } from 'react';
import { useDirectory } from '../context/DirectoryContext';
import { Breadcrumbs } from '../components/common/Breadcrumbs';
import { NativeTopBar } from '../components/common/NativeTopBar';
import { CategoryIconBadge } from '../components/common/CategoryIcon';
import { navigateTo, goBack } from '../utils/navigation';
import { matchesQuery } from '../utils/search';
import { recordCategoryInterest, sortCategoriesSmartly } from '../utils/categoryInterest';
import { Search, ArrowLeft, X, Sparkles } from 'lucide-react';
import { useGsapReveal } from '../hooks/useGsapReveal';

export const CategoriesPage: React.FC = () => {
  const { categories, listings } = useDirectory();
  const [searchCat, setSearchCat] = useState('');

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

  const filteredCategories = useMemo(() => {
    const q = searchCat.trim();
    if (!q) return smartCategories;
    return smartCategories.filter(
      c =>
        matchesQuery(c.nameAr, q) ||
        matchesQuery(c.descriptionAr, q) ||
        c.subcategories?.some(sub => matchesQuery(sub, q))
    );
  }, [smartCategories, searchCat]);

  const gridRef = useGsapReveal<HTMLDivElement>({
    stagger: 0.035,
    y: 14,
    deps: [filteredCategories.length]
  });

  const handleOpenCategory = (catId: string) => {
    recordCategoryInterest(catId, 2);
    navigateTo({ page: 'category', categoryId: catId });
  };

  return (
    <div className="space-y-5 pb-6">
      <NativeTopBar
        title="جميع أقسام شها ون"
        subtitle="دليل منظم يغطي كافة التخصصات والخدمات في القرية"
        backLabel="الرئيسية"
        onBack={() => goBack({ page: 'home' })}
        badgeText={`${activeCategories.length} قسماً`}
        badgeVariant="emerald"
      />

      <div className="hidden sm:block">
        <Breadcrumbs items={[{ label: 'أقسام وتصنيفات شها ون' }]} />
      </div>

      {/* Luxury Emerald Hero + Smart Arabic Search */}
      <div className="relative overflow-hidden rounded-3xl p-6 sm:p-9 text-center bg-gradient-to-br from-[#062823] via-[#0d3e37] to-slate-950 text-white border border-emerald-500/25 shadow-xl space-y-4">
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 82% 18%, rgba(245, 158, 11, 0.18) 0%, transparent 42%), radial-gradient(circle at 14% 85%, rgba(16, 185, 129, 0.22) 0%, transparent 45%)'
          }}
        />
        <div className="relative z-10 max-w-2xl mx-auto space-y-3">
          {isPersonalized && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[11px] font-black">
              <Sparkles className="w-3.5 h-3.5" />
              <span>مرتبة ذكياً حسب الأكثر استخداماً واهتمامك</span>
            </span>
          )}
          <h1 className="font-display text-2xl sm:text-4xl font-black text-white">
            أقسام خدمات شها ون ({activeCategories.length} قسماً)
          </h1>
          <p className="text-xs sm:text-sm text-emerald-100/85 leading-relaxed">
            ابحث باسم القسم أو التخصص الفرعي (مثل: دكتور أطفال، صيدلية، سباك، مدرس إنجليزي، مطعم) للوصول المباشر.
          </p>

          <div className="relative max-w-lg mx-auto pt-1">
            <input
              type="text"
              value={searchCat}
              onChange={(e) => setSearchCat(e.target.value)}
              placeholder="ابحث عن قسم أو تخصص داخل شها..."
              className="w-full pl-10 pr-11 py-3.5 rounded-2xl text-xs sm:text-sm font-bold bg-white/95 dark:bg-slate-900/95 text-slate-900 dark:text-white border border-white/30 focus:outline-none focus:ring-2 focus:ring-amber-300 shadow-lg"
            />
            <Search className="w-4 h-4 text-emerald-700 dark:text-emerald-400 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            {searchCat && (
              <button
                type="button"
                onClick={() => setSearchCat('')}
                className="absolute left-3 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
                title="مسح"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {filteredCategories.length > 0 ? (
        <div ref={gridRef} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {filteredCategories.map(cat => {
            const count = categoryCounts[cat.id] || 0;
            return (
              <div
                key={cat.id}
                data-reveal
                onClick={() => handleOpenCategory(cat.id)}
                className="card-luxe h-full p-5 sm:p-6 hover:border-emerald-500/80 dark:hover:border-emerald-500/70 hover:-translate-y-0.5 active:scale-[0.985] cursor-pointer group flex flex-col justify-between touch-manipulation select-none"
              >
                <div>
                  <div className="flex items-center justify-between mb-3.5">
                    <CategoryIconBadge category={cat} size="lg" />
                    <span className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200/50 dark:border-emerald-800/50 tabular-nums">
                      {count > 0 ? `${count} ${count === 1 ? 'جهة' : 'جهات مسجلة'}` : 'متاح للتسجيل'}
                    </span>
                  </div>

                  <h2 className="card-title text-lg text-slate-900 dark:text-white mb-1.5 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors">
                    {cat.nameAr}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed min-h-[2.75rem]">
                    {cat.descriptionAr}
                  </p>

                  {cat.subcategories && cat.subcategories.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-3.5 pt-3.5 border-t border-slate-100 dark:border-slate-800">
                      {cat.subcategories.slice(0, 4).map((sub, i) => (
                        <span
                          key={i}
                          className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border border-slate-200/70 dark:border-slate-700/60"
                        >
                          {sub}
                        </span>
                      ))}
                      {cat.subcategories.length > 4 && (
                        <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 py-0.5 px-1 tabular-nums">
                          +{cat.subcategories.length - 4} أخرى
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="card-footer-strip flex items-center justify-between text-xs font-black text-emerald-700 dark:text-emerald-400">
                  <span>تصفح القسم الآن</span>
                  <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="card-luxe p-10 text-center space-y-2">
          <p className="font-display text-base font-black text-slate-900 dark:text-white">
            لا يوجد قسم أو تخصص مطابق لـ «{searchCat}»
          </p>
          <p className="text-xs text-slate-500">جرب كلمة أخرى مثل: طبيب، صيدلية، مدرس، سباك، أو مطعم.</p>
          <button
            type="button"
            onClick={() => setSearchCat('')}
            className="mt-2 px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-black cursor-pointer"
          >
            عرض كل الأقسام
          </button>
        </div>
      )}
    </div>
  );
};
