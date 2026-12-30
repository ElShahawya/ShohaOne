import React, { useState, useMemo } from 'react';
import {
  Wallet,
  Plus,
  Trash2,
  TrendingUp,
  TrendingDown,
  PiggyBank,
  Lock,
  PieChart,
  Search,
  Download,
  ShieldCheck
} from 'lucide-react';
import { useCommunityHub } from '../context/CommunityHubContext';
import { NativeTopBar } from '../components/common/NativeTopBar';
import { CustomSelect } from '../components/common/CustomSelect';
import { goBack } from '../utils/navigation';
import { notify, requestConfirm } from '../lib/notify';
import { matchesQuery } from '../utils/search';

const EXPENSE_CATEGORIES = [
  'طعام وبقالة',
  'مواصلات',
  'صحة وأدوية',
  'فواتير ومرافق',
  'تعليم ودروس',
  'ادخار',
  'أخرى'
];

const CATEGORY_BAR_COLORS: Record<string, string> = {
  'طعام وبقالة': 'bg-emerald-600',
  'مواصلات': 'bg-sky-600',
  'صحة وأدوية': 'bg-rose-500',
  'فواتير ومرافق': 'bg-amber-500',
  'تعليم ودروس': 'bg-indigo-500',
  'ادخار': 'bg-teal-600',
  'أخرى': 'bg-slate-500'
};

