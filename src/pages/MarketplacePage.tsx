import React, { useState, useMemo } from 'react';
import { Store, Plus, Search, Repeat, Phone, MapPin, Tag, CheckCircle2, X } from 'lucide-react';
import { useCommunityHub, MarketplaceItem } from '../context/CommunityHubContext';
import { useDirectory } from '../context/DirectoryContext';
import { matchesQuery } from '../utils/search';
import { NativeTopBar } from '../components/common/NativeTopBar';
import { goBack } from '../utils/navigation';

const CATEGORIES: { id: MarketplaceItem['category'] | 'all'; label: string }[] = [
  { id: 'all', label: 'الكل' },
  { id: 'phones', label: 'هواتف وتابلت' },
  { id: 'electronics', label: 'إلكترونيات وكمبيوتر' },
  { id: 'home', label: 'أدوات منزلية وأثاث' },
  { id: 'accessories', label: 'إكسسوارات وساعات' },
  { id: 'vehicles', label: 'دراجات وموتوسيكلات' },
  { id: 'other', label: 'أخرى' }
];

const CONDITIONS: Record<MarketplaceItem['condition'], string> = {
  new: 'جديد',
  like_new: 'كسر زيرو',
  good: 'مستعمل بحالة جيدة',
  fair: 'مستعمل'
};

interface MarketplacePageProps {
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const MarketplacePage: React.FC<MarketplacePageProps> = ({ onShowToast }) => {
  const { marketplaceItems, addMarketplaceItem, markMarketplaceSold } = useCommunityHub();
  const { currentUser } = useDirectory();

  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState<string>('all');
  const [modeFilter, setModeFilter] = useState<'all' | 'sell' | 'swap'>('all');
  const [showModal, setShowModal] = useState(false);

  // Form
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [mode, setMode] = useState<MarketplaceItem['mode']>('sell');
  const [category, setCategory] = useState<MarketplaceItem['category']>('electronics');
  const [condition, setCondition] = useState<MarketplaceItem['condition']>('good');
  const [price, setPrice] = useState('');
  const [swapFor, setSwapFor] = useState('');
  const [location, setLocation] = useState('قرية شها');
  const [sellerName, setSellerName] = useState(currentUser?.displayName || '');
  const [sellerPhone, setSellerPhone] = useState('');

  const filtered = useMemo(() => {
    return marketplaceItems.filter(item => {
      if (item.status === 'hidden') return false;
      if (catFilter !== 'all' && item.category !== catFilter) return false;
      if (modeFilter === 'sell' && item.mode === 'swap') return false;
      if (modeFilter === 'swap' && item.mode === 'sell') return false;
      if (query.trim() && !matchesQuery(item.title, query) && !matchesQuery(item.description, query)) return false;
      return true;
    });
  }, [marketplaceItems, catFilter, modeFilter, query]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !sellerPhone.trim()) return;
    addMarketplaceItem({
      title: title.trim(),
      description: description.trim(),
      mode,
      category,
      condition,
      price: price ? Number(price) : undefined,
      swapFor: swapFor.trim() || undefined,
      location: location.trim() || 'قرية شها',
      sellerName: sellerName.trim() || currentUser?.displayName || 'أحد أهالي شها',
      sellerPhone: sellerPhone.trim()
    });
    setTitle('');
    setDescription('');
    setPrice('');
    setSwapFor('');
    setShowModal(false);
    onShowToast?.('تم نشر إعلانك في سوق شها بنجاح!', 'success');
  };

