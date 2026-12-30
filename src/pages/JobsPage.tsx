import React, { useState, useMemo } from 'react';
import {
  Briefcase,
  Plus,
  Search,
  Phone,
  MapPin,
  Clock,
  UserCheck,
  Building2,
  X,
  MessageCircle,
  Copy,
  Trash2,
  CheckCircle2
} from 'lucide-react';
import { useCommunityHub, JobPost } from '../context/CommunityHubContext';
import { useDirectory } from '../context/DirectoryContext';
import { matchesQuery } from '../utils/search';
import { NativeTopBar } from '../components/common/NativeTopBar';
import { CustomSelect } from '../components/common/CustomSelect';
import { goBack } from '../utils/navigation';
import { notify, requestConfirm } from '../lib/notify';

const WORK_TYPES: Record<JobPost['workType'], string> = {
  full_time: 'دوام كامل',
  part_time: 'دوام جزئي',
  freelance: 'عمل حر',
  daily: 'باليومية'
};

function toEgyptWhatsapp(phone: string, text: string): string {
  const digits = phone.replace(/[^0-9]/g, '');
  const intl = digits.startsWith('20') ? digits : digits.startsWith('0') ? `20${digits.slice(1)}` : `20${digits}`;
  return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`;
}

interface JobsPageProps {
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const JobsPage: React.FC<JobsPageProps> = ({ onShowToast }) => {
  const { jobPosts, addJobPost, updateJobStatus, deleteJobPost } = useCommunityHub();
  const { currentUser, isAdmin } = useDirectory();

  const [activeTab, setActiveTab] = useState<'hiring' | 'seeking'>('hiring');
  const [workTypeFilter, setWorkTypeFilter] = useState<'all' | JobPost['workType']>('all');
  const [query, setQuery] = useState('');
  const [showModal, setShowModal] = useState(false);

  // Form
  const [postType, setPostType] = useState<'hiring' | 'seeking'>('hiring');
  const [title, setTitle] = useState('');
  const [companyOrPerson, setCompanyOrPerson] = useState(currentUser?.displayName || '');
  const [workType, setWorkType] = useState<JobPost['workType']>('full_time');
  const [location, setLocation] = useState('قرية شها / المنصورة');
  const [salaryText, setSalaryText] = useState('');
  const [requirements, setRequirements] = useState('');
  const [contactPhone, setContactPhone] = useState('');

  const toast = (msg: string, type: 'success' | 'error' | 'info' = 'success') => {
    if (onShowToast) onShowToast(msg, type);
    else notify(msg, type);
  };

  const canManageJob = (job: JobPost): boolean => {
    if (isAdmin) return true;
    if (currentUser?.uid && job.posterId) return job.posterId === currentUser.uid;
    return !job.posterId;
  };

  const filtered = useMemo(() => {
    return jobPosts
      .filter(j => {
        if (j.status === 'hidden') return false;
        if (j.status === 'closed' && !canManageJob(j)) return false;
        if (j.postType !== activeTab) return false;
        if (workTypeFilter !== 'all' && j.workType !== workTypeFilter) return false;
        if (
          query.trim() &&
          !matchesQuery(j.title, query) &&
          !matchesQuery(j.companyOrPerson, query) &&
          !matchesQuery(j.requirements, query) &&
          !matchesQuery(j.location, query)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [jobPosts, activeTab, workTypeFilter, query, currentUser?.uid, isAdmin]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !contactPhone.trim()) {
      notify('يرجى كتابة المسمى الوظيفي ورقم الهاتف للتواصل', 'warning');
      return;
    }
    addJobPost({
      postType,
      title: title.trim(),
      companyOrPerson: companyOrPerson.trim() || currentUser?.displayName || 'معلن من شها',
      workType,
      location: location.trim() || 'شها',
      salaryText: salaryText.trim() || undefined,
      requirements: requirements.trim(),
      contactPhone: contactPhone.trim(),
      posterId: currentUser?.uid
    });
    setTitle('');
    setSalaryText('');
    setRequirements('');
    setShowModal(false);
    setActiveTab(postType);
    toast(postType === 'hiring' ? 'تم نشر فرصة العمل بنجاح!' : 'تم نشر طلب البحث عن عمل بنجاح!', 'success');
  };

  const handleCloseJob = async (job: JobPost) => {
    const ok = await requestConfirm({
      title: 'إغلاق إعلان الوظيفة',
      description: `هل اكتمل التعيين أو ترغب في إغلاق إعلان «${job.title}»؟`,
      confirmLabel: 'إغلاق الإعلان',
      variant: 'warning'
    });
    if (!ok) return;
    updateJobStatus(job.id, 'closed');
    toast('تم تحديث حالة الإعلان إلى: مغلق', 'info');
  };

  const handleDeleteJob = async (job: JobPost) => {
    const ok = await requestConfirm({
      title: 'حذف الإعلان',
      description: `هل تريد حذف إعلان «${job.title}» نهائياً؟`,
      confirmLabel: 'حذف',
      variant: 'danger'
    });
    if (!ok) return;
    deleteJobPost(job.id);
    toast('تم حذف إعلان الوظيفة بنجاح', 'info');
  };

  return (
    <div className="space-y-5">
      <NativeTopBar title="وظائف وفرص عمل شها" onBack={() => goBack()} />

      <div className="card-luxe p-5 sm:p-6 bg-gradient-to-br from-sky-900 via-slate-900 to-emerald-950 text-white border-sky-700/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-xs font-bold">
            <Briefcase className="w-3.5 h-3.5" />
            <span>بوابة التوظيف المحلية</span>
          </div>
          <h1 className="font-display text-xl sm:text-2xl font-black">فرص عمل وباحثون عن عمل في شها والمنصورة</h1>
          <p className="text-xs sm:text-sm text-sky-100/90">
            اربط أصحاب المحلات والشركات بأبناء القرية الباحثين عن عمل مباشرة عبر الهاتف أو واتساب مجاناً.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setPostType(activeTab);
            setShowModal(true);
          }}
          className="px-4 py-2.5 rounded-2xl bg-white text-slate-900 hover:bg-sky-50 font-black text-xs sm:text-sm inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer liquid-press"
        >
          <Plus className="w-4 h-4" />
          <span>أعلن عن وظيفة أو قدّم مهاراتك</span>
        </button>
      </div>

      {/* Dual Tabs + Search + Work Type Pills */}
      <div className="card-luxe p-4 space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('hiring')}
              className={`px-4 py-2.5 rounded-xl text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                activeTab === 'hiring'
                  ? 'bg-emerald-700 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Building2 className="w-4 h-4" />
              <span>فرص عمل متاحة</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('seeking')}
              className={`px-4 py-2.5 rounded-xl text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                activeTab === 'seeking'
                  ? 'bg-emerald-700 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              <UserCheck className="w-4 h-4" />
              <span>باحثون عن عمل</span>
            </button>
          </div>

          <div className="relative flex-1 sm:max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="ابحث بالمسمى الوظيفي أو المهارة..."
              className="w-full pr-10 pl-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
          <button
            type="button"
            onClick={() => setWorkTypeFilter('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 cursor-pointer ${
              workTypeFilter === 'all'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            كل أنظمة العمل
          </button>
          {(Object.entries(WORK_TYPES) as [JobPost['workType'], string][]).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setWorkTypeFilter(key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 cursor-pointer ${
                workTypeFilter === key
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map(job => {
            const ownerOrAdmin = canManageJob(job);
            return (
              <div key={job.id} className="card-luxe p-5 flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                      {WORK_TYPES[job.workType]}
                    </span>
                    {job.salaryText && (
                      <span className="text-xs font-black text-amber-700 dark:text-amber-300">{job.salaryText}</span>
                    )}
                  </div>
                  <h3 className="font-display text-base font-black text-slate-900 dark:text-white">{job.title}</h3>
                  <p className="text-xs font-bold text-slate-600 dark:text-slate-300">{job.companyOrPerson}</p>
                  {job.requirements && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{job.requirements}</p>
                  )}
                  <div className="flex items-center gap-3 text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                      {job.location}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      {new Date(job.createdAt).toLocaleDateString('ar-EG')}
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  {job.status === 'closed' ? (
                    <div className="flex items-center gap-2">
                      <span className="flex-1 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 text-xs font-black text-center flex items-center justify-center gap-1">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        مكتمل / مغلق
                      </span>
                      {ownerOrAdmin && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteJob(job)}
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
                          href={`tel:${job.contactPhone}`}
                          className="flex-1 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black flex items-center justify-center gap-1.5 liquid-press"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>اتصال</span>
                        </a>
                        <a
                          href={toEgyptWhatsapp(
                            job.contactPhone,
                            job.postType === 'hiring'
                              ? `السلام عليكم، أتقدم لوظيفة «${job.title}» المعلنة على منصة شها ون.`
                              : `السلام عليكم، تواصلت معك بخصوص ملفك الوظيفي «${job.title}» على منصة شها ون.`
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
                            navigator.clipboard?.writeText(job.contactPhone);
                            toast(`تم نسخ الرقم (${job.contactPhone})`, 'success');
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
                            onClick={() => void handleCloseJob(job)}
                            className="flex-1 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/50 text-[11px] font-black cursor-pointer"
                          >
                            {job.postType === 'hiring' ? 'تحديد كـ «اكتمل التعيين»' : 'إغلاق الطلب'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteJob(job)}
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
          <Briefcase className="w-12 h-12 text-sky-600/60 mx-auto" />
          <h3 className="font-display text-base font-black">
            {activeTab === 'hiring' ? 'لا توجد وظائف معلنة حالياً' : 'لا توجد ملفات باحثين عن عمل حالياً'}
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {activeTab === 'hiring'
              ? 'هل تبحث عن موظف أو عامل لمحلك أو عيادتك في شها؟ انشر الفرصة الآن.'
              : 'أضف خبراتك ومهاراتك ليصل إليك أصحاب الأعمال في شها والمنصورة.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setPostType(activeTab);
              setShowModal(true);
            }}
            className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer liquid-press"
          >
            + إضافة إعلان
          </button>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-950/70 backdrop-blur-sm" onClick={() => setShowModal(false)}>
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()} dir="rtl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-black">إضافة إعلان وظائف</h3>
              <button type="button" onClick={() => setShowModal(false)} className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setPostType('hiring')} className={`py-2 rounded-xl text-xs font-black cursor-pointer ${postType === 'hiring' ? 'bg-emerald-700 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>أعرض وظيفة</button>
                <button type="button" onClick={() => setPostType('seeking')} className={`py-2 rounded-xl text-xs font-black cursor-pointer ${postType === 'seeking' ? 'bg-emerald-700 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>أبحث عن عمل</button>
              </div>
              <input required value={title} onChange={e => setTitle(e.target.value)} placeholder="المسمى الوظيفي *" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold focus:outline-none focus:border-emerald-500" />
              <div className="grid grid-cols-2 gap-2.5">
                <input value={companyOrPerson} onChange={e => setCompanyOrPerson(e.target.value)} placeholder={postType === 'hiring' ? 'اسم المحل / الجهة' : 'اسمك'} className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold focus:outline-none focus:border-emerald-500" />
                <CustomSelect
                  options={Object.entries(WORK_TYPES).map(([k, v]) => ({ value: k, label: v }))}
                  value={workType}
                  onChange={v => setWorkType(v as JobPost['workType'])}
                  searchable={false}
                  size="sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <input value={location} onChange={e => setLocation(e.target.value)} placeholder="مكان العمل" className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold focus:outline-none focus:border-emerald-500" />
                <input value={salaryText} onChange={e => setSalaryText(e.target.value)} placeholder="الراتب (اختياري)" className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold focus:outline-none focus:border-emerald-500" />
              </div>
              <textarea rows={2} value={requirements} onChange={e => setRequirements(e.target.value)} placeholder={postType === 'hiring' ? 'المتطلبات ومواعيد العمل...' : 'الخبرات والمهارات...'} className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-emerald-500" />
              <input required type="tel" value={contactPhone} onChange={e => setContactPhone(e.target.value)} placeholder="رقم الهاتف للتواصل *" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono focus:outline-none focus:border-emerald-500" />
              <button type="submit" className="w-full py-3 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-black cursor-pointer liquid-press">
                نشر الآن
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
