import React, { useState, useEffect, useMemo } from 'react';
import {
  Store,
  Building,
  Briefcase,
  MessageSquare,
  Search,
  Eye,
  EyeOff,
  Trash2,
  CheckCircle2,
  ShieldCheck,
  RefreshCw,
  Phone,
  MapPin
} from 'lucide-react';
import { useCommunityHub } from '../../context/CommunityHubContext';
import { useDirectory } from '../../context/DirectoryContext';
import { matchesQuery } from '../../utils/search';
import { requestConfirm } from '../../lib/notify';

interface CommunityHubModerationAdminProps {
  onSuccessToast: (msg: string) => void;
}

export const CommunityHubModerationAdmin: React.FC<CommunityHubModerationAdminProps> = ({ onSuccessToast }) => {
  const {
    questions,
    updateQuestionStatus,
    toggleOfficialAnswer,
    deleteQuestion,
    marketplaceItems,
    updateMarketplaceStatus,
    deleteMarketplaceItem,
    realEstateListings,
    updateRealEstateStatus,
    deleteRealEstateListing,
    jobPosts,
    updateJobStatus,
    deleteJobPost,
    refreshAdminCommunityData
  } = useCommunityHub();
  const { logAdminAction } = useDirectory();

  const [section, setSection] = useState<'questions' | 'marketplace' | 'realestate' | 'jobs'>('questions');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'hidden' | 'closed'>('all');
  const [query, setQuery] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    void refreshAdminCommunityData();
  }, [refreshAdminCommunityData]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await refreshAdminCommunityData();
    setIsRefreshing(false);
    onSuccessToast('تم تحديث بيانات إشراف المجتمع والسوق من السحابة');
  };

  const hiddenTotal = useMemo(
    () =>
      questions.filter(q => q.status === 'hidden').length +
      marketplaceItems.filter(m => m.status === 'hidden').length +
      realEstateListings.filter(r => r.status === 'hidden').length +
      jobPosts.filter(j => j.status === 'hidden').length,
    [questions, marketplaceItems, realEstateListings, jobPosts]
  );

  const filteredQuestions = useMemo(() => {
    return questions.filter(q => {
      if (statusFilter === 'active' && q.status !== 'open') return false;
      if (statusFilter === 'closed' && q.status !== 'resolved') return false;
      if (statusFilter === 'hidden' && q.status !== 'hidden') return false;
      if (query.trim() && !matchesQuery(q.title, query) && !matchesQuery(q.details, query) && !matchesQuery(q.authorName, query)) {
        return false;
      }
      return true;
    });
  }, [questions, statusFilter, query]);

  const filteredMarketplace = useMemo(() => {
    return marketplaceItems.filter(item => {
      if (statusFilter === 'active' && item.status !== 'active') return false;
      if (statusFilter === 'closed' && item.status !== 'sold') return false;
      if (statusFilter === 'hidden' && item.status !== 'hidden') return false;
      if (query.trim() && !matchesQuery(item.title, query) && !matchesQuery(item.description, query) && !matchesQuery(item.sellerName, query)) {
        return false;
      }
      return true;
    });
  }, [marketplaceItems, statusFilter, query]);

  const filteredRealEstate = useMemo(() => {
    return realEstateListings.filter(item => {
      if (statusFilter === 'active' && item.status !== 'active') return false;
      if (statusFilter === 'closed' && item.status !== 'closed') return false;
      if (statusFilter === 'hidden' && item.status !== 'hidden') return false;
      if (query.trim() && !matchesQuery(item.title, query) && !matchesQuery(item.location, query) && !matchesQuery(item.ownerName, query)) {
        return false;
      }
      return true;
    });
  }, [realEstateListings, statusFilter, query]);

  const filteredJobs = useMemo(() => {
    return jobPosts.filter(item => {
      if (statusFilter === 'active' && item.status !== 'active') return false;
      if (statusFilter === 'closed' && item.status !== 'closed') return false;
      if (statusFilter === 'hidden' && item.status !== 'hidden') return false;
      if (query.trim() && !matchesQuery(item.title, query) && !matchesQuery(item.companyOrPerson, query) && !matchesQuery(item.requirements, query)) {
        return false;
      }
      return true;
    });
  }, [jobPosts, statusFilter, query]);

  return (
    <div className="space-y-6" dir="rtl">
      {/* Header Banner */}
      <div className="p-5 sm:p-6 rounded-3xl bg-gradient-to-l from-emerald-800 via-teal-900 to-slate-900 text-white shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-white/15 text-xs font-bold text-emerald-100">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>مركز الإشراف المجتمعي الموحّد</span>
          </div>
          <h2 className="text-lg sm:text-xl font-black">إشراف المجتمع والسوق والعقارات والوظائف</h2>
          <p className="text-xs text-emerald-100/90">
            مراجعة نقاشات «اسأل القرية»، اعتماد الإجابات الرسمية، وإخفاء أو حذف الإعلانات المخالفة مع تسجيل كل إجراء في سجل العمليات.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {hiddenTotal > 0 && (
            <span className="px-3 py-1.5 rounded-xl bg-rose-500/20 border border-rose-400/30 text-rose-100 text-xs font-black">
              {hiddenTotal} مخفي حالياً
            </span>
          )}
          <button
            type="button"
            disabled={isRefreshing}
            onClick={() => void handleRefresh()}
            className="px-3.5 py-2 rounded-2xl bg-white/15 hover:bg-white/25 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>تحديث من السحابة</span>
          </button>
        </div>
      </div>

      {/* Section Switcher */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {([
          { id: 'questions', label: 'اسأل القرية', count: questions.length, icon: MessageSquare },
          { id: 'marketplace', label: 'سوق شها', count: marketplaceItems.length, icon: Store },
          { id: 'realestate', label: 'العقارات', count: realEstateListings.length, icon: Building },
          { id: 'jobs', label: 'الوظائف', count: jobPosts.length, icon: Briefcase }
        ] as const).map(tab => {
          const Icon = tab.icon;
          const active = section === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSection(tab.id)}
              className={`p-3.5 rounded-2xl border text-right transition-all cursor-pointer flex items-center justify-between gap-2 ${
                active
                  ? 'bg-emerald-700 text-white border-emerald-600 shadow-sm'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-emerald-400'
              }`}
            >
              <span className="inline-flex items-center gap-2 text-xs sm:text-sm font-black">
                <Icon className="w-4 h-4 shrink-0" />
                <span>{tab.label}</span>
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-black ${
                  active ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search & Status Filter */}
      <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="ابحث بالعنوان أو التفاصيل أو اسم الناشر..."
            className="w-full pr-10 pl-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold focus:outline-none focus:border-emerald-500"
          />
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {([
            { id: 'all', label: 'الكل' },
            { id: 'active', label: 'نشط / مفتوح' },
            { id: 'closed', label: 'محلول / مغلق' },
            { id: 'hidden', label: 'مخفي إدارياً' }
          ] as const).map(f => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`px-3 py-2 rounded-xl text-xs font-black cursor-pointer ${
                statusFilter === f.id
                  ? 'bg-slate-900 dark:bg-emerald-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* 1. Ask the Village Moderation */}
      {section === 'questions' && (
        <div className="space-y-3">
          {filteredQuestions.length > 0 ? (
            filteredQuestions.map(q => (
              <div
                key={q.id}
                className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-black ${
                          q.status === 'hidden'
                            ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                            : q.status === 'resolved'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                        }`}
                      >
                        {q.status === 'hidden' ? 'مخفي إدارياً' : q.status === 'resolved' ? 'تمت الإجابة' : 'سؤال مفتوح'}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        بواسطة: {q.authorName} · {new Date(q.createdAt).toLocaleDateString('ar-EG')}
                      </span>
                    </div>
                    <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">{q.title}</h3>
                    {q.details && <p className="text-xs text-slate-600 dark:text-slate-300">{q.details}</p>}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {q.status !== 'hidden' && (
                      <button
                        type="button"
                        onClick={() => {
                          const next = q.status === 'resolved' ? 'open' : 'resolved';
                          updateQuestionStatus(q.id, next);
                          logAdminAction('MODERATE_VILLAGE_QUESTION', q.title, `تغيير الحالة إلى ${next}`);
                          onSuccessToast(next === 'resolved' ? 'تم تعليم السؤال كـ «تمت الإجابة»' : 'تمت إعادة فتح السؤال');
                        }}
                        className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-xs font-bold cursor-pointer inline-flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{q.status === 'resolved' ? 'إعادة فتح' : 'تمت الإجابة'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        const next = q.status === 'hidden' ? 'open' : 'hidden';
                        updateQuestionStatus(q.id, next);
                        logAdminAction('MODERATE_VILLAGE_QUESTION', q.title, next === 'hidden' ? 'إخفاء السؤال من العامة' : 'إظهار السؤال للعامة');
                        onSuccessToast(next === 'hidden' ? 'تم إخفاء السؤال من المنصة' : 'تم إظهار السؤال مجدداً');
                      }}
                      className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer inline-flex items-center gap-1"
                    >
                      {q.status === 'hidden' ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      <span>{q.status === 'hidden' ? 'إظهار' : 'إخفاء'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await requestConfirm({
                          title: 'حذف السؤال نهائياً',
                          description: `هل أنت متأكد من حذف سؤال «${q.title}» وجميع إجاباته؟`,
                          confirmLabel: 'حذف نهائي',
                          variant: 'danger'
                        });
                        if (!ok) return;
                        deleteQuestion(q.id);
                        logAdminAction('DELETE_VILLAGE_QUESTION', q.title, 'حذف سؤال من اسأل القرية');
                        onSuccessToast('تم حذف السؤال نهائياً');
                      }}
                      className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 cursor-pointer"
                      title="حذف نهائي"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {q.answers.length > 0 && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                    <span className="text-[11px] font-black text-slate-500">الإجابات ({q.answers.length}) — اضغط لاعتماد إجابة رسمية:</span>
                    {q.answers.map(ans => (
                      <div
                        key={ans.id}
                        className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-black text-slate-800 dark:text-slate-100">{ans.authorName}: </span>
                          <span className="text-slate-600 dark:text-slate-300">{ans.body}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            toggleOfficialAnswer(q.id, ans.id);
                            onSuccessToast(ans.isOfficial ? 'تم إلغاء شارة الإجابة الرسمية' : 'تم اعتماد الإجابة كإجابة رسمية موثوقة');
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-black shrink-0 cursor-pointer ${
                            ans.isOfficial
                              ? 'bg-emerald-600 text-white'
                              : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {ans.isOfficial ? '✓ إجابة رسمية' : 'اعتماد رسمي'}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))
          ) : (
            <div className="p-10 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500">
              لا توجد أسئلة مطابقة للتصفية الحالية.
            </div>
          )}
        </div>
      )}

      {/* 2. Marketplace Moderation */}
      {section === 'marketplace' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredMarketplace.length > 0 ? (
            filteredMarketplace.map(item => (
              <div
                key={item.id}
                className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-black ${
                        item.status === 'hidden'
                          ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                          : item.status === 'sold'
                          ? 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                      }`}
                    >
                      {item.status === 'hidden' ? 'مخفي إدارياً' : item.status === 'sold' ? 'مباع / مستبدل' : 'نشط'}
                    </span>
                    {item.price ? <span className="text-xs font-black text-emerald-700 dark:text-emerald-400">{item.price.toLocaleString()} ج.م</span> : null}
                  </div>
                  <h4 className="text-sm font-black text-slate-900 dark:text-white">{item.title}</h4>
                  {item.description && <p className="text-xs text-slate-500 line-clamp-2">{item.description}</p>}
                  <div className="text-[11px] text-slate-500 flex items-center gap-3 flex-wrap">
                    <span className="inline-flex items-center gap-1"><MapPin className="w-3 h-3" />{item.location} · {item.sellerName}</span>
                    <span className="inline-flex items-center gap-1 font-mono"><Phone className="w-3 h-3" />{item.sellerPhone}</span>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const next = item.status === 'hidden' ? 'active' : 'hidden';
                      updateMarketplaceStatus(item.id, next);
                      logAdminAction('MODERATE_MARKETPLACE', item.title, next === 'hidden' ? 'إخفاء إعلان سوق' : 'إظهار إعلان سوق');
                      onSuccessToast(next === 'hidden' ? 'تم إخفاء إعلان السوق' : 'تم إظهار إعلان السوق');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer inline-flex items-center gap-1"
                  >
                    {item.status === 'hidden' ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    <span>{item.status === 'hidden' ? 'إظهار' : 'إخفاء'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await requestConfirm({
                        title: 'حذف إعلان السوق',
                        description: `هل تريد حذف إعلان «${item.title}» نهائياً؟`,
                        confirmLabel: 'حذف نهائي',
                        variant: 'danger'
                      });
                      if (!ok) return;
                      deleteMarketplaceItem(item.id);
                      logAdminAction('DELETE_MARKETPLACE_ITEM', item.title, 'حذف إعلان سوق مخالف');
                      onSuccessToast('تم حذف إعلان السوق نهائياً');
                    }}
                    className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="md:col-span-2 p-10 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500">
              لا توجد إعلانات سوق مطابقة للتصفية الحالية.
            </div>
          )}
        </div>
      )}

      {/* 3. Real Estate Moderation */}
      {section === 'realestate' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredRealEstate.length > 0 ? (
            filteredRealEstate.map(item => (
              <div
                key={item.id}
                className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-black ${
                        item.status === 'hidden'
                          ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                          : item.status === 'closed'
                          ? 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                      }`}
                    >
                      {item.status === 'hidden' ? 'مخفي إدارياً' : item.status === 'closed' ? 'مغلق' : item.transactionType === 'sale' ? 'للبيع (نشط)' : 'للإيجار (نشط)'}
                    </span>
                    <span className="text-xs font-black text-emerald-700 dark:text-emerald-400">
                      {item.price.toLocaleString()} ج.م · {item.areaSqm} م²
                    </span>
                  </div>
                  <h4 className="text-sm font-black text-slate-900 dark:text-white">{item.title}</h4>
                  <div className="text-[11px] text-slate-500 flex items-center gap-3 flex-wrap">
                    <span>{item.location} · {item.ownerName}</span>
                    <span className="font-mono">{item.ownerPhone}</span>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const next = item.status === 'hidden' ? 'active' : 'hidden';
                      updateRealEstateStatus(item.id, next);
                      logAdminAction('MODERATE_REAL_ESTATE', item.title, next === 'hidden' ? 'إخفاء عقار' : 'إظهار عقار');
                      onSuccessToast(next === 'hidden' ? 'تم إخفاء إعلان العقار' : 'تم إظهار إعلان العقار');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer inline-flex items-center gap-1"
                  >
                    {item.status === 'hidden' ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    <span>{item.status === 'hidden' ? 'إظهار' : 'إخفاء'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await requestConfirm({
                        title: 'حذف العقار',
                        description: `هل تريد حذف عقار «${item.title}» نهائياً؟`,
                        confirmLabel: 'حذف نهائي',
                        variant: 'danger'
                      });
                      if (!ok) return;
                      deleteRealEstateListing(item.id);
                      logAdminAction('DELETE_REAL_ESTATE', item.title, 'حذف إعلان عقار مخالف');
                      onSuccessToast('تم حذف إعلان العقار نهائياً');
                    }}
                    className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="md:col-span-2 p-10 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500">
              لا توجد عقارات مطابقة للتصفية الحالية.
            </div>
          )}
        </div>
      )}

      {/* 4. Jobs Moderation */}
      {section === 'jobs' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredJobs.length > 0 ? (
            filteredJobs.map(item => (
              <div
                key={item.id}
                className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-black ${
                        item.status === 'hidden'
                          ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                          : item.status === 'closed'
                          ? 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                      }`}
                    >
                      {item.status === 'hidden' ? 'مخفي إدارياً' : item.status === 'closed' ? 'مغلق' : item.postType === 'hiring' ? 'فرصة عمل (نشط)' : 'باحث عن عمل (نشط)'}
                    </span>
                    {item.salaryText && <span className="text-xs font-black text-amber-700 dark:text-amber-300">{item.salaryText}</span>}
                  </div>
                  <h4 className="text-sm font-black text-slate-900 dark:text-white">{item.title}</h4>
                  <div className="text-[11px] text-slate-500 flex items-center gap-3 flex-wrap">
                    <span>{item.companyOrPerson} · {item.location}</span>
                    <span className="font-mono">{item.contactPhone}</span>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const next = item.status === 'hidden' ? 'active' : 'hidden';
                      updateJobStatus(item.id, next);
                      logAdminAction('MODERATE_JOB_POST', item.title, next === 'hidden' ? 'إخفاء إعلان وظيفة' : 'إظهار إعلان وظيفة');
                      onSuccessToast(next === 'hidden' ? 'تم إخفاء إعلان الوظيفة' : 'تم إظهار إعلان الوظيفة');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer inline-flex items-center gap-1"
                  >
                    {item.status === 'hidden' ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    <span>{item.status === 'hidden' ? 'إظهار' : 'إخفاء'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await requestConfirm({
                        title: 'حذف إعلان الوظيفة',
                        description: `هل تريد حذف إعلان «${item.title}» نهائياً؟`,
                        confirmLabel: 'حذف نهائي',
                        variant: 'danger'
                      });
                      if (!ok) return;
                      deleteJobPost(item.id);
                      logAdminAction('DELETE_JOB_POST', item.title, 'حذف إعلان وظيفة مخالف');
                      onSuccessToast('تم حذف إعلان الوظيفة نهائياً');
                    }}
                    className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="md:col-span-2 p-10 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500">
              لا توجد إعلانات وظائف مطابقة للتصفية الحالية.
            </div>
          )}
        </div>
      )}
    </div>
  );
};
