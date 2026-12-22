import React, { useState, useMemo } from 'react';
import { Building, Plus, Search, Phone, MapPin, Maximize2, BedDouble, X } from 'lucide-react';
import { useCommunityHub, RealEstateListing } from '../context/CommunityHubContext';
import { useDirectory } from '../context/DirectoryContext';
import { matchesQuery } from '../utils/search';
import { NativeTopBar } from '../components/common/NativeTopBar';
import { CustomSelect } from '../components/common/CustomSelect';
import { goBack } from '../utils/navigation';

const PROPERTY_TYPES: { id: RealEstateListing['propertyType'] | 'all'; label: string }[] = [
  { id: 'all', label: 'الكل' },
  { id: 'apartment', label: 'شقة' },
  { id: 'house', label: 'بيت / منزل' },
  { id: 'shop', label: 'محل تجاري' },
  { id: 'land', label: 'أرض' },
  { id: 'office', label: 'مكتب / عيادة' }
];

interface RealEstatePageProps {
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const RealEstatePage: React.FC<RealEstatePageProps> = ({ onShowToast }) => {
  const { realEstateListings, addRealEstateListing } = useCommunityHub();
  const { currentUser } = useDirectory();

  const [query, setQuery] = useState('');
  const [txFilter, setTxFilter] = useState<'all' | 'sale' | 'rent'>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [showModal, setShowModal] = useState(false);

  // Form
  const [title, setTitle] = useState('');
  const [transactionType, setTransactionType] = useState<'sale' | 'rent'>('rent');
  const [propertyType, setPropertyType] = useState<RealEstateListing['propertyType']>('apartment');
  const [price, setPrice] = useState('');
  const [areaSqm, setAreaSqm] = useState('');
  const [rooms, setRooms] = useState('');
  const [location, setLocation] = useState('قرية شها');
  const [description, setDescription] = useState('');
  const [ownerName, setOwnerName] = useState(currentUser?.displayName || '');
  const [ownerPhone, setOwnerPhone] = useState('');

  const filtered = useMemo(() => {
    return realEstateListings.filter(item => {
      if (item.status === 'hidden') return false;
      if (txFilter !== 'all' && item.transactionType !== txFilter) return false;
      if (typeFilter !== 'all' && item.propertyType !== typeFilter) return false;
      if (query.trim() && !matchesQuery(item.title, query) && !matchesQuery(item.location, query) && !matchesQuery(item.description, query)) return false;
      return true;
    });
  }, [realEstateListings, txFilter, typeFilter, query]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !price || !areaSqm || !ownerPhone.trim()) return;
    addRealEstateListing({
      title: title.trim(),
      transactionType,
      propertyType,
      price: Number(price),
      areaSqm: Number(areaSqm),
      rooms: rooms ? Number(rooms) : undefined,
      location: location.trim() || 'قرية شها',
      description: description.trim(),
      ownerName: ownerName.trim() || currentUser?.displayName || 'المالك',
      ownerPhone: ownerPhone.trim()
    });
    setTitle('');
    setPrice('');
    setAreaSqm('');
    setRooms('');
    setDescription('');
    setShowModal(false);
    onShowToast?.('تم إضافة العقار بنجاح!', 'success');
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
            تصفح عقارات البيع والإيجار وتواصل مع المعلن مباشرة بدون وسطاء أو عمولات.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="px-4 py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs sm:text-sm inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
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
          <div className="flex items-center gap-1.5">
            {([
              { id: 'all', label: 'الكل' },
              { id: 'rent', label: 'إيجار' },
              { id: 'sale', label: 'تمليك / بيع' }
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
          </div>
        </div>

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
      </div>

      {filtered.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(item => (
            <div key={item.id} className="card-luxe p-4 flex flex-col justify-between gap-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-[11px] font-black px-2.5 py-0.5 rounded-full ${
                    item.transactionType === 'sale'
                      ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                      : 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
                  }`}>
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

                <div className="flex items-center gap-3 text-xs font-bold text-slate-600 dark:text-slate-300">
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
                </div>

                {item.description && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{item.description}</p>
                )}

                <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>{item.location} · {item.ownerName}</span>
                </div>
              </div>

              <a
                href={`tel:${item.ownerPhone}`}
                className="w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black flex items-center justify-center gap-1.5"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>اتصال بالمعلن ({item.ownerPhone})</span>
              </a>
            </div>
          ))}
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
            className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer"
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
              <input required value={title} onChange={e => setTitle(e.target.value)} placeholder="عنوان العقار (مثلاً: شقة 3 غرف على الشارع الرئيسي) *" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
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
              <div className="grid grid-cols-3 gap-2">
                <input required type="number" min="1" value={price} onChange={e => setPrice(e.target.value)} placeholder="السعر (ج.م) *" className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
                <input required type="number" min="1" value={areaSqm} onChange={e => setAreaSqm(e.target.value)} placeholder="المساحة م² *" className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
                <input type="number" min="0" value={rooms} onChange={e => setRooms(e.target.value)} placeholder="الغرف" className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
              </div>
              <input value={location} onChange={e => setLocation(e.target.value)} placeholder="الموقع بالتفصيل" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
              <textarea rows={2} value={description} onChange={e => setDescription(e.target.value)} placeholder="تفاصيل إضافية (الدور، التشطيب، المرافق...)" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs" />
              <div className="grid grid-cols-2 gap-2.5">
                <input value={ownerName} onChange={e => setOwnerName(e.target.value)} placeholder="اسم المعلن" className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
                <input required type="tel" value={ownerPhone} onChange={e => setOwnerPhone(e.target.value)} placeholder="رقم الهاتف *" className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono" />
              </div>
              <button type="submit" className="w-full py-3 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-black cursor-pointer">
                نشر العقار الآن
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
