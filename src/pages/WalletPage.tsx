import React, { useState, useMemo } from 'react';
import { Wallet, Plus, Trash2, TrendingUp, TrendingDown, PiggyBank, Lock } from 'lucide-react';
import { useCommunityHub } from '../context/CommunityHubContext';
import { NativeTopBar } from '../components/common/NativeTopBar';
import { goBack } from '../utils/navigation';

const EXPENSE_CATEGORIES = ['طعام وبقالة', 'مواصلات', 'صحة وأدوية', 'فواتير ومرافق', 'تعليم ودروس', 'ادخار', 'أخرى'];

export const WalletPage: React.FC = () => {
  const { walletEntries, monthlyBudget, setMonthlyBudget, addWalletEntry, deleteWalletEntry } = useCommunityHub();

  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');

  const stats = useMemo(() => {
    const totalIncome = walletEntries.filter(e => e.type === 'income').reduce((s, e) => s + e.amount, 0);
    const totalExpenses = walletEntries.filter(e => e.type === 'expense').reduce((s, e) => s + e.amount, 0);
    const remaining = (totalIncome > 0 ? totalIncome : monthlyBudget) - totalExpenses;
    const base = totalIncome > 0 ? totalIncome : monthlyBudget;
    const spentPercent = base > 0 ? Math.min(100, Math.round((totalExpenses / base) * 100)) : 0;
    return { totalIncome, totalExpenses, remaining, spentPercent };
  }, [walletEntries, monthlyBudget]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !amount || Number(amount) <= 0) return;
    addWalletEntry({
      type,
      category: type === 'income' ? 'دخل' : category,
      title: title.trim(),
      amount: Number(amount),
      date: new Date().toISOString()
    });
    setTitle('');
    setAmount('');
  };

  return (
    <div className="space-y-5">
      <NativeTopBar title="المحفظة الشخصية وتنظيم الميزانية" onBack={() => goBack()} />

      <div className="p-3.5 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-2.5 text-xs font-bold text-slate-700 dark:text-slate-300">
        <Lock className="w-4 h-4 text-emerald-600 shrink-0" />
        <span>
          أداة خاصة لتنظيم دخلك ومصروفاتك وتوفيرك على جهازك فقط — ليست محفظة دفع إلكتروني ولا يوجد بها تحويل أموال حقيقي.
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
              className="w-28 px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-black text-center"
            />
            <span className="text-xs font-bold text-slate-500">ج.م</span>
          </div>
        </div>
        <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${stats.spentPercent > 85 ? 'bg-rose-500' : 'bg-emerald-600'}`}
            style={{ width: `${stats.spentPercent}%` }}
          />
        </div>
        <div className="text-[11px] font-bold text-slate-500 text-left">
          تم استهلاك {stats.spentPercent}% من الميزانية
        </div>
      </div>

      {/* Add Entry Form */}
      <form onSubmit={handleAdd} className="card-luxe p-4 space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => setType('expense')} className={`py-2 rounded-xl text-xs font-black cursor-pointer ${type === 'expense' ? 'bg-rose-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>تسجيل مصروف</button>
          <button type="button" onClick={() => setType('income')} className={`py-2 rounded-xl text-xs font-black cursor-pointer ${type === 'income' ? 'bg-emerald-700 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>تسجيل دخل</button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <input required value={title} onChange={e => setTitle(e.target.value)} placeholder="الوصف (مثلاً: مشتريات بقالة) *" className="sm:col-span-2 px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
          <input required type="number" min="1" value={amount} onChange={e => setAmount(e.target.value)} placeholder="المبلغ (ج.م) *" className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-black" />
          {type === 'expense' ? (
            <select value={category} onChange={e => setCategory(e.target.value)} className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold">
              {EXPENSE_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          ) : (
            <button type="submit" className="py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black inline-flex items-center justify-center gap-1 cursor-pointer">
              <Plus className="w-4 h-4" /> إضافة
            </button>
          )}
        </div>
        {type === 'expense' && (
          <button type="submit" className="w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black inline-flex items-center justify-center gap-1 cursor-pointer">
            <Plus className="w-4 h-4" /> إضافة البند للميزانية
          </button>
        )}
      </form>

      {/* Entries List */}
      <div className="card-luxe p-4 space-y-2.5">
        <h3 className="font-display text-sm font-black">سجل البنود الأخيرة</h3>
        {walletEntries.length > 0 ? (
          walletEntries.map(entry => (
            <div key={entry.id} className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70">
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">{entry.title}</p>
                <p className="text-[11px] text-slate-500">{entry.category} · {new Date(entry.date).toLocaleDateString('ar-EG')}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className={`text-sm font-black ${entry.type === 'income' ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {entry.type === 'income' ? '+' : '-'}{entry.amount.toLocaleString()} ج.م
                </span>
                <button type="button" onClick={() => deleteWalletEntry(entry.id)} className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        ) : (
          <div className="py-8 text-center text-xs text-slate-500 space-y-1">
            <Wallet className="w-10 h-10 text-slate-400 mx-auto" />
            <p>لم تسجل أي بنود دخل أو مصروفات بعد.</p>
          </div>
        )}
      </div>
    </div>
  );
};