export const WalletPage: React.FC = () => {
  const { walletEntries, monthlyBudget, setMonthlyBudget, addWalletEntry, deleteWalletEntry } = useCommunityHub();

  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'expense' | 'income'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const stats = useMemo(() => {
    const totalIncome = walletEntries.filter(e => e.type === 'income').reduce((s, e) => s + e.amount, 0);
    const totalExpenses = walletEntries.filter(e => e.type === 'expense').reduce((s, e) => s + e.amount, 0);
    const base = totalIncome > 0 ? totalIncome : monthlyBudget;
    const remaining = base - totalExpenses;
    const spentPercent = base > 0 ? Math.min(100, Math.round((totalExpenses / base) * 100)) : 0;

    // Category breakdown for expenses
    const byCatMap = new Map<string, { amount: number; count: number }>();
    for (const entry of walletEntries) {
      if (entry.type !== 'expense') continue;
      const cur = byCatMap.get(entry.category) || { amount: 0, count: 0 };
      cur.amount += entry.amount;
      cur.count += 1;
      byCatMap.set(entry.category, cur);
    }
    const categoryBreakdown = Array.from(byCatMap.entries())
      .map(([cat, data]) => ({
        category: cat,
        amount: data.amount,
        count: data.count,
        percent: totalExpenses > 0 ? Math.round((data.amount / totalExpenses) * 100) : 0
      }))
      .sort((a, b) => b.amount - a.amount);

    return { totalIncome, totalExpenses, remaining, spentPercent, categoryBreakdown };
  }, [walletEntries, monthlyBudget]);

  const filteredEntries = useMemo(() => {
    return walletEntries.filter(entry => {
      if (filterType !== 'all' && entry.type !== filterType) return false;
      if (searchQuery.trim() && !matchesQuery(entry.title, searchQuery) && !matchesQuery(entry.category, searchQuery)) {
        return false;
      }
      return true;
    });
  }, [walletEntries, filterType, searchQuery]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !amount || Number(amount) <= 0) {
      notify('يرجى إدخال وصف البند والمبلغ بشكل صحيح', 'warning');
      return;
    }
    addWalletEntry({
      type,
      category: type === 'income' ? 'دخل' : category,
      title: title.trim(),
      amount: Math.round(Number(amount) * 100) / 100,
      date: new Date().toISOString()
    });
    setTitle('');
    setAmount('');
    notify(type === 'income' ? 'تم تسجيل بند الدخل بنجاح' : 'تم تسجيل المصروف في ميزانيتك', 'success');
  };

  const handleDeleteEntry = async (id: string, entryTitle: string) => {
    const ok = await requestConfirm({
      title: 'حذف البند من الميزانية',
      description: `هل تريد حذف البند «${entryTitle}» من سجل ميزانيتك الشخصية؟`,
      confirmLabel: 'حذف',
      variant: 'danger'
    });
    if (!ok) return;
    deleteWalletEntry(id);
    notify('تم حذف البند من السجل', 'info');
  };

  const handleExportCsv = () => {
    if (walletEntries.length === 0) {
      notify('لا توجد بنود مسجلة لتصديرها حالياً', 'warning');
      return;
    }
    const headers = ['التاريخ', 'النوع', 'التصنيف', 'الوصف', 'المبلغ (ج.م)'];
    const rows = walletEntries.map(e => [
      new Date(e.date).toLocaleDateString('ar-EG'),
      e.type === 'income' ? 'دخل' : 'مصروف',
      e.category,
      `"${e.title.replace(/"/g, '""')}"`,
      String(e.amount)
    ]);
    const csv = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `shaha-personal-budget-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    notify('تم تصدير سجل الميزانية بصيغة CSV متوافقة مع Excel', 'success');
  };

  return (
    <div className="space-y-5">
      <NativeTopBar title="المحفظة الشخصية وتنظيم الميزانية" onBack={() => goBack()} />

      <div className="p-3.5 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/35 border border-emerald-200/80 dark:border-emerald-800/50 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5 text-xs font-bold text-emerald-950 dark:text-emerald-200">
          <Lock className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>
            أداة خاصة ومشفرة على جهازك لتنظيم دخلك ومصروفاتك وتوفيرك — ليست محفظة دفع إلكتروني ولا يوجد بها تحويل أموال حقيقي.
          </span>
        </div>
        <span className="inline-flex items-center gap-1 text-[10px] font-black px-2.5 py-1 rounded-full bg-emerald-700/10 text-emerald-800 dark:text-emerald-300 border border-emerald-600/20">
          <ShieldCheck className="w-3.5 h-3.5" />
          مشفرة محلياً
        </span>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="card-luxe p-4 space-y-1">
          <div className="text-xs font-bold text-slate-500 flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4 text-emerald-600" />
            <span>إجمالي الدخل المسجل</span>
          </div>
          <div className="text-xl font-black text-emerald-700 dark:text-emerald-400">
            {stats.totalIncome.toLocaleString()} ج.م
          </div>
        </div>
        <div className="card-luxe p-4 space-y-1">
          <div className="text-xs font-bold text-slate-500 flex items-center gap-1.5">
            <TrendingDown className="w-4 h-4 text-rose-600" />
            <span>إجمالي المصروفات</span>
          </div>
          <div className="text-xl font-black text-rose-600">
            {stats.totalExpenses.toLocaleString()} ج.م
          </div>
        </div>
        <div className="card-luxe p-4 space-y-1">
          <div className="text-xs font-bold text-slate-500 flex items-center gap-1.5">
            <PiggyBank className="w-4 h-4 text-amber-600" />
            <span>المتبقي / التوفير</span>
          </div>
          <div className={`text-xl font-black ${stats.remaining >= 0 ? 'text-slate-900 dark:text-white' : 'text-rose-600'}`}>
            {stats.remaining.toLocaleString()} ج.م
          </div>
        </div>
      </div>

      {/* Monthly Budget Bar */}
      <div className="card-luxe p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-black text-slate-700 dark:text-slate-200">الميزانية الشهرية المستهدفة</span>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min="0"
              value={monthlyBudget}
              onChange={e => setMonthlyBudget(Math.max(0, Number(e.target.value) || 0))}
              className="w-28 px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-black text-center focus:outline-none focus:border-emerald-500"
            />
            <span className="text-xs font-bold text-slate-500">ج.م</span>
          </div>
        </div>
        <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              stats.spentPercent > 85 ? 'bg-rose-500' : stats.spentPercent > 65 ? 'bg-amber-500' : 'bg-emerald-600'
            }`}
            style={{ width: `${stats.spentPercent}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
          <span>{stats.spentPercent > 85 ? 'تنبيه: اقتربت من سقف الميزانية المحددة' : 'وضع الميزانية متوازن'}</span>
          <span>تم استهلاك {stats.spentPercent}%</span>
        </div>
      </div>

      {/* Add Entry Form */}
      <form onSubmit={handleAdd} className="card-luxe p-4 space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setType('expense')}
            className={`py-2.5 rounded-xl text-xs font-black cursor-pointer transition-all liquid-press ${
              type === 'expense' ? 'bg-rose-600 text-white shadow-xs' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            تسجيل مصروف
          </button>
          <button
            type="button"
            onClick={() => setType('income')}
            className={`py-2.5 rounded-xl text-xs font-black cursor-pointer transition-all liquid-press ${
              type === 'income' ? 'bg-emerald-700 text-white shadow-xs' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            تسجيل دخل
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <input
            required
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder={type === 'income' ? 'مصدر الدخل (مثلاً: راتب شهري) *' : 'الوصف (مثلاً: مشتريات بقالة) *'}
            className="sm:col-span-2 px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold focus:outline-none focus:border-emerald-500"
          />
          <input
            required
            type="number"
            min="1"
            step="any"
            value={amount}
            onChange={e => setAmount(e.target.value)}
            placeholder="المبلغ (ج.م) *"
            className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-black focus:outline-none focus:border-emerald-500"
          />
          {type === 'expense' ? (
            <CustomSelect
              options={EXPENSE_CATEGORIES.map(c => ({ value: c, label: c }))}
              value={category}
              onChange={setCategory}
              searchable={false}
              size="sm"
            />
          ) : (
            <button
              type="submit"
              className="py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black inline-flex items-center justify-center gap-1 cursor-pointer liquid-press"
            >
              <Plus className="w-4 h-4" /> إضافة الدخل
            </button>
          )}
        </div>
        {type === 'expense' && (
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black inline-flex items-center justify-center gap-1 cursor-pointer liquid-press"
          >
            <Plus className="w-4 h-4" /> إضافة البند للميزانية
          </button>
        )}
      </form>

      {/* Visual Category Breakdown */}
      {stats.categoryBreakdown.length > 0 && (
        <div className="card-luxe p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-black flex items-center gap-2 text-slate-900 dark:text-white">
              <PieChart className="w-4 h-4 text-emerald-600" />
              <span>تقسيم المصروفات حسب البنود</span>
            </h3>
            <span className="text-[11px] font-bold text-slate-500">
              {stats.categoryBreakdown.length} تصنيفات نشطة
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {stats.categoryBreakdown.map(item => (
              <div
                key={item.category}
                className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 space-y-1.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-black text-slate-800 dark:text-slate-100">
                    {item.category} <span className="text-[10px] font-bold text-slate-400">({item.count})</span>
                  </span>
                  <span className="font-black text-slate-900 dark:text-white">
                    {item.amount.toLocaleString()} ج.م ({item.percent}%)
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-200/80 dark:bg-slate-700 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${CATEGORY_BAR_COLORS[item.category] || 'bg-emerald-600'}`}
                    style={{ width: `${Math.max(4, item.percent)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Entries List + Filter + CSV Export */}
      <div className="card-luxe p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <h3 className="font-display text-sm font-black text-slate-900 dark:text-white">
            سجل البنود ({filteredEntries.length})
          </h3>
          {walletEntries.length > 0 && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/60 text-[11px] font-black inline-flex items-center gap-1.5 cursor-pointer liquid-press"
            >
              <Download className="w-3.5 h-3.5" />
              <span>تصدير CSV</span>
            </button>
          )}
        </div>

        {walletEntries.length > 0 && (
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="ابحث في بنود الدخل والمصروفات..."
                className="w-full pr-8 pl-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div className="flex items-center gap-1.5">
              {([
                { id: 'all', label: 'الكل' },
                { id: 'expense', label: 'المصروفات' },
                { id: 'income', label: 'الدخل' }
              ] as const).map(f => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilterType(f.id)}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-black cursor-pointer ${
                    filterType === f.id
                      ? 'bg-emerald-700 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {filteredEntries.length > 0 ? (
          <div className="space-y-2">
            {filteredEntries.map(entry => (
              <div
                key={entry.id}
                className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/50 dark:border-slate-700/40"
              >
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">{entry.title}</p>
                  <p className="text-[11px] text-slate-500">
                    {entry.category} · {new Date(entry.date).toLocaleDateString('ar-EG')}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className={`text-sm font-black ${entry.type === 'income' ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {entry.type === 'income' ? '+' : '-'}{entry.amount.toLocaleString()} ج.م
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleDeleteEntry(entry.id, entry.title)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer transition-colors"
                    title="حذف البند"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="py-8 text-center text-xs text-slate-500 space-y-1.5">
            <Wallet className="w-10 h-10 text-slate-400 mx-auto" />
            <p className="font-bold">
              {walletEntries.length === 0
                ? 'لم تسجل أي بنود دخل أو مصروفات بعد.'
                : 'لا توجد بنود تطابق البحث أو التصفية الحالية.'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
