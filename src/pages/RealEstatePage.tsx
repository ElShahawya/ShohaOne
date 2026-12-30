import React, { useState, useMemo } from 'react';
import {
  Building,
  Plus,
  Search,
  Phone,
  MapPin,
  Maximize2,
  BedDouble,
  X,
  MessageCircle,
  Copy,
  Trash2,
  CheckCircle2,
  Layers,
  Image as ImageIcon
} from 'lucide-react';
import { useCommunityHub, RealEstateListing } from '../context/CommunityHubContext';
import { useDirectory } from '../context/DirectoryContext';
import { matchesQuery } from '../utils/search';
import { NativeTopBar } from '../components/common/NativeTopBar';
import { CustomSelect } from '../components/common/CustomSelect';
import { goBack } from '../utils/navigation';
import { notify, requestConfirm } from '../lib/notify';
import { sanitizeExternalUrl } from '../utils/clientCrypto';

const PROPERTY_TYPES: { id: RealEstateListing['propertyType'] | 'all'; label: string }[] = [
  { id: 'all', label: 'الكل' },
  { id: 'apartment', label: 'شقة' },
  { id: 'house', label: 'بيت / منزل' },
  { id: 'shop', label: 'محل تجاري' },
  { id: 'land', label: 'أرض' },
  { id: 'office', label: 'مكتب / عيادة' }
];

