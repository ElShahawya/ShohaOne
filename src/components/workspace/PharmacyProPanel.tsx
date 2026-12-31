import React, { useMemo, useState } from 'react';
import {
  Pill,
  AlertTriangle,
  Clock,
  PackageMinus,
  Search,
  Plus,
  Minus,
  MessageCircle,
  CheckCircle2,
  ShieldCheck,
  Trash2
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import {
  classifyPharmacyRadar,
  computePosTotals,
  buildWhatsAppLink,
  type PosLineCalculationInput
} from '../../utils/workspaceSpecialties';
import { matchesQuery } from '../../utils/search';
import { CustomSelect } from '../common/CustomSelect';

interface PharmacyProPanelProps {
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

interface DispenseLine extends PosLineCalculationInput {
  key: string;
  batchNo?: string;
  maxStock?: number;
}

export const PharmacyProPanel: React.FC<PharmacyProPanelProps> = ({ onShowToast }) => {
  const { workspace, checkoutPosSale } = useWorkspace();
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<DispenseLine[]>([]);
  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [rxNote, setRxNote] = useState('');
  const [paidAmount, setPaidAmount] = useState('');
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>(workspace.suppliers[0]?.id || '');

  const radar = useMemo(() => classifyPharmacyRadar(workspace.items), [workspace.items]);

  const matchedMeds = useMemo(() => {
    const q = search.trim();
    return workspace.items.filter(it => {
      if (!q) return true;
      return (
        matchesQuery(it.name, q) ||
        matchesQuery(it.variantSpec, q) ||
        matchesQuery(it.barcode, q) ||
        matchesQuery(it.batchNo, q)
      );
    });
  }, [workspace.items, search]);

  const totals = useMemo(() => {
    const paid = paidAmount.trim() === '' ? undefined : Number(paidAmount);
    return computePosTotals(cart, 0, paid);
  }, [cart, paidAmount]);

  const addMedToDispense = (itemId: string) => {
    const item = workspace.items.find(i => i.id === itemId);
    if (!item) return;
    if (item.expiryDate && Date.parse(item.expiryDate) <= Date.now()) {
      onShowToast?.(`تنبيه أمان دوائي: الصنف "${item.name}" منتهي الصلاحية (${item.expiryDate}) — لا يُصرف!`, 'error');
      return;
    }
    if (typeof item.stock === 'number' && item.stock <= 0) {
      onShowToast?.(`الصنف "${item.name}" غير متوفر بالمخزون حالياً.`, 'error');
      return;
    }
    setCart(prev => {
      const idx = prev.findIndex(l => l.itemId === item.id);
      if (idx >= 0) {
        const nextQty = prev[idx].qty + 1;
        if (typeof item.stock === 'number' && nextQty > item.stock) {
          onShowToast?.(`المتاح من "${item.name}" هو ${item.stock} فقط.`, 'info');
          return prev;
        }
        return prev.map((l, i) => (i === idx ? { ...l, qty: nextQty } : l));
      }
      return [
        ...prev,
        {
          key: item.id,
          itemId: item.id,
          name: item.name,
          qty: 1,
          unitPrice: item.price ?? 0,
          unitCost: item.costPrice ?? 0,
          batchNo: item.batchNo,
          maxStock: item.stock
        }
      ];
    });
  };

  const handleDispense = () => {
    if (cart.length === 0) return;
    const paid = paidAmount.trim() === '' ? undefined : Number(paidAmount);
    const res = checkoutPosSale({
      lines: cart,
      paidAmount: paid,
      paymentMethod: paid !== undefined && paid < totals.netTotal ? 'installment' : 'cash',
      clientName: patientName.trim() || undefined,
      clientPhone: patientPhone.trim() || undefined,
      notes: rxNote.trim() || 'صرف دوائي سري',
      recordKind: 'prescription'
    });
    if (!res) return;
    setCart([]);
    setPatientName('');
    setPatientPhone('');
    setRxNote('');
    setPaidAmount('');
    onShowToast?.(
      `تم تسجيل الصرف الدوائي (${res.totals.netTotal.toLocaleString()} ج.م) وخصم الكميات من المخزون بأمان.`,
      'success'
    );
  };

  const selectedSupplier = workspace.suppliers.find(s => s.id === selectedSupplierId) || workspace.suppliers[0];
  const supplierOptions = useMemo(
    () => workspace.suppliers.map(s => ({ value: s.id, label: `${s.name}${s.phone ? ` (${s.phone})` : ''}` })),
    [workspace.suppliers]
  );

  const reorderWhatsappLink = useMemo(() => {
    if (!selectedSupplier?.phone || radar.lowStock.length === 0) return null;
    const msg = [
      `طلب نواقص أدوية — ${workspace.businessName || 'الصيدلية'}`,
      `إلى: ${selectedSupplier.name}`,
      'الأصناف المطلوبة:',
      ...radar.lowStock.slice(0, 25).map(it => `• ${it.name}${it.variantSpec ? ` (${it.variantSpec})` : ''} — المتبقي: ${it.stock ?? 0}`),
      'يرجى تأكيد التوفر والسعر.'
    ].join('\n');
    return buildWhatsAppLink(selectedSupplier.phone, msg);
  }, [selectedSupplier, radar.lowStock, workspace.businessName]);

  return (
    <div className="space-y-4">
      {/* 4-Stage Pharmacy Expiry & Shortage Radar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="card-luxe p-3.5 border-rose-300/60 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/20">
          <div className="text-[11px] font-black text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4" /> منتهي الصلاحية
          </div>
          <div className="text-xl font-black text-rose-700 dark:text-rose-300 mt-1 tabular-nums">
            {radar.expired.length}
          </div>
          <div className="text-[10px] text-rose-600/80">محظور الصرف تلقائياً</div>
        </div>
        <div className="card-luxe p-3.5 border-amber-300/60 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20">
          <div className="text-[11px] font-black text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
            <Clock className="w-4 h-4" /> ينتهي خلال 30 يوم
          </div>
          <div className="text-xl font-black text-amber-700 dark:text-amber-300 mt-1 tabular-nums">
            {radar.expiring30.length}
          </div>
          <div className="text-[10px] text-amber-700/80">أولوية مرتجع / مراجعة</div>
        </div>
        <div className="card-luxe p-3.5 border-sky-300/60 dark:border-sky-900/60 bg-sky-50/50 dark:bg-sky-950/20">
          <div className="text-[11px] font-black text-sky-800 dark:text-sky-300 flex items-center gap-1.5">
            <Clock className="w-4 h-4" /> ينتهي خلال 90 يوم
          </div>
          <div className="text-xl font-black text-sky-700 dark:text-sky-300 mt-1 tabular-nums">
            {radar.expiring90.length}
          </div>
          <div className="text-[10px] text-sky-700/80">متابعة وقائية</div>
        </div>
        <div className="card-luxe p-3.5 border-emerald-300/60 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20">
          <div className="text-[11px] font-black text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
            <PackageMinus className="w-4 h-4" /> نواقص المخزون
          </div>
          <div className="text-xl font-black text-emerald-700 dark:text-emerald-300 mt-1 tabular-nums">
            {radar.lowStock.length}
          </div>
          <div className="text-[10px] text-emerald-700/80">جاهز لكشف النواقص</div>
        </div>
      </div>

      {/* Fast Dispensing POS + Stock Lock */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 card-luxe p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm sm:text-base font-black flex items-center gap-2">
              <Pill className="w-4 h-4 text-emerald-600" /> الصرف السريع للأدوية والروشتات
            </h3>
            <span className="text-[10.5px] font-black text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" /> معزول تماماً
            </span>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="ابحث بالاسم التجاري، المادة الفعالة، الباركود، أو رقم التشغيلة..."
              className="w-full pr-10 pl-3 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold focus:outline-none focus:border-emerald-500"
            />
          </div>

          {matchedMeds.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto pl-1">
              {matchedMeds.slice(0, 24).map(it => {
                const isExpired = Boolean(it.expiryDate && Date.parse(it.expiryDate) <= Date.now());
                const noStock = typeof it.stock === 'number' && it.stock <= 0;
                return (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => addMedToDispense(it.id)}
                    className={`p-3 rounded-2xl border text-right flex items-center justify-between gap-2 transition-all cursor-pointer ${
                      isExpired || noStock
                        ? 'bg-rose-50/50 dark:bg-rose-950/25 border-rose-300/70 dark:border-rose-800/50'
                        : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200/70 dark:border-slate-700 hover:border-emerald-500'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-black truncate">{it.name}</div>
                      <div className="text-[10.5px] text-slate-500 truncate">
                        {it.variantSpec ? `${it.variantSpec} · ` : ''}
                        {it.expiryDate ? `صلاحية: ${it.expiryDate}` : 'بدون تاريخ صلاحية'}
                      </div>
                    </div>
                    <div className="text-left shrink-0">
                      <div className="text-xs font-black text-emerald-700 dark:text-emerald-400">
                        {(it.price ?? 0).toLocaleString()} ج.م
                      </div>
                      <div className={`text-[10px] font-bold ${isExpired || noStock ? 'text-rose-600' : 'text-slate-400'}`}>
                        {isExpired ? 'منتهي!' : `مخزون: ${it.stock ?? 0}`}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="py-6 text-center text-xs text-slate-500">
              أضف الأصناف الدوائية في تبويب «الأدوية والمخزون» للبدء في الصرف السريع.
            </div>
          )}
        </div>

        {/* Dispense Cart */}
        <div className="lg:col-span-5 card-luxe p-4 sm:p-5 space-y-3">
          <h4 className="font-display text-sm font-black">سلة صرف الروشتة ({totals.itemCount})</h4>
          {cart.length > 0 ? (
            <div className="space-y-2 max-h-44 overflow-y-auto pl-1">
              {cart.map(line => (
                <div key={line.key} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0 flex-1">
                    <div className="font-black truncate">{line.name}</div>
                    <div className="text-[10.5px] text-emerald-700 dark:text-emerald-400 font-bold">
                      {(line.unitPrice * line.qty).toLocaleString()} ج.م
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setCart(prev =>
                          prev
                            .map(l => (l.key === line.key ? (l.qty > 1 ? { ...l, qty: l.qty - 1 } : null) : l))
                            .filter((x): x is DispenseLine => x !== null)
                        )
                      }
                      className="w-7 h-7 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-5 text-center font-black">{line.qty}</span>
                    <button
                      type="button"
                      onClick={() => line.itemId && addMedToDispense(line.itemId)}
                      className="w-7 h-7 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setCart(prev => prev.filter(l => l.key !== line.key))}
                      className="p-1 text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-6 text-center text-xs text-slate-400">اختر الأصناف من اليمين للصرف الفوري</div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <input
              value={patientName}
              onChange={e => setPatientName(e.target.value)}
              placeholder="اسم العميل / المريض (اختياري)"
              className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
            <input
              type="tel"
              value={patientPhone}
              onChange={e => setPatientPhone(e.target.value)}
              placeholder="الهاتف"
              className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min="0"
              value={paidAmount}
              onChange={e => setPaidAmount(e.target.value)}
              placeholder={`المدفوع (${totals.netTotal})`}
              className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-black"
            />
            <input
              value={rxNote}
              onChange={e => setRxNote(e.target.value)}
              placeholder="جرعة / ملاحظة صرف"
              className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
          </div>

          <button
            type="button"
            disabled={cart.length === 0}
            onClick={handleDispense}
            className="w-full py-2.5 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" /> تأكيد الصرف ({totals.netTotal.toLocaleString()} ج.م)
          </button>
        </div>
      </div>

      {/* Supplier Reorder Sheet */}
      {radar.lowStock.length > 0 && (
        <div className="card-luxe p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
              طلب نواقص المخزون السريع ({radar.lowStock.length} صنف)
            </div>
            <p className="text-[11px] text-slate-500">
              اختر شركة التوزيع لإرسال قائمة النواقص جاهزة عبر واتساب بضغطة واحدة
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {supplierOptions.length > 0 ? (
              <>
                <div className="w-52">
                  <CustomSelect
                    options={supplierOptions}
                    value={selectedSupplier?.id || ''}
                    onChange={setSelectedSupplierId}
                    searchable={false}
                    size="sm"
                  />
                </div>
                {reorderWhatsappLink ? (
                  <a
                    href={reorderWhatsappLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black inline-flex items-center gap-1.5"
                  >
                    <MessageCircle className="w-4 h-4" /> إرسال النواقص واتساب
                  </a>
                ) : (
                  <span className="text-[11px] text-amber-600 font-bold">أضف رقم هاتف للمورد أولاً</span>
                )}
              </>
            ) : (
              <span className="text-[11px] text-slate-500 font-bold">أضف شركة توزيع في تبويب «شركات التوزيع» لإرسال الطلبات</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