  return (
    <div className="space-y-5">
      <NativeTopBar title="سوق شها (بيع واستبدال)" onBack={() => goBack()} />

      <div className="card-luxe p-5 sm:p-6 bg-gradient-to-br from-emerald-800 via-teal-800 to-slate-900 text-white border-emerald-600/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-xs font-bold">
            <Store className="w-3.5 h-3.5" />
            <span>السوق المحلي لأهالي شها</span>
          </div>
          <h1 className="font-display text-xl sm:text-2xl font-black">بيع، اشترِ، أو استبدل داخل القرية</h1>
          <p className="text-xs sm:text-sm text-emerald-100/90">
            تواصل مباشر بين البائع والمشتري بدون عمولات أو وساطة مالية.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="px-4 py-2.5 rounded-2xl bg-white text-emerald-900 hover:bg-emerald-50 font-black text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-md shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>اعرض منتجاً للبيع أو الاستبدال</span>
        </button>
      </div>

      {/* Filters */}
      <div className="card-luxe p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="ابحث عن موبايل، غسالة، دراجة، أو أي منتج..."
              className="w-full pr-10 pl-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-semibold focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div className="flex items-center gap-1.5">
            {([
              { id: 'all', label: 'الكل' },
              { id: 'sell', label: 'للبيع' },
              { id: 'swap', label: 'للاستبدال' }
            ] as const).map(m => (
              <button
                key={m.id}
                type="button"
                onClick={() => setModeFilter(m.id)}
                className={`px-3 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                  modeFilter === m.id
                    ? 'bg-emerald-700 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
          {CATEGORIES.map(c => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCatFilter(c.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 cursor-pointer ${
                catFilter === c.id
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {/* Items Grid or Empty State */}
      {filtered.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(item => (
            <div key={item.id} className="card-luxe p-4 flex flex-col justify-between gap-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/50">
                    {item.mode === 'swap' ? 'للاستبدال' : item.mode === 'both' ? 'بيع أو استبدال' : 'للبيع'}
                  </span>
                  <span className="text-[11px] font-bold text-slate-500">{CONDITIONS[item.condition]}</span>
                </div>

                <h3 className="font-display text-base font-black text-slate-900 dark:text-white">
                  {item.title}
                </h3>
                {item.description && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                    {item.description}
                  </p>
                )}

                <div className="flex items-center flex-wrap gap-2 pt-1">
                  {item.price ? (
                    <span className="inline-flex items-center gap-1 text-sm font-black text-emerald-700 dark:text-emerald-400">
                      <Tag className="w-3.5 h-3.5" />
                      {item.price.toLocaleString()} ج.م
                    </span>
                  ) : null}
                  {item.swapFor && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded-lg">
                      <Repeat className="w-3 h-3" />
                      بدل بـ: {item.swapFor}
                    </span>
                  )}
                </div>

                <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>{item.location} · {item.sellerName}</span>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
                {item.status === 'sold' ? (
                  <span className="w-full py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 text-xs font-black text-center flex items-center justify-center gap-1">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    تم البيع / الاستبدال
                  </span>
                ) : (
                  <>
                    <a
                      href={`tel:${item.sellerPhone}`}
                      className="flex-1 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black flex items-center justify-center gap-1.5"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>اتصال ({item.sellerPhone})</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => markMarketplaceSold(item.id)}
                      className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px] font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
                    >
                      تم البيع
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="card-luxe p-10 text-center space-y-3">
          <Store className="w-12 h-12 text-emerald-600/60 mx-auto" />
          <h3 className="font-display text-base font-black text-slate-900 dark:text-white">
            لا توجد منتجات معروضة حالياً في هذا التصنيف
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            لديك جهاز أو أداة منزلية تريد بيعها أو استبدالها داخل شها؟ أضف إعلانك الآن مجاناً.
          </p>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer"
          >
            + عرض منتج جديد
          </button>
        </div>
      )}

      {/* Add Item Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-950/70 backdrop-blur-sm" onClick={() => setShowModal(false)}>
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()} dir="rtl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-black">إضافة منتج للسوق</h3>
              <button type="button" onClick={() => setShowModal(false)} className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3">
              <input required value={title} onChange={e => setTitle(e.target.value)} placeholder="اسم المنتج *" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
              <div className="grid grid-cols-2 gap-2.5">
                <select value={mode} onChange={e => setMode(e.target.value as MarketplaceItem['mode'])} className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold">
                  <option value="sell">للبيع</option>
                  <option value="swap">للاستبدال</option>
                  <option value="both">بيع أو استبدال</option>
                </select>
                <select value={category} onChange={e => setCategory(e.target.value as MarketplaceItem['category'])} className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold">
                  {CATEGORIES.filter(c => c.id !== 'all').map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <select value={condition} onChange={e => setCondition(e.target.value as MarketplaceItem['condition'])} className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold">
                  {Object.entries(CONDITIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
                <input type="number" min="0" value={price} onChange={e => setPrice(e.target.value)} placeholder="السعر بالجنيه (اختياري للاستبدال)" className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
              </div>
              {mode !== 'sell' && (
                <input value={swapFor} onChange={e => setSwapFor(e.target.value)} placeholder="ترغب في الاستبدال بـ..." className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
              )}
              <textarea rows={2} value={description} onChange={e => setDescription(e.target.value)} placeholder="وصف حالة المنتج والمواصفات..." className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs" />
              <div className="grid grid-cols-2 gap-2.5">
                <input value={sellerName} onChange={e => setSellerName(e.target.value)} placeholder="اسم المعلن" className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
                <input required type="tel" value={sellerPhone} onChange={e => setSellerPhone(e.target.value)} placeholder="رقم الهاتف *" className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono" />
              </div>
              <input value={location} onChange={e => setLocation(e.target.value)} placeholder="المنطقة داخل شها" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
              <button type="submit" className="w-full py-3 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-black cursor-pointer">
                نشر الإعلان الآن
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