function toEgyptWhatsapp(phone: string, text: string): string {
  const digits = phone.replace(/[^0-9]/g, '');
  const intl = digits.startsWith('20') ? digits : digits.startsWith('0') ? `20${digits.slice(1)}` : `20${digits}`;
  return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`;
}

interface RealEstatePageProps {
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const RealEstatePage: React.FC<RealEstatePageProps> = ({ onShowToast }) => {
  const { realEstateListings, addRealEstateListing, updateRealEstateStatus, deleteRealEstateListing } = useCommunityHub();
  const { currentUser, isAdmin } = useDirectory();

  const [query, setQuery] = useState('');
  const [txFilter, setTxFilter] = useState<'all' | 'sale' | 'rent' | 'mine'>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [minRooms, setMinRooms] = useState<number>(0);
  const [sortBy, setSortBy] = useState<'newest' | 'price_asc' | 'area_desc'>('newest');
  const [showModal, setShowModal] = useState(false);

  // Form
  const [title, setTitle] = useState('');
  const [transactionType, setTransactionType] = useState<'sale' | 'rent'>('rent');
  const [propertyType, setPropertyType] = useState<RealEstateListing['propertyType']>('apartment');
  const [price, setPrice] = useState('');
  const [areaSqm, setAreaSqm] = useState('');
  const [rooms, setRooms] = useState('');
  const [floor, setFloor] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [location, setLocation] = useState('قرية شها');
  const [description, setDescription] = useState('');
  const [ownerName, setOwnerName] = useState(currentUser?.displayName || '');
  const [ownerPhone, setOwnerPhone] = useState('');

  const toast = (msg: string, type: 'success' | 'error' | 'info' = 'success') => {
    if (onShowToast) onShowToast(msg, type);
    else notify(msg, type);
  };

  const canManageItem = (item: RealEstateListing): boolean => {
    if (isAdmin) return true;
    if (currentUser?.uid && item.ownerId) return item.ownerId === currentUser.uid;
    return !item.ownerId;
  };

  const filtered = useMemo(() => {
    const list = realEstateListings.filter(item => {
      if (item.status === 'hidden') return false;
      if (item.status === 'closed' && !canManageItem(item)) return false;
      if (txFilter === 'sale' && item.transactionType !== 'sale') return false;
      if (txFilter === 'rent' && item.transactionType !== 'rent') return false;
      if (txFilter === 'mine' && (!currentUser?.uid || item.ownerId !== currentUser.uid)) return false;
      if (typeFilter !== 'all' && item.propertyType !== typeFilter) return false;
      if (minRooms > 0 && (item.rooms || 0) < minRooms) return false;
      if (
        query.trim() &&
        !matchesQuery(item.title, query) &&
        !matchesQuery(item.location, query) &&
        !matchesQuery(item.description, query)
      ) {
        return false;
      }
      return true;
    });

    if (sortBy === 'price_asc') return [...list].sort((a, b) => a.price - b.price);
    if (sortBy === 'area_desc') return [...list].sort((a, b) => b.areaSqm - a.areaSqm);
    return [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [realEstateListings, txFilter, typeFilter, minRooms, sortBy, query, currentUser?.uid, isAdmin]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !price || !areaSqm || !ownerPhone.trim()) {
      notify('يرجى إدخال عنوان العقار والسعر والمساحة ورقم الهاتف', 'warning');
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

    addRealEstateListing({
      title: title.trim(),
      transactionType,
      propertyType,
      price: Math.max(0, Number(price)),
      areaSqm: Math.max(1, Number(areaSqm)),
      rooms: rooms ? Math.max(0, Number(rooms)) : undefined,
      floor: floor.trim() || undefined,
      imageUrl: safeImg,
      location: location.trim() || 'قرية شها',
      description: description.trim(),
      ownerName: ownerName.trim() || currentUser?.displayName || 'المالك',
      ownerPhone: ownerPhone.trim(),
      ownerId: currentUser?.uid
    });
    setTitle('');
    setPrice('');
    setAreaSqm('');
    setRooms('');
    setFloor('');
    setImageUrl('');
    setDescription('');
    setShowModal(false);
    toast('تم إضافة العقار بنجاح!', 'success');
  };

  const handleCloseListing = async (item: RealEstateListing) => {
    const ok = await requestConfirm({
      title: 'إغلاق إعلان العقار',
      description: `هل تم ${item.transactionType === 'sale' ? 'بيع' : 'تأجير'} «${item.title}» وتريد إغلاق الإعلان؟`,
      confirmLabel: 'تأكيد الإغلاق',
      variant: 'warning'
    });
    if (!ok) return;
    updateRealEstateStatus(item.id, 'closed');
    toast('تم تحديث حالة العقار إلى: مغلق', 'info');
  };

  const handleDelete = async (item: RealEstateListing) => {
    const ok = await requestConfirm({
      title: 'حذف العقار',
      description: `هل تريد حذف عقار «${item.title}» نهائياً؟`,
      confirmLabel: 'حذف',
      variant: 'danger'
    });
    if (!ok) return;
    deleteRealEstateListing(item.id);
    toast('تم حذف العقار بنجاح', 'info');
  };

  return (
    <div className="space-y-5">
      <NativeTopBar title="عقارات شها (بيع وإيجار)" onBack={() => goBack()} />

      <div className="card-luxe p-5 sm:p-6 bg-gradient-to-br from-slate-900 via-emerald-950 to-slate-900 text-white border-emerald-700/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-xs font-bold">
            <Building className="w-3.5 h-3.5" />
            <span>دليل العقارات المحلي</span>
          </div>
          <h1 className="font-display text-xl sm:text-2xl font-black">شقق، بيوت، محلات، وأراضي في شها</h1>
          <p className="text-xs sm:text-sm text-emerald-100/90">
            تصفح عقارات البيع والإيجار وتواصل مع المعلن مباشرة عبر الهاتف أو واتساب بدون وسطاء أو عمولات.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="px-4 py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs sm:text-sm inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer liquid-press"
        >
          <Plus className="w-4 h-4" />
          <span>أضف عقاراً للبيع أو الإيجار</span>
        </button>
      </div>

      <div className="card-luxe p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="ابحث بالمنطقة، نوع العقار، أو الوصف..."
              className="w-full pr-10 pl-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-semibold focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {([
              { id: 'all', label: 'الكل' },
              { id: 'rent', label: 'إيجار' },
              { id: 'sale', label: 'تمليك / بيع' },
              ...(currentUser?.uid ? ([{ id: 'mine', label: 'عقاراتي' }] as const) : [])
            ] as const).map(t => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTxFilter(t.id)}
                className={`px-3 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                  txFilter === t.id
                    ? 'bg-emerald-700 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {t.label}
              </button>
            ))}
            <div className="w-36">
              <CustomSelect
                options={[
                  { value: 'newest', label: 'الأحدث أولاً' },
                  { value: 'price_asc', label: 'الأقل سعراً' },
                  { value: 'area_desc', label: 'الأكبر مساحة' }
                ]}
                value={sortBy}
                onChange={v => setSortBy(v as 'newest' | 'price_asc' | 'area_desc')}
                searchable={false}
                size="sm"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
            {PROPERTY_TYPES.map(pt => (
              <button
                key={pt.id}
                type="button"
                onClick={() => setTypeFilter(pt.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 cursor-pointer ${
                  typeFilter === pt.id
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {pt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            {[
              { val: 0, label: 'أي غرف' },
              { val: 2, label: '+2 غرف' },
              { val: 3, label: '+3 غرف' }
            ].map(r => (
              <button
                key={r.val}
                type="button"
                onClick={() => setMinRooms(r.val)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-black cursor-pointer ${
                  minRooms === r.val
                    ? 'bg-emerald-700/15 text-emerald-800 dark:text-emerald-300 border border-emerald-600/30'
                    : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {filtered.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(item => {
            const safeImg = sanitizeExternalUrl(item.imageUrl);
            const ownerOrAdmin = canManageItem(item);
            return (
              <div key={item.id} className="card-luxe p-4 flex flex-col justify-between gap-3 overflow-hidden">
                <div className="space-y-2">
                  {safeImg && safeImg.startsWith('http') && (
                    <div className="w-full h-40 rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-800">
                      <img src={safeImg} alt={item.title} loading="lazy" className="w-full h-full object-cover" />
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[11px] font-black px-2.5 py-0.5 rounded-full ${
                        item.transactionType === 'sale'
                          ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                          : 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
                      }`}
                    >
                      {item.transactionType === 'sale' ? 'للبيع' : 'للإيجار'}
                    </span>
                    <span className="text-[11px] font-bold text-slate-500">
                      {PROPERTY_TYPES.find(p => p.id === item.propertyType)?.label}
                    </span>
                  </div>

                  <h3 className="font-display text-base font-black text-slate-900 dark:text-white">{item.title}</h3>
                  <div className="text-base font-black text-emerald-700 dark:text-emerald-400">
                    {item.price.toLocaleString()} ج.م {item.transactionType === 'rent' ? '/ شهرياً' : ''}
                  </div>

                  <div className="flex items-center flex-wrap gap-3 text-xs font-bold text-slate-600 dark:text-slate-300">
                    <span className="inline-flex items-center gap-1">
                      <Maximize2 className="w-3.5 h-3.5 text-emerald-600" />
                      {item.areaSqm} م²
                    </span>
                    {item.rooms ? (
                      <span className="inline-flex items-center gap-1">
                        <BedDouble className="w-3.5 h-3.5 text-emerald-600" />
                        {item.rooms} غرف
                      </span>
                    ) : null}
                    {item.floor ? (
                      <span className="inline-flex items-center gap-1">
                        <Layers className="w-3.5 h-3.5 text-emerald-600" />
                        {item.floor}
                      </span>
                    ) : null}
                  </div>

                  {item.description && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{item.description}</p>
                  )}

                  <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span className="truncate">{item.location} · {item.ownerName}</span>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  {item.status === 'closed' ? (
                    <div className="flex items-center gap-2">
                      <span className="flex-1 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 text-xs font-black text-center flex items-center justify-center gap-1">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        {item.transactionType === 'sale' ? 'تم البيع' : 'تم التأجير'}
                      </span>
                      {ownerOrAdmin && (
                        <button
                          type="button"
                          onClick={() => void handleDelete(item)}
                          className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-1.5">
                        <a
                          href={`tel:${item.ownerPhone}`}
                          className="flex-1 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black flex items-center justify-center gap-1.5 liquid-press"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>اتصال</span>
                        </a>
                        <a
                          href={toEgyptWhatsapp(
                            item.ownerPhone,
                            `السلام عليكم، أستفسر عن عقار «${item.title}» المعروض على منصة شها ون.`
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
                            navigator.clipboard?.writeText(item.ownerPhone);
                            toast(`تم نسخ الرقم (${item.ownerPhone})`, 'success');
                          }}
                          className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 cursor-pointer"
                          title="نسخ رقم المعلن"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {ownerOrAdmin && (
                        <div className="flex items-center justify-between gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => void handleCloseListing(item)}
                            className="flex-1 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/50 text-[11px] font-black cursor-pointer"
                          >
                            {item.transactionType === 'sale' ? 'تحديد كـ «تم البيع»' : 'تحديد كـ «تم التأجير»'}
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
          <Building className="w-12 h-12 text-emerald-600/60 mx-auto" />
          <h3 className="font-display text-base font-black">لا توجد عقارات مسجلة حالياً بهذا البحث</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            أضف شقة أو بيت أو محل أو أرض للبيع أو الإيجار في شها لتصل لأهالي القرية مباشرة.
          </p>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer liquid-press"
          >
            + إضافة عقار
          </button>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-950/70 backdrop-blur-sm" onClick={() => setShowModal(false)}>
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()} dir="rtl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-black">إضافة عقار في شها</h3>
              <button type="button" onClick={() => setShowModal(false)} className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3">
              <input required value={title} onChange={e => setTitle(e.target.value)} placeholder="عنوان العقار (مثلاً: شقة 3 غرف على الشارع الرئيسي) *" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold focus:outline-none focus:border-emerald-500" />
              <div className="grid grid-cols-2 gap-2.5">
                <CustomSelect
                  options={[
                    { value: 'rent', label: 'للإيجار' },
                    { value: 'sale', label: 'للبيع / تمليك' }
                  ]}
                  value={transactionType}
                  onChange={v => setTransactionType(v as 'sale' | 'rent')}
                  searchable={false}
                  size="sm"
                />
                <CustomSelect
                  options={PROPERTY_TYPES.filter(p => p.id !== 'all').map(p => ({ value: p.id, label: p.label }))}
                  value={propertyType}
                  onChange={v => setPropertyType(v as RealEstateListing['propertyType'])}
                  searchable={false}
                  size="sm"
                />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <input required type="number" min="1" value={price} onChange={e => setPrice(e.target.value)} placeholder="السعر (ج.م) *" className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold focus:outline-none focus:border-emerald-500" />
                <input required type="number" min="1" value={areaSqm} onChange={e => setAreaSqm(e.target.value)} placeholder="المساحة م² *" className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold focus:outline-none focus:border-emerald-500" />
                <input type="number" min="0" value={rooms} onChange={e => setRooms(e.target.value)} placeholder="الغرف" className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold focus:outline-none focus:border-emerald-500" />
                <input value={floor} onChange={e => setFloor(e.target.value)} placeholder="الدور / الطابق" className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold focus:outline-none focus:border-emerald-500" />
              </div>
              <input value={location} onChange={e => setLocation(e.target.value)} placeholder="الموقع بالتفصيل" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold focus:outline-none focus:border-emerald-500" />
              <div className="relative">
                <ImageIcon className="w-3.5 h-3.5 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="url"
                  value={imageUrl}
                  onChange={e => setImageUrl(e.target.value)}
                  placeholder="رابط صورة العقار https://... (اختياري)"
                  className="w-full pr-9 pl-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono focus:outline-none focus:border-emerald-500"
                />
              </div>
              <textarea rows={2} value={description} onChange={e => setDescription(e.target.value)} placeholder="تفاصيل إضافية (التشطيب، المرافق...)" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-emerald-500" />
              <div className="grid grid-cols-2 gap-2.5">
                <input value={ownerName} onChange={e => setOwnerName(e.target.value)} placeholder="اسم المعلن" className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold focus:outline-none focus:border-emerald-500" />
                <input required type="tel" value={ownerPhone} onChange={e => setOwnerPhone(e.target.value)} placeholder="رقم الهاتف *" className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono focus:outline-none focus:border-emerald-500" />
              </div>
              <button type="submit" className="w-full py-3 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-black cursor-pointer liquid-press">
                نشر العقار الآن
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
