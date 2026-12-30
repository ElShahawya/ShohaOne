import React, { useState, useMemo } from 'react';
import {
  Store,
  Plus,
  Search,
  Repeat,
  Phone,
  MapPin,
  Tag,
  CheckCircle2,
  X,
  MessageCircle,
  Copy,
  Trash2,
  Image as ImageIcon
} from 'lucide-react';
import { useCommunityHub, MarketplaceItem } from '../context/CommunityHubContext';
import { useDirectory } from '../context/DirectoryContext';
import { matchesQuery } from '../utils/search';
import { NativeTopBar } from '../components/common/NativeTopBar';
import { CustomSelect } from '../components/common/CustomSelect';
import { goBack } from '../utils/navigation';
import { notify, requestConfirm } from '../lib/notify';
import { sanitizeExternalUrl } from '../utils/clientCrypto';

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

function toEgyptWhatsapp(phone: string, text: string): string {
  const digits = phone.replace(/[^0-9]/g, '');
  const intl = digits.startsWith('20') ? digits : digits.startsWith('0') ? `20${digits.slice(1)}` : `20${digits}`;
  return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`;
}

interface MarketplacePageProps {
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const MarketplacePage: React.FC<MarketplacePageProps> = ({ onShowToast }) => {
  const { marketplaceItems, addMarketplaceItem, markMarketplaceSold, deleteMarketplaceItem } = useCommunityHub();
  const { currentUser, isAdmin } = useDirectory();

  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState<string>('all');
  const [modeFilter, setModeFilter] = useState<'all' | 'sell' | 'swap' | 'mine'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'price_asc' | 'price_desc'>('newest');
  const [showModal, setShowModal] = useState(false);

  // Form
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [mode, setMode] = useState<MarketplaceItem['mode']>('sell');
  const [category, setCategory] = useState<MarketplaceItem['category']>('electronics');
  const [condition, setCondition] = useState<MarketplaceItem['condition']>('good');
  const [price, setPrice] = useState('');
  const [swapFor, setSwapFor] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [location, setLocation] = useState('قرية شها');
  const [sellerName, setSellerName] = useState(currentUser?.displayName || '');
  const [sellerPhone, setSellerPhone] = useState('');

  const toast = (msg: string, type: 'success' | 'error' | 'info' = 'success') => {
    if (onShowToast) onShowToast(msg, type);
    else notify(msg, type);
  };

  const canManageItem = (item: MarketplaceItem): boolean => {
    if (isAdmin) return true;
    if (currentUser?.uid && item.sellerId) return item.sellerId === currentUser.uid;
    return !item.sellerId;
  };

  const filtered = useMemo(() => {
    const list = marketplaceItems.filter(item => {
      if (item.status === 'hidden') return false;
      if (item.status === 'sold' && !canManageItem(item)) return false;
      if (catFilter !== 'all' && item.category !== catFilter) return false;
      if (modeFilter === 'sell' && item.mode === 'swap') return false;
      if (modeFilter === 'swap' && item.mode === 'sell') return false;
      if (modeFilter === 'mine') {
        if (!currentUser?.uid || item.sellerId !== currentUser.uid) return false;
      }
      if (
        query.trim() &&
        !matchesQuery(item.title, query) &&
        !matchesQuery(item.description, query) &&
        !matchesQuery(item.location, query) &&
        !(item.swapFor && matchesQuery(item.swapFor, query))
      ) {
        return false;
      }
      return true;
    });

    if (sortBy === 'price_asc') {
      return [...list].sort((a, b) => (a.price ?? Number.MAX_SAFE_INTEGER) - (b.price ?? Number.MAX_SAFE_INTEGER));
    }
    if (sortBy === 'price_desc') {
      return [...list].sort((a, b) => (b.price ?? 0) - (a.price ?? 0));
    }
    return [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [marketplaceItems, catFilter, modeFilter, query, sortBy, currentUser?.uid, isAdmin]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !sellerPhone.trim()) {
      notify('يرجى كتابة اسم المنتج ورقم الهاتف للتواصل', 'warning');
      return;
    }
    let safeImg: string | undefined;
    if (imageUrl.trim()) {
      const checked = sanitizeExternalUrl(imageUrl.trim());
      if (!checked || !checked.startsWith('http') || checked.length > 950) {
        notify('رابط الصورة غير صالح — يرجى إدخال رابط يبدأ بـ https:// أو تركه فارغاً', 'warning');
        return;
      }
      safeImg = checked;
    }

    addMarketplaceItem({
      title: title.trim(),
      description: description.trim(),
      mode,
      category,
      condition,
      price: price ? Math.max(0, Number(price)) : undefined,
      swapFor: swapFor.trim() || undefined,
      imageUrl: safeImg,
      location: location.trim() || 'قرية شها',
      sellerName: sellerName.trim() || currentUser?.displayName || 'أحد أهالي شها',
      sellerPhone: sellerPhone.trim(),
      sellerId: currentUser?.uid
    });
    setTitle('');
    setDescription('');
    setPrice('');
    setSwapFor('');
    setImageUrl('');
    setShowModal(false);
    toast('تم نشر إعلانك في سوق شها بنجاح!', 'success');
  };

  const handleMarkSold = async (item: MarketplaceItem) => {
    const ok = await requestConfirm({
      title: 'تأكيد إتمام البيع أو الاستبدال',
      description: `هل تم بيع أو استبدال «${item.title}» وتريد إغلاق الإعلان؟`,
      confirmLabel: 'نعم، تم البيع',
      variant: 'warning'
    });
    if (!ok) return;
    markMarketplaceSold(item.id);
    toast('تم تحديث حالة الإعلان إلى: تم البيع / الاستبدال', 'info');
  };

  const handleDelete = async (item: MarketplaceItem) => {
    const ok = await requestConfirm({
      title: 'حذف الإعلان',
      description: `هل تريد حذف إعلان «${item.title}» نهائياً؟`,
      confirmLabel: 'حذف',
      variant: 'danger'
    });
    if (!ok) return;
    deleteMarketplaceItem(item.id);
    toast('تم حذف الإعلان بنجاح', 'info');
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
            تواصل مباشر بين البائع والمشتري عبر الهاتف أو واتساب بدون عمولات أو وساطة مالية.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="px-4 py-2.5 rounded-2xl bg-white text-emerald-900 hover:bg-emerald-50 font-black text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-md shrink-0 cursor-pointer liquid-press"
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
          <div className="flex items-center gap-1.5 flex-wrap">
            {([
              { id: 'all', label: 'الكل' },
              { id: 'sell', label: 'للبيع' },
              { id: 'swap', label: 'للاستبدال' },
              ...(currentUser?.uid ? ([{ id: 'mine', label: 'إعلاناتي' }] as const) : [])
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
            <div className="w-36">
              <CustomSelect
                options={[
                  { value: 'newest', label: 'الأحدث أولاً' },
                  { value: 'price_asc', label: 'الأقل سعراً' },
                  { value: 'price_desc', label: 'الأعلى سعراً' }
                ]}
                value={sortBy}
                onChange={v => setSortBy(v as 'newest' | 'price_asc' | 'price_desc')}
                searchable={false}
                size="sm"
              />
            </div>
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
          {filtered.map(item => {
            const safeImg = sanitizeExternalUrl(item.imageUrl);
            const ownerOrAdmin = canManageItem(item);
            return (
              <div key={item.id} className="card-luxe p-4 flex flex-col justify-between gap-3 overflow-hidden">
                <div className="space-y-2.5">
                  {safeImg && safeImg.startsWith('http') && (
                    <div className="w-full h-40 rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-800">
                      <img
                        src={safeImg}
                        alt={item.title}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}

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
                    <span className="truncate">{item.location} · {item.sellerName}</span>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  {item.status === 'sold' ? (
                    <div className="flex items-center gap-2">
                      <span className="flex-1 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 text-xs font-black text-center flex items-center justify-center gap-1">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        تم البيع / الاستبدال
                      </span>
                      {ownerOrAdmin && (
                        <button
                          type="button"
                          onClick={() => void handleDelete(item)}
                          className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 cursor-pointer"
                          title="حذف الإعلان"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-1.5">
                        <a
                          href={`tel:${item.sellerPhone}`}
                          className="flex-1 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black flex items-center justify-center gap-1.5 liquid-press"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>اتصال</span>
                        </a>
                        <a
                          href={toEgyptWhatsapp(
                            item.sellerPhone,
                            `السلام عليكم، تواصلت معك بخصوص إعلانك «${item.title}» على سوق شها ون.`
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-black flex items-center justify-center gap-1.5 liquid-press"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>واتساب</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(item.sellerPhone);
                            toast(`تم نسخ الرقم (${item.sellerPhone})`, 'success');
                          }}
                          className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 cursor-pointer"
                          title="نسخ رقم الهاتف"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {ownerOrAdmin && (
                        <div className="flex items-center justify-between gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => void handleMarkSold(item)}
                            className="flex-1 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/50 text-[11px] font-black cursor-pointer"
                          >
                            تحديد كـ «تم البيع»
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(item)}
                            className="px-2.5 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>حذف</span>
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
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
            className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer liquid-press"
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
              <input required value={title} onChange={e => setTitle(e.target.value)} placeholder="اسم المنتج *" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold focus:outline-none focus:border-emerald-500" />
              <div className="grid grid-cols-2 gap-2.5">
                <CustomSelect
                  options={[
                    { value: 'sell', label: 'للبيع' },
                    { value: 'swap', label: 'للاستبدال' },
                    { value: 'both', label: 'بيع أو استبدال' }
                  ]}
                  value={mode}
                  onChange={v => setMode(v as MarketplaceItem['mode'])}
                  searchable={false}
                  size="sm"
                />
                <CustomSelect
                  options={CATEGORIES.filter(c => c.id !== 'all').map(c => ({ value: c.id, label: c.label }))}
                  value={category}
                  onChange={v => setCategory(v as MarketplaceItem['category'])}
                  searchable={false}
                  size="sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <CustomSelect
                  options={Object.entries(CONDITIONS).map(([k, v]) => ({ value: k, label: v }))}
                  value={condition}
                  onChange={v => setCondition(v as MarketplaceItem['condition'])}
                  searchable={false}
                  size="sm"
                />
                <input type="number" min="0" value={price} onChange={e => setPrice(e.target.value)} placeholder="السعر بالجنيه (اختياري للاستبدال)" className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold focus:outline-none focus:border-emerald-500" />
              </div>
              {mode !== 'sell' && (
                <input value={swapFor} onChange={e => setSwapFor(e.target.value)} placeholder="ترغب في الاستبدال بـ..." className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold focus:outline-none focus:border-emerald-500" />
              )}
              <textarea rows={2} value={description} onChange={e => setDescription(e.target.value)} placeholder="وصف حالة المنتج والمواصفات..." className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-emerald-500" />
              <div className="relative">
                <ImageIcon className="w-3.5 h-3.5 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="url"
                  value={imageUrl}
                  onChange={e => setImageUrl(e.target.value)}
                  placeholder="رابط صورة المنتج https://... (اختياري)"
                  className="w-full pr-9 pl-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <input value={sellerName} onChange={e => setSellerName(e.target.value)} placeholder="اسم المعلن" className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold focus:outline-none focus:border-emerald-500" />
                <input required type="tel" value={sellerPhone} onChange={e => setSellerPhone(e.target.value)} placeholder="رقم الهاتف *" className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono focus:outline-none focus:border-emerald-500" />
              </div>
              <input value={location} onChange={e => setLocation(e.target.value)} placeholder="المنطقة داخل شها" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold focus:outline-none focus:border-emerald-500" />
              <button type="submit" className="w-full py-3 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-black cursor-pointer liquid-press">
                نشر الإعلان الآن
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
