import React, { useMemo, useState } from 'react';
import {
  ShoppingCart,
  Search,
  Plus,
  Minus,
  Trash2,
  Printer,
  MessageCircle,
  Sparkles,
  CheckCircle2,
  Tag,
  Receipt
} from 'lucide-react';
import { useWorkspace, type WorkspaceRecord } from '../../context/WorkspaceContext';
import {
  getShopSpecialtyConfig,
  computePosTotals,
  buildWhatsAppLink,
  SHOP_SPECIALTY_LIST,
  type PosLineCalculationInput
} from '../../utils/workspaceSpecialties';
import { matchesQuery } from '../../utils/search';
import { escapeHtml } from '../../lib/security';
import { CustomSelect } from '../common/CustomSelect';

interface ShopPosCashierPanelProps {
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

interface CartLine extends PosLineCalculationInput {
  key: string;
  variantSpec?: string;
  unitLabel?: string;
  maxStock?: number;
}

const POS_PAYMENT_OPTIONS = [
  { value: 'cash', label: 'نقدي (كاش)' },
  { value: 'transfer', label: 'تحويل / إنستاباي / محفظة' },
  { value: 'installment', label: 'آجل / دفعة جزئية' }
];

const ORDER_CHANNELS = [
  { value: 'instore', label: 'صالة / داخل المحل' },
  { value: 'takeaway', label: 'تيك أواي' },
  { value: 'delivery', label: 'توصيل دليفري' }
] as const;

export const ShopPosCashierPanel: React.FC<ShopPosCashierPanelProps> = ({ onShowToast }) => {
  const { workspace, activityConfig, checkoutPosSale, updateWorkspaceMeta } = useWorkspace();
  const isShop = workspace.activityType === 'shop';
  const specialty = getShopSpecialtyConfig(workspace.shopSubType);

  const [query, setQuery] = useState('');
  const [selectedCat, setSelectedCat] = useState<string>('all');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [discount, setDiscount] = useState('');
  const [paidAmount, setPaidAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'transfer' | 'installment'>('cash');
  const [orderChannel, setOrderChannel] = useState<'instore' | 'delivery' | 'takeaway'>('instore');
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [manualName, setManualName] = useState('');
  const [manualPrice, setManualPrice] = useState('');
  const [lastCompletedRecord, setLastCompletedRecord] = useState<WorkspaceRecord | null>(null);

  const categories = useMemo(() => {
    const set = new Set<string>();
    workspace.items.forEach(it => {
      if (it.category?.trim()) set.add(it.category.trim());
    });
    return Array.from(set);
  }, [workspace.items]);

  const matchingItems = useMemo(() => {
    const q = query.trim();
    return workspace.items.filter(it => {
      if (selectedCat !== 'all' && (it.category || '').trim() !== selectedCat) return false;
      if (!q) return true;
      return (
        matchesQuery(it.name, q) ||
        matchesQuery(it.barcode, q) ||
        matchesQuery(it.variantSpec, q) ||
        matchesQuery(it.category, q)
      );
    });
  }, [workspace.items, query, selectedCat]);

  const totals = useMemo(() => {
    const paidParsed = paidAmount.trim() === '' ? undefined : Number(paidAmount);
    return computePosTotals(cart, Number(discount) || 0, paidParsed);
  }, [cart, discount, paidAmount]);

  const addCatalogItemToCart = (itemId: string) => {
    const item = workspace.items.find(i => i.id === itemId);
    if (!item) return;
    setCart(prev => {
      const idx = prev.findIndex(l => l.itemId === item.id);
      if (idx >= 0) {
        const current = prev[idx];
        const nextQty = current.qty + 1;
        if (typeof item.stock === 'number' && nextQty > item.stock) {
          onShowToast?.(`الكمية المتوفرة في المخزون من "${item.name}" هي ${item.stock} فقط.`, 'info');
          return prev;
        }
        return prev.map((l, i) => (i === idx ? { ...l, qty: nextQty } : l));
      }
      if (typeof item.stock === 'number' && item.stock <= 0) {
        onShowToast?.(`نفد مخزون "${item.name}" — يمكنك تحديث الكمية من تبويب المنتجات.`, 'error');
        return prev;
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
          variantSpec: item.variantSpec,
          unitLabel: item.unitLabel,
          maxStock: item.stock
        }
      ];
    });
  };

  const handleBarcodeEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter' || !query.trim()) return;
    e.preventDefault();
    const exact = workspace.items.find(
      it => (it.barcode || '').trim().toLowerCase() === query.trim().toLowerCase()
    );
    if (exact) {
      addCatalogItemToCart(exact.id);
      setQuery('');
      onShowToast?.(`تمت إضافة "${exact.name}" للفاتورة.`, 'success');
    } else if (matchingItems.length === 1) {
      addCatalogItemToCart(matchingItems[0].id);
      setQuery('');
    }
  };

  const addManualLine = () => {
    const clean = manualName.trim();
    const price = Number(manualPrice) || 0;
    if (!clean || price <= 0) return;
    setCart(prev => [
      ...prev,
      {
        key: `manual_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        name: clean,
        qty: 1,
        unitPrice: price
      }
    ]);
    setManualName('');
    setManualPrice('');
  };

  const updateCartQty = (key: string, delta: number) => {
    setCart(prev =>
      prev
        .map(line => {
          if (line.key !== key) return line;
          const next = line.qty + delta;
          if (next <= 0) return null;
          if (typeof line.maxStock === 'number' && next > line.maxStock) {
            onShowToast?.(`الحد الأقصى بالمخزون هو ${line.maxStock}.`, 'info');
            return line;
          }
          return { ...line, qty: next };
        })
        .filter((x): x is CartLine => x !== null)
    );
  };

  const handleCheckout = () => {
    if (cart.length === 0) return;
    const paidParsed = paidAmount.trim() === '' ? undefined : Number(paidAmount);
    const res = checkoutPosSale({
      lines: cart,
      discount: Number(discount) || 0,
      paidAmount: paidParsed,
      paymentMethod,
      orderChannel: specialty.supportsOrderChannel ? orderChannel : undefined,
      clientName: clientName.trim() || undefined,
      clientPhone: clientPhone.trim() || undefined,
      notes: notes.trim() || undefined
    });
    if (!res) return;
    setLastCompletedRecord(res.record);
    setCart([]);
    setDiscount('');
    setPaidAmount('');
    setClientName('');
    setClientPhone('');
    setNotes('');
    onShowToast?.(
      res.createdDebt
        ? `تم إصدار الفاتورة وقيد ${res.totals.paidAmount.toLocaleString()} ج.م بالخزينة و${res.totals.remainingDebt.toLocaleString()} ج.م بالآجل.`
        : `تم إصدار الفاتورة (${res.totals.netTotal.toLocaleString()} ج.م) وخصم المخزون وتقييد الخزينة بنجاح!`,
      'success'
    );
  };

  const printReceipt = (rec: WorkspaceRecord) => {
    const title = workspace.businessName || (isShop ? specialty.labelAr : activityConfig.workspaceTitleAr);
    const linesHtml = (rec.lineItems || [])
      .map(
        l =>
          `<tr><td>${escapeHtml(l.name)}</td><td style="text-align:center">${l.qty}</td><td style="text-align:left">${(
            l.qty * l.unitPrice
          ).toLocaleString()} ج.م</td></tr>`
      )
      .join('');
    const html = `<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>${escapeHtml(
      title
    )}</title><style>body{font-family:Cairo,system-ui,sans-serif;max-width:340px;margin:0 auto;padding:16px;color:#0f172a}h2{margin:0;color:#065f46;font-size:18px;text-align:center}p.sub{margin:4px 0 12px;text-align:center;font-size:11px;color:#64748b}table{width:100%;border-collapse:collapse;font-size:12px;margin:10px 0}th,td{padding:6px 4px;border-bottom:1px dashed #cbd5e1}th{text-align:right;color:#475569}.tot{font-size:15px;font-weight:900;display:flex;justify-content:space-between;margin-top:8px}.foot{margin-top:14px;text-align:center;font-size:11px;color:#475569;border-top:1px solid #e2e8f0;padding-top:8px}</style></head><body><h2>${escapeHtml(
      title
    )}</h2><p class="sub">${escapeHtml(rec.date || '')} · ${escapeHtml(rec.timeSlot || '')}${
      rec.clientName ? ` · ${escapeHtml(rec.clientName)}` : ''
    }</p><table><thead><tr><th>الصنف</th><th style="text-align:center">الكمية</th><th style="text-align:left">الإجمالي</th></tr></thead><tbody>${
      linesHtml || `<tr><td colspan="3">${escapeHtml(rec.title)}</td></tr>`
    }</tbody></table><div class="tot"><span>الإجمالي الصافي</span><span>${(rec.amount || 0).toLocaleString()} ج.م</span></div>${
      typeof rec.paidAmount === 'number' && rec.paidAmount < (rec.amount || 0)
        ? `<div style="font-size:12px;display:flex;justify-content:space-between;margin-top:4px"><span>المدفوع</span><span>${rec.paidAmount.toLocaleString()} ج.م</span></div><div style="font-size:12px;display:flex;justify-content:space-between;color:#be123c;font-weight:700"><span>المتبقي آجل</span><span>${(
            (rec.amount || 0) - rec.paidAmount
          ).toLocaleString()} ج.م</span></div>`
        : ''
    }<div class="foot">${escapeHtml(specialty.receiptFooterAr)}<br/>شها ون — شها كلها في مكان واحد</div><script>window.onload=()=>setTimeout(()=>window.print(),180);</script></body></html>`;
    const win = window.open('', '_blank', 'width=420,height=640');
    if (win) {
      win.opener = null;
      win.document.write(html);
      win.document.close();
    }
  };

  const whatsappLastReceipt = lastCompletedRecord
    ? buildWhatsAppLink(
        lastCompletedRecord.clientPhone,
        [
          `فاتورة من ${workspace.businessName || specialty.labelAr}`,
          ...(lastCompletedRecord.lineItems || []).map(
            l => `• ${l.name} ×${l.qty} = ${(l.qty * l.unitPrice).toLocaleString()} ج.م`
          ),
          `الإجمالي: ${(lastCompletedRecord.amount || 0).toLocaleString()} ج.م`,
          lastCompletedRecord.details || '',
          specialty.receiptFooterAr
        ]
          .filter(Boolean)
          .join('\n')
      )
    : null;

  return (
    <div className="space-y-4">
      {/* Shop Specialty Badge + First-Time Specialty Setup (Strictly scoped to Shop sub-types only) */}
      {isShop && !workspace.shopSubType && (
        <div className="card-luxe p-4 border-amber-300/70 dark:border-amber-700/60 bg-amber-50/60 dark:bg-amber-950/20 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-black text-amber-900 dark:text-amber-200">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <span>حدّد تخصص محلك لمرة واحدة لتخصيص الحقول والفواتير (ملابس، بقالة، إكسسوارات، إلكترونيات، مطعم...)</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SHOP_SPECIALTY_LIST.map(sp => (
              <button
                key={sp.id}
                type="button"
                onClick={() => {
                  updateWorkspaceMeta({ shopSubType: sp.id });
                  onShowToast?.(`تم تخصيص نظامك كـ "${sp.labelAr}" بنجاح!`, 'success');
                }}
                className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-amber-300/80 dark:border-amber-700/60 hover:bg-emerald-700 hover:text-white hover:border-emerald-700 text-[11px] font-black transition-all cursor-pointer"
              >
                {sp.shortLabelAr}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main POS Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left/Right: Fast Product Picker & Barcode Scanner */}
        <div className="lg:col-span-7 card-luxe p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
                <Receipt className="w-4 h-4" />
              </span>
              <div>
                <h3 className="font-display text-sm sm:text-base font-black text-slate-900 dark:text-white">
                  كاشير ونقطة البيع السريعة (POS)
                </h3>
                <p className="text-[11px] text-slate-500">
                  {isShop ? `${specialty.labelAr} · ` : ''}خصم تلقائي من المخزون وقيد فوري في الخزينة والآجل
                </p>
              </div>
            </div>
            {isShop && workspace.shopSubType && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[11px] font-black border border-emerald-200/70 dark:border-emerald-800/50">
                <Tag className="w-3 h-3" /> {specialty.shortLabelAr}
              </span>
            )}
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={handleBarcodeEnter}
              placeholder="ابحث بالاسم أو امسح الباركود واضغط Enter للإضافة الفورية..."
              className="w-full pr-10 pl-3 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold focus:outline-none focus:border-emerald-500"
            />
          </div>

          {categories.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
              <button
                type="button"
                onClick={() => setSelectedCat('all')}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-black shrink-0 cursor-pointer ${
                  selectedCat === 'all'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                الكل ({workspace.items.length})
              </button>
              {categories.map(cat => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCat(cat)}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-black shrink-0 cursor-pointer ${
                    selectedCat === cat
                      ? 'bg-emerald-700 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}

          {matchingItems.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-72 overflow-y-auto pl-1">
              {matchingItems.slice(0, 30).map(it => {
                const outOfStock = typeof it.stock === 'number' && it.stock <= 0;
                return (
                  <button
                    key={it.id}
                    type="button"
                    disabled={outOfStock}
                    onClick={() => addCatalogItemToCart(it.id)}
                    className={`p-3 rounded-2xl border text-right transition-all flex items-center justify-between gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                      outOfStock
                        ? 'bg-rose-50/40 dark:bg-rose-950/20 border-rose-200/70 dark:border-rose-900/40'
                        : 'bg-slate-50/80 dark:bg-slate-800/60 border-slate-200/70 dark:border-slate-700/70 hover:border-emerald-500 active:scale-[0.98]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-black text-slate-900 dark:text-white truncate">{it.name}</div>
                      <div className="text-[10.5px] text-slate-500 truncate mt-0.5">
                        {it.variantSpec || it.category || (it.barcode ? `#${it.barcode}` : 'جاهز للبيع')}
                      </div>
                    </div>
                    <div className="text-left shrink-0">
                      <div className="text-xs font-black text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {(it.price ?? 0).toLocaleString()} ج.م
                      </div>
                      {typeof it.stock === 'number' && (
                        <div className={`text-[10px] font-bold ${outOfStock ? 'text-rose-600' : 'text-slate-400'}`}>
                          متبقي: {it.stock} {it.unitLabel || ''}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-dashed border-slate-200 dark:border-slate-700 text-center text-xs text-slate-500">
              {workspace.items.length === 0
                ? 'أضف منتجاتك في تبويب «المنتجات والمخزون» أو أضف صنفاً سريعاً بالأسفل لإصدار أول فاتورة.'
                : 'لا توجد أصناف مطابقة لبحثك.'}
            </div>
          )}

          {/* Quick Manual Item Entry for Ad-Hoc Sales */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2">
            <input
              value={manualName}
              onChange={e => setManualName(e.target.value)}
              placeholder="إضافة بند سريع للفاتورة (غير مسجل بالمخزون)..."
              className="flex-1 min-w-[160px] px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            />
            <input
              type="number"
              min="1"
              value={manualPrice}
              onChange={e => setManualPrice(e.target.value)}
              placeholder="السعر"
              className="w-24 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-black"
            />
            <button
              type="button"
              onClick={addManualLine}
              className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-emerald-700 text-white text-xs font-black inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> إضافة
            </button>
          </div>
        </div>

        {/* Cart & Checkout Summary */}
        <div className="lg:col-span-5 card-luxe p-4 sm:p-5 flex flex-col justify-between gap-3.5">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-display text-sm font-black flex items-center gap-2">
                <ShoppingCart className="w-4 h-4 text-emerald-600" />
                <span>سلة الفاتورة ({totals.itemCount})</span>
              </h4>
              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCart([])}
                  className="text-[11px] font-bold text-rose-500 hover:underline cursor-pointer"
                >
                  تفريغ السلة
                </button>
              )}
            </div>

            {specialty.supportsOrderChannel && (
              <div className="grid grid-cols-3 gap-1.5">
                {ORDER_CHANNELS.map(ch => (
                  <button
                    key={ch.value}
                    type="button"
                    onClick={() => setOrderChannel(ch.value)}
                    className={`py-1.5 rounded-xl text-[11px] font-black cursor-pointer ${
                      orderChannel === ch.value
                        ? 'bg-emerald-700 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {ch.label}
                  </button>
                ))}
              </div>
            )}

            {cart.length > 0 ? (
              <div className="space-y-2 max-h-52 overflow-y-auto pl-1">
                {cart.map(line => (
                  <div
                    key={line.key}
                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-black truncate">{line.name}</div>
                      <div className="text-[10.5px] text-slate-500 tabular-nums">
                        {line.unitPrice.toLocaleString()} × {line.qty} ={' '}
                        <strong className="text-emerald-700 dark:text-emerald-400">
                          {(line.unitPrice * line.qty).toLocaleString()} ج.م
                        </strong>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => updateCartQty(line.key, -1)}
                        className="w-7 h-7 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-6 text-center font-black tabular-nums">{line.qty}</span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(line.key, 1)}
                        className="w-7 h-7 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setCart(prev => prev.filter(l => l.key !== line.key))}
                        className="p-1.5 text-rose-500 cursor-pointer"
                        aria-label="حذف"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center text-xs text-slate-400">
                اضغط على أي صنف لإضافته إلى الفاتورة الفورية
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <input
                value={clientName}
                onChange={e => setClientName(e.target.value)}
                placeholder="اسم العميل (اختياري)"
                className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
              <input
                type="tel"
                value={clientPhone}
                onChange={e => setClientPhone(e.target.value)}
                placeholder="واتساب العميل"
                className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min="0"
                value={discount}
                onChange={e => setDiscount(e.target.value)}
                placeholder="خصم (ج.م)"
                className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
              />
              <input
                type="number"
                min="0"
                value={paidAmount}
                onChange={e => setPaidAmount(e.target.value)}
                placeholder={`المدفوع (${totals.netTotal})`}
                className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-black"
              />
            </div>

            <CustomSelect
              options={POS_PAYMENT_OPTIONS}
              value={paymentMethod}
              onChange={v => setPaymentMethod(v as 'cash' | 'transfer' | 'installment')}
              searchable={false}
              size="sm"
            />
            <input
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="ملاحظة على الفاتورة (اختياري)"
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
          </div>

          <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 font-bold">الصافي المستحق</span>
              <span className="text-lg font-black text-emerald-700 dark:text-emerald-400 tabular-nums">
                {totals.netTotal.toLocaleString()} ج.م
              </span>
            </div>
            {totals.remainingDebt > 0 && (
              <div className="flex items-center justify-between text-[11px] font-black text-rose-600">
                <span>سيُسجل متبقي آجل تلقائياً:</span>
                <span className="tabular-nums">{totals.remainingDebt.toLocaleString()} ج.م</span>
              </div>
            )}
            <button
              type="button"
              disabled={cart.length === 0}
              onClick={handleCheckout}
              className="w-full py-3 rounded-2xl bg-gradient-to-l from-emerald-700 to-teal-600 hover:from-emerald-800 hover:to-teal-700 text-white text-xs font-black shadow-md disabled:opacity-50 cursor-pointer transition-all"
            >
              اعتماد الفاتورة وخصم المخزون ({totals.netTotal.toLocaleString()} ج.م)
            </button>

            {lastCompletedRecord && (
              <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800/50 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-black text-emerald-800 dark:text-emerald-200 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> آخر فاتورة جاهزة
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => printReceipt(lastCompletedRecord)}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 font-black inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Printer className="w-3 h-3" /> طباعة
                  </button>
                  {whatsappLastReceipt && (
                    <a
                      href={whatsappLastReceipt}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white font-black inline-flex items-center gap-1"
                    >
                      <MessageCircle className="w-3 h-3" /> واتساب
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
