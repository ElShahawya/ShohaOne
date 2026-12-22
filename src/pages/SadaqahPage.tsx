import React, { useMemo, useState } from 'react';
import {
  Heart,
  Search,
  Plus,
  Share2,
  BookOpen,
  Sparkles,
  HandHeart,
  Flag,
  Users,
  Calendar,
  Upload,
  X,
  CheckCircle2,
  Clock,
  RotateCcw,
  ShieldCheck,
  AlertTriangle,
  Copy,
  Check
} from 'lucide-react';
import { NativeTopBar } from '../components/common/NativeTopBar';
import { CustomSelect } from '../components/common/CustomSelect';
import { useDirectory } from '../context/DirectoryContext';
import {
  useSadaqah,
  SadaqahMemorial,
  SadaqahReportReason
} from '../context/SadaqahContext';
import {
  AUTHENTIC_DECEASED_DUAS,
  AUTHENTIC_ADHKAR,
  QURAN_PASSAGES,
  CHARITY_DEED_PRESETS
} from '../data/sadaqahContent';
import { matchesQuery } from '../utils/search';
import { optimizeProfileImage } from '../utils/imageOptimizer';
import { goBack, navigateTo } from '../utils/navigation';

interface SadaqahPageProps {
  initialMemorialId?: string;
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const REPORT_REASON_OPTIONS: { value: SadaqahReportReason; label: string }[] = [
  { value: 'duplicate', label: 'تكرار صفحة لنفس المتوفى' },
  { value: 'inaccurate', label: 'معلومات أو تواريخ غير دقيقة' },
  { value: 'privacy', label: 'طلب خصوصية من الأسرة (إزالة صورة أو بيانات)' },
  { value: 'offensive', label: 'محتوى غير لائق أو مخالف' }
];

export const SadaqahPage: React.FC<SadaqahPageProps> = ({ initialMemorialId, onShowToast }) => {
  const { currentUser, isAdmin } = useDirectory();
  const {
    memorials,
    entries,
    findPotentialDuplicates,
    createMemorial,
    addAuthorizedContributor,
    addSadaqahEntry,
    submitSadaqahReport
  } = useSadaqah();

  const [selectedMemorialId, setSelectedMemorialId] = useState<string | null>(initialMemorialId || null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);

  // Add memorial form state
  const [fullName, setFullName] = useState('');
  const [relationNote, setRelationNote] = useState('');
  const [deathDate, setDeathDate] = useState('');
  const [bio, setBio] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [allowFamilyContributions, setAllowFamilyContributions] = useState(true);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [isSubmittingMemorial, setIsSubmittingMemorial] = useState(false);

  // Memorial detail interactive state
  const [detailTab, setDetailTab] = useState<'dua' | 'tasbeeh' | 'quran' | 'charity'>('dua');
  const [customDuaText, setCustomDuaText] = useState('');
  const [contributorDisplayName, setContributorDisplayName] = useState('');
  const [shareAsAnonymous, setShareAsAnonymous] = useState(true);

  // Quiet optional Tasbeeh counter state
  const [selectedDhikrId, setSelectedDhikrId] = useState(AUTHENTIC_ADHKAR[0].id);
  const [tasbeehCount, setTasbeehCount] = useState(0);

  // Quran reading state
  const [selectedPassageId, setSelectedPassageId] = useState(QURAN_PASSAGES[0].id);
  const [quranNote, setQuranNote] = useState('');

  // Charity deed state
  const [charityText, setCharityText] = useState('');

  // Contributors & Report modals
  const [showContributorBox, setShowContributorBox] = useState(false);
  const [newContributorEmail, setNewContributorEmail] = useState('');
  const [showReportBox, setShowReportBox] = useState(false);
  const [reportReason, setReportReason] = useState<SadaqahReportReason>('inaccurate');
  const [reportDetails, setReportDetails] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  const visibleMemorials = useMemo(() => {
    const uid = currentUser?.uid || '';
    const q = searchQuery.trim();
    return memorials.filter(m => {
      const canSee =
        m.status === 'approved' ||
        isAdmin ||
        (uid && m.createdByUid === uid);
      if (!canSee) return false;
      if (!q) return true;
      return (
        matchesQuery(m.fullName, q) ||
        matchesQuery(m.relationNote, q) ||
        matchesQuery(m.bio, q)
      );
    });
  }, [memorials, currentUser, isAdmin, searchQuery]);

  const activeMemorial: SadaqahMemorial | null = useMemo(() => {
    const id = selectedMemorialId || initialMemorialId;
    if (!id) return null;
    return memorials.find(m => m.id === id) || null;
  }, [selectedMemorialId, initialMemorialId, memorials]);

  const memorialEntries = useMemo(() => {
    if (!activeMemorial) return [];
    return entries.filter(e => e.memorialId === activeMemorial.id && e.status === 'approved');
  }, [entries, activeMemorial]);

  const potentialDuplicates = useMemo(
    () => (showAddForm && fullName.trim().length >= 3 ? findPotentialDuplicates(fullName) : []),
    [showAddForm, fullName, findPotentialDuplicates]
  );

  const canManageMemorial = useMemo(() => {
    if (!activeMemorial) return false;
    if (isAdmin) return true;
    if (currentUser?.uid && activeMemorial.createdByUid === currentUser.uid) return true;
    return false;
  }, [activeMemorial, isAdmin, currentUser]);

  const handleOpenMemorial = (id: string) => {
    setSelectedMemorialId(id);
    navigateTo({ page: 'sadaqah', memorialId: id });
  };

  const handleBackToDirectory = () => {
    setSelectedMemorialId(null);
    navigateTo({ page: 'sadaqah' });
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingPhoto(true);
    try {
      const optimized = await optimizeProfileImage(file, 'avatar');
      setPhotoUrl(optimized.dataUrl);
      onShowToast?.('تم تجهيز الصورة بنجاح', 'success');
    } catch (err) {
      onShowToast?.(err instanceof Error ? err.message : 'تعذر معالجة الصورة', 'error');
    } finally {
      setIsUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleCreateMemorial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    setIsSubmittingMemorial(true);
    try {
      const res = await createMemorial({
        fullName: fullName.trim(),
        relationNote: relationNote.trim() || undefined,
        deathDate: deathDate || undefined,
        bio: bio.trim() || undefined,
        photoUrl: photoUrl || undefined,
        createdByUid: currentUser?.uid || 'guest_local',
        createdByName: currentUser?.displayName || 'أحد أهالي شها',
        allowFamilyContributions,
        status: isAdmin ? 'approved' : 'pending'
      });

      setFullName('');
      setRelationNote('');
      setDeathDate('');
      setBio('');
      setPhotoUrl('');
      setShowAddForm(false);

      onShowToast?.(
        isAdmin
          ? 'تم إنشاء الصفحة التذكارية ونشرها فوراً — رحمه الله وغفر له'
          : 'تم حفظ الصفحة وإرسالها للمراجعة الإدارية السريعة حفاظاً على الخصوصية وعدم التكرار',
        'success'
      );
      handleOpenMemorial(res.item.id);
    } finally {
      setIsSubmittingMemorial(false);
    }
  };

  const getSenderLabel = () => {
    if (shareAsAnonymous) return 'فاعل خير';
    return contributorDisplayName.trim() || currentUser?.displayName || 'أحد أهالي شها';
  };

  const handleShareMemorial = (mem: SadaqahMemorial) => {
    const url = `${window.location.origin}${window.location.pathname}?page=sadaqah&memorialId=${mem.id}`;
    const text = `صدقة جارية ودعاء للمغفور له بإذن الله: ${mem.fullName} — شارك بالدعاء عبر منصة شها ون`;
    if (navigator.share) {
      navigator.share({ title: `صدقة جارية — ${mem.fullName}`, text, url }).catch(() => {});
    } else {
      navigator.clipboard.writeText(`${text}\n${url}`).catch(() => {});
      setCopiedLink(true);
      onShowToast?.('تم نسخ رابط الصفحة التذكارية لمشاركته مع الأهل والأحباب', 'success');
      setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  const handleLogAuthenticDua = async (duaText: string) => {
    if (!activeMemorial) return;
    await addSadaqahEntry({
      memorialId: activeMemorial.id,
      entryType: 'dua',
      authorUid: currentUser?.uid,
      authorName: getSenderLabel(),
      text: duaText,
      status: 'approved'
    });
    onShowToast?.('تقبّل الله دعاءك وغفر لموتانا وموتى المسلمين', 'success');
  };

  const handleSubmitCustomDua = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMemorial || !customDuaText.trim()) return;
    await addSadaqahEntry({
      memorialId: activeMemorial.id,
      entryType: 'dua',
      authorUid: currentUser?.uid,
      authorName: getSenderLabel(),
      text: customDuaText.trim(),
      status: 'approved'
    });
    setCustomDuaText('');
    onShowToast?.('تمت إضافة الدعاء في سجل الصفحة التذكارية', 'success');
  };

  const handleSaveTasbeeh = async () => {
    if (!activeMemorial || tasbeehCount <= 0) return;
    const dhikr = AUTHENTIC_ADHKAR.find(d => d.id === selectedDhikrId) || AUTHENTIC_ADHKAR[0];
    await addSadaqahEntry({
      memorialId: activeMemorial.id,
      entryType: 'tasbeeh',
      authorUid: currentUser?.uid,
      authorName: getSenderLabel(),
      text: `${dhikr.text} (${tasbeehCount} مرة)`,
      count: tasbeehCount,
      status: 'approved'
    });
    setTasbeehCount(0);
    onShowToast?.('جزاك الله خيراً — تم تسجيل الذكر والدعاء بنية الصدقة', 'success');
  };

  const handleLogQuran = async () => {
    if (!activeMemorial) return;
    const passage = QURAN_PASSAGES.find(p => p.id === selectedPassageId) || QURAN_PASSAGES[0];
    const summary = quranNote.trim()
      ? `تلاوة ${passage.title} — ${quranNote.trim()}`
      : `تلاوة ${passage.title} والدعاء للمتوفى`;
    await addSadaqahEntry({
      memorialId: activeMemorial.id,
      entryType: 'quran',
      authorUid: currentUser?.uid,
      authorName: getSenderLabel(),
      text: summary,
      count: 1,
      status: 'approved'
    });
    setQuranNote('');
    onShowToast?.('تقبّل الله تلاوتك وجعلها في ميزان الحسنات', 'success');
  };

  const handleSubmitCharityDeed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMemorial || !charityText.trim()) return;
    await addSadaqahEntry({
      memorialId: activeMemorial.id,
      entryType: 'charity_deed',
      authorUid: currentUser?.uid,
      authorName: getSenderLabel(),
      text: charityText.trim(),
      count: 1,
      status: 'approved'
    });
    setCharityText('');
    onShowToast?.('تقبّل الله صدقتك وجعلها صدقة جارية مقبولة', 'success');
  };

  const handleAddContributor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMemorial || !newContributorEmail.trim()) return;
    await addAuthorizedContributor(activeMemorial.id, newContributorEmail);
    setNewContributorEmail('');
    setShowContributorBox(false);
    onShowToast?.('تمت إضافة المساهم المعتمد للصفحة التذكارية', 'success');
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMemorial || !reportDetails.trim()) return;
    await submitSadaqahReport({
      memorialId: activeMemorial.id,
      memorialName: activeMemorial.fullName,
      reason: reportReason,
      details: reportDetails.trim(),
      reporterUid: currentUser?.uid || 'guest_local'
    });
    setReportDetails('');
    setShowReportBox(false);
    onShowToast?.('تم إرسال البلاغ للإدارة للمراجعة باهتمام وخصوصية', 'info');
  };

  // ==================== INDIVIDUAL MEMORIAL PAGE ====================
  if (activeMemorial) {
    const activeDhikr = AUTHENTIC_ADHKAR.find(d => d.id === selectedDhikrId) || AUTHENTIC_ADHKAR[0];
    const activePassage = QURAN_PASSAGES.find(p => p.id === selectedPassageId) || QURAN_PASSAGES[0];

    return (
      <div className="space-y-5 pb-12" dir="rtl">
        <NativeTopBar
          title={activeMemorial.fullName}
          subtitle="صفحة صدقة جارية ودعاء"
          backLabel="كل المتوفين"
          onBack={handleBackToDirectory}
          onShare={() => handleShareMemorial(activeMemorial)}
          badgeText={activeMemorial.status === 'pending' ? 'قيد المراجعة' : 'صدقة جارية'}
          badgeVariant={activeMemorial.status === 'pending' ? 'amber' : 'emerald'}
        />

        {activeMemorial.status === 'pending' && (
          <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 px-4 py-3 text-xs font-bold text-amber-900 dark:text-amber-200 flex items-center gap-2">
            <Clock className="w-4 h-4 shrink-0 text-amber-600" />
            <span>هذه الصفحة ظاهرة لك الآن وبانتظار اعتماد الإدارة السريع قبل ظهورها لجميع أهالي القرية حفاظاً على الخصوصية.</span>
          </div>
        )}

        {/* Serene Memorial Hero Card */}
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#06241f] via-[#0c352e] to-[#111918] text-white p-5 sm:p-7 border border-emerald-500/20 shadow-lg space-y-4">
          <div className="absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-amber-300/60 to-transparent" />

          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 text-center sm:text-right">
            {activeMemorial.photoUrl ? (
              <img
                src={activeMemorial.photoUrl}
                alt={activeMemorial.fullName}
                className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl object-cover border-2 border-amber-300/40 shadow-md shrink-0"
              />
            ) : (
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-white/10 border border-amber-300/30 flex items-center justify-center shrink-0">
                <Heart className="w-9 h-9 text-amber-300/90" />
              </div>
            )}

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold text-amber-200">
                <span>رحمه الله وغفر له وأسكنه فسيح جناته</span>
              </div>
              <h1 className="font-display text-xl sm:text-2xl font-black text-white leading-snug">
                {activeMemorial.fullName}
              </h1>
              <div className="flex items-center justify-center sm:justify-start gap-3 flex-wrap text-xs text-emerald-100/80 font-medium">
                {activeMemorial.relationNote && <span>{activeMemorial.relationNote}</span>}
                {activeMemorial.deathDate && (
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-amber-300" />
                    تاريخ الوفاة: {activeMemorial.deathDate}
                  </span>
                )}
              </div>
              {activeMemorial.bio && (
                <p className="text-xs sm:text-sm text-emerald-50/90 leading-relaxed pt-1 max-w-2xl">
                  {activeMemorial.bio}
                </p>
              )}
            </div>
          </div>

          {/* Quiet Collective Summary (No rankings / No competition) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-white/10">
            {[
              { label: 'دعوات مسجلة', value: activeMemorial.prayersCount },
              { label: 'تسبيح واستغفار', value: activeMemorial.tasbeehCount },
              { label: 'تلاوات قرآن', value: activeMemorial.quranCount },
              { label: 'أعمال خيرية', value: activeMemorial.charityDeedsCount }
            ].map(stat => (
              <div key={stat.label} className="rounded-2xl bg-white/8 border border-white/10 px-3 py-2 text-center">
                <div className="text-base font-black text-amber-200 tabular-nums">{stat.value}</div>
                <div className="text-[10px] text-emerald-100/75 font-bold">{stat.label}</div>
              </div>
            ))}
          </div>

          {/* Action Row: Share, Authorize Family Contributors, Report */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleShareMemorial(activeMemorial)}
                className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
                <span>{copiedLink ? 'تم نسخ الرابط' : 'مشاركة الصفحة للدعاء'}</span>
              </button>

              {canManageMemorial && (
                <button
                  type="button"
                  onClick={() => setShowContributorBox(v => !v)}
                  className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs inline-flex items-center gap-1.5 border border-white/15 cursor-pointer transition-colors"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>إدارة المساهمين من الأسرة</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowReportBox(v => !v)}
              className="px-3 py-2 rounded-xl bg-white/8 hover:bg-white/15 text-emerald-100/80 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Flag className="w-3.5 h-3.5" />
              <span>إبلاغ / طلب خصوصية</span>
            </button>
          </div>
        </section>

        {/* Family Contributor Authorization Drawer */}
        {showContributorBox && canManageMemorial && (
          <form
            onSubmit={handleAddContributor}
            className="rounded-3xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 p-4 space-y-3 shadow-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>اعتماد مساهم إضافي من الأسرة في هذه الصفحة</span>
              </h3>
              <button type="button" onClick={() => setShowContributorBox(false)} className="text-slate-400 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[11px] text-slate-500">
              أضف البريد الإلكتروني لأحد أفراد الأسرة ليتمكن من المساهمة وإدارة الصفحة معك بعد التحقق من هويته.
            </p>
            <div className="flex gap-2">
              <input
                type="email"
                required
                value={newContributorEmail}
                onChange={e => setNewContributorEmail(e.target.value)}
                placeholder="example@gmail.com"
                dir="ltr"
                className="flex-1 px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-right"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-black cursor-pointer"
              >
                اعتماد
              </button>
            </div>
            <p className="text-[10px] text-emerald-700 dark:text-emerald-400 font-semibold">
              تُحفظ صلاحيات أفراد الأسرة في سجل خاص مشفّر الخصوصية ولا تظهر عناوين البريد للعامة.
            </p>
          </form>
        )}

        {/* Abuse / Privacy Report Box */}
        {showReportBox && (
          <form
            onSubmit={handleSubmitReport}
            className="rounded-3xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/60 p-4 space-y-3 shadow-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                <Flag className="w-4 h-4" />
                <span>إبلاغ للإدارة أو طلب خصوصية</span>
              </h3>
              <button type="button" onClick={() => setShowReportBox(false)} className="text-slate-400 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <CustomSelect
              value={reportReason}
              onChange={v => setReportReason(v as SadaqahReportReason)}
              options={REPORT_REASON_OPTIONS}
            />
            <textarea
              required
              rows={2}
              value={reportDetails}
              onChange={e => setReportDetails(e.target.value)}
              placeholder="اكتب التفاصيل أو طلب التعديل/الحذف بوضوح..."
              className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black cursor-pointer"
            >
              إرسال للإدارة
            </button>
          </form>
        )}

        {/* Quiet Sender Privacy Toggle */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={shareAsAnonymous}
              onChange={e => setShareAsAnonymous(e.target.checked)}
              className="w-4 h-4 rounded text-emerald-600"
            />
            <span>المشاركة باسم «فاعل خير» (إخفاء الاسم إخلاصاً وخصوصية)</span>
          </label>
          {!shareAsAnonymous && (
            <input
              type="text"
              value={contributorDisplayName}
              onChange={e => setContributorDisplayName(e.target.value)}
              placeholder={currentUser?.displayName || 'اكتب اسمك (اختياري)'}
              className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold w-full sm:w-52"
            />
          )}
        </div>

        {/* 4 Serene Devotional Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {[
            { id: 'dua' as const, label: 'الدعاء المأثور', icon: Heart },
            { id: 'tasbeeh' as const, label: 'التسبيح والاستغفار', icon: Sparkles },
            { id: 'quran' as const, label: 'قراءة القرآن', icon: BookOpen },
            { id: 'charity' as const, label: 'صدقة جارية', icon: HandHeart }
          ].map(t => {
            const Icon = t.icon;
            const active = detailTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setDetailTab(t.id)}
                className={`px-3 py-2.5 rounded-2xl text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  active
                    ? 'bg-emerald-700 text-white shadow-sm'
                    : 'bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-emerald-400'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: AUTHENTIC DUAS + CUSTOM DUA */}
        {detailTab === 'dua' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {AUTHENTIC_DECEASED_DUAS.map(dua => (
                <div
                  key={dua.id}
                  className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 flex flex-col justify-between gap-3 shadow-2xs"
                >
                  <div className="space-y-2">
                    <p className="text-sm font-bold text-slate-800 dark:text-slate-100 leading-loose">
                      {dua.text}
                    </p>
                    <span className="inline-block text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                      {dua.source}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => void handleLogAuthenticDua(dua.text)}
                      className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer active:scale-95 transition-all"
                    >
                      اللهم آمين • تسجيل الدعاء
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(`${dua.text}\n— دعاء لـ ${activeMemorial.fullName}`).catch(() => {});
                        onShowToast?.('تم نسخ الدعاء', 'info');
                      }}
                      className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-emerald-600 cursor-pointer"
                      title="نسخ الدعاء"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Custom Personal Dua */}
            <form
              onSubmit={handleSubmitCustomDua}
              className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 space-y-3 shadow-2xs"
            >
              <h3 className="font-display text-sm font-black text-slate-900 dark:text-white">
                أضف دعاءً خاصاً من قلبك للمتوفى
              </h3>
              <textarea
                required
                rows={3}
                maxLength={600}
                value={customDuaText}
                onChange={e => setCustomDuaText(e.target.value)}
                placeholder="اللهم ارحمه واغفر له واجعل قبره روضة من رياض الجنة..."
                className="w-full p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium focus:outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer active:scale-95 transition-all"
              >
                إضافة الدعاء ومشاركته
              </button>
            </form>
          </div>
        )}

        {/* TAB 2: OPTIONAL QUIET TASBEEH & ISTIGHFAR COUNTER */}
        {detailTab === 'tasbeeh' && (
          <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 space-y-5 shadow-2xs text-center">
            <div className="max-w-md mx-auto space-y-2">
              <p className="text-[11px] font-bold text-slate-500">
                عداد اختياري هادئ للتسبيح والاستغفار والدعاء بنية نفع المتوفى (دون منافسة أو ترتيب)
              </p>
              <CustomSelect
                value={selectedDhikrId}
                onChange={v => {
                  setSelectedDhikrId(v);
                  setTasbeehCount(0);
                }}
                options={AUTHENTIC_ADHKAR.map(d => ({ value: d.id, label: d.text }))}
              />
              <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">
                {activeDhikr.virtue}
              </p>
            </div>

            {/* Quiet Circular Tap Counter */}
            <div className="flex flex-col items-center gap-4 py-2">
              <button
                type="button"
                onClick={() => setTasbeehCount(c => c + 1)}
                className="w-40 h-40 rounded-full bg-gradient-to-br from-emerald-800 via-teal-800 to-slate-900 text-white border-4 border-amber-300/40 shadow-xl flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform cursor-pointer select-none touch-manipulation"
              >
                <span className="text-4xl font-black tabular-nums text-amber-200">{tasbeehCount}</span>
                <span className="text-[11px] font-bold text-emerald-100/85">اضغط للتسبيح</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTasbeehCount(0)}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>تصفير</span>
                </button>
                <button
                  type="button"
                  disabled={tasbeehCount <= 0}
                  onClick={() => void handleSaveTasbeeh()}
                  className="px-5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-45 text-white text-xs font-black cursor-pointer"
                >
                  حفظ في سجل الدعاء ({tasbeehCount})
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: QURAN READING */}
        {detailTab === 'quran' && (
          <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 space-y-4 shadow-2xs">
            <div className="flex flex-wrap items-center gap-2">
              {QURAN_PASSAGES.map(p => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedPassageId(p.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black cursor-pointer transition-colors ${
                    selectedPassageId === p.id
                      ? 'bg-emerald-700 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {p.title}
                </button>
              ))}
            </div>

            <div className="rounded-2xl bg-[#faf8f2] dark:bg-slate-950/70 border border-amber-200/60 dark:border-amber-900/40 p-5 sm:p-6 space-y-3 text-center">
              <div className="text-xs font-black text-emerald-800 dark:text-amber-300">
                {activePassage.title} — <span className="font-semibold opacity-80">{activePassage.surahMeta}</span>
              </div>
              <p className="text-lg sm:text-xl leading-[2.3] font-bold text-slate-900 dark:text-slate-100 select-text">
                {activePassage.verses}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={quranNote}
                onChange={e => setQuranNote(e.target.value)}
                placeholder="ملاحظة اختيارية (مثال: قرأت الجزء الأول من سورة البقرة ودعوت له)"
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium"
              />
              <button
                type="button"
                onClick={() => void handleLogQuran()}
                className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer shrink-0"
              >
                أتممت القراءة ودعوت له
              </button>
            </div>
          </div>
        )}

        {/* TAB 4: CHARITABLE DEEDS & SADAQAH JARIYAH */}
        {detailTab === 'charity' && (
          <form
            onSubmit={handleSubmitCharityDeed}
            className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-4 shadow-2xs"
          >
            <div className="space-y-1">
              <h3 className="font-display text-sm font-black text-slate-900 dark:text-white">
                توثيق عمل خيري أو صدقة جارية بنية نفع المتوفى
              </h3>
              <p className="text-xs text-slate-500">
                اختر عملاً خيرياً قمت به أو تنوي القيام به صدقةً عن المتوفى — المنصة للتذكير بالخير فقط ولا تجمع أي أموال.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {CHARITY_DEED_PRESETS.map(preset => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setCharityText(preset)}
                  className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 border border-emerald-200/70 dark:border-emerald-800/50 text-[11px] font-bold hover:bg-emerald-100 cursor-pointer transition-colors"
                >
                  {preset}
                </button>
              ))}
            </div>

            <textarea
              required
              rows={2}
              maxLength={400}
              value={charityText}
              onChange={e => setCharityText(e.target.value)}
              placeholder="اكتب وصف العمل الخيري أو الصدقة الجارية..."
              className="w-full p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium focus:outline-none focus:border-emerald-500"
            />

            <button
              type="submit"
              className="px-5 py-2.5 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer"
            >
              تسجيل الصدقة الجارية في سجل الصفحة
            </button>
          </form>
        )}

        {/* Quiet Chronological Log of Prayers & Deeds */}
        <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 space-y-3 shadow-2xs">
          <h3 className="font-display text-sm font-black text-slate-900 dark:text-white">
            سجل الدعوات والصدقات ({memorialEntries.length})
          </h3>
          {memorialEntries.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              كن أول من يترك دعاءً طيباً أو ذكراً للمغفور له بإذن الله.
            </p>
          ) : (
            <div className="space-y-2.5">
              {memorialEntries.slice(0, 30).map(entry => (
                <div
                  key={entry.id}
                  className="rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-black text-emerald-800 dark:text-emerald-300">{entry.authorName}</span>
                    <span className="text-slate-400 font-semibold">
                      {new Date(entry.createdAt).toLocaleDateString('ar-EG')}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                    {entry.text}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    );
  }

  // ==================== MAIN DIRECTORY VIEW ====================
  return (
    <div className="space-y-5 pb-12" dir="rtl">
      <NativeTopBar
        title="صدقة جارية لأهل شها"
        subtitle="الدعاء للمتوفين والصدقة الجارية"
        backLabel="الرئيسية"
        onBack={() => goBack({ page: 'home' })}
        badgeText="رحمة ودعاء"
        badgeVariant="emerald"
      />

      {/* Serene Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#06241f] via-[#0c352e] to-[#111918] text-white p-5 sm:p-7 border border-emerald-500/25 shadow-lg space-y-4">
        <div className="absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-amber-300/70 to-transparent" />
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-amber-300/25 text-[11px] font-bold text-amber-200">
            <Heart className="w-3.5 h-3.5" />
            <span>«رَبَّنَا اغْفِرْ لَنَا وَلِإِخْوَانِنَا الَّذِينَ سَبَقُونَا بِالْإِيمَانِ»</span>
          </div>
          <h1 className="font-display text-xl sm:text-2xl font-black text-white">
            صدقة جارية لأهل شها
          </h1>
          <p className="text-xs sm:text-sm text-emerald-100/85 max-w-2xl leading-relaxed">
            مساحة هادئة ومكرّمة لأهالي قرية شها للدعاء لأحبابنا المتوفين، والمشاركة بالأدعية المأثورة والتسبيح وقراءة القرآن والأعمال الخيرية بنية الصدقة الجارية.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="ابحث باسم المتوفى أو العائلة..."
              className="w-full pr-10 pl-4 py-3 rounded-2xl bg-white/95 dark:bg-slate-900/95 text-slate-900 dark:text-white text-xs sm:text-sm font-bold focus:outline-none focus:ring-2 focus:ring-amber-300"
            />
            <Search className="w-4 h-4 text-emerald-700 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <button
            type="button"
            onClick={() => setShowAddForm(v => !v)}
            className="px-5 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-md active:scale-95 transition-all cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة صفحة لمتوفى</span>
          </button>
        </div>
      </section>

      {/* Add Memorial Form */}
      {showAddForm && (
        <form
          onSubmit={handleCreateMemorial}
          className="rounded-3xl bg-white dark:bg-slate-900 border-2 border-emerald-500/60 p-5 sm:p-6 space-y-4 shadow-xl"
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="font-display text-base font-black text-slate-900 dark:text-white">
                إنشاء صفحة تذكارية جديدة
              </h2>
              <p className="text-[11px] text-slate-500">
                تخضع الصفحات الجديدة لمراجعة إدارية سريعة لحماية خصوصية الأسر ومنع التكرار.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Duplicate Prevention Alert */}
          {potentialDuplicates.length > 0 && (
            <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 p-3.5 space-y-2">
              <div className="flex items-center gap-2 text-xs font-black text-amber-900 dark:text-amber-200">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>توجد صفحة تذكارية مشابهة لهذا الاسم بالفعل:</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {potentialDuplicates.map(dup => (
                  <button
                    key={dup.id}
                    type="button"
                    onClick={() => handleOpenMemorial(dup.id)}
                    className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 text-xs font-black text-emerald-800 dark:text-emerald-300 cursor-pointer hover:border-emerald-500"
                  >
                    زيارة صفحة «{dup.fullName}» بدلاً من التكرار
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                اسم المتوفى الكامل *
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={fullName}
                onChange={e => setFullName(e.target.value)}
                placeholder="مثال: الحاج ... رحمه الله"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                صلة القرابة أو العائلة (اختياري)
              </label>
              <input
                type="text"
                maxLength={100}
                value={relationNote}
                onChange={e => setRelationNote(e.target.value)}
                placeholder="مثال: والد ... / من عائلة ..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                تاريخ الوفاة (اختياري)
              </label>
              <input
                type="date"
                value={deathDate}
                onChange={e => setDeathDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                صورة تذكارية (اختيارية وبموافقة الأسرة)
              </label>
              <div className="flex items-center gap-2">
                <label className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-dashed border-slate-300 dark:border-slate-600 text-xs font-bold text-slate-600 dark:text-slate-300 inline-flex items-center justify-center gap-1.5 cursor-pointer hover:border-emerald-500">
                  <Upload className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{isUploadingPhoto ? 'جارٍ التجهيز...' : photoUrl ? 'تغيير الصورة ✓' : 'اختيار صورة'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    disabled={isUploadingPhoto}
                    className="hidden"
                  />
                </label>
                {photoUrl && (
                  <button
                    type="button"
                    onClick={() => setPhotoUrl('')}
                    className="p-2.5 rounded-xl bg-rose-50 text-rose-600 cursor-pointer"
                    title="إزالة الصورة"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              نبذة طيبة مختصرة عن المتوفى (اختياري)
            </label>
            <textarea
              rows={2}
              maxLength={500}
              value={bio}
              onChange={e => setBio(e.target.value)}
              placeholder="كلمة طيبة تذكر بها سيرته العطرة وأثره الطيب في القرية..."
              className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium focus:outline-none focus:border-emerald-500"
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={allowFamilyContributions}
              onChange={e => setAllowFamilyContributions(e.target.checked)}
              className="w-4 h-4 rounded text-emerald-600"
            />
            <span>السماح لأفراد الأسرة المعتمدين بالمساهمة في تحديث هذه الصفحة</span>
          </label>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={isSubmittingMemorial}
              className="px-6 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-black cursor-pointer"
            >
              {isSubmittingMemorial ? 'جارٍ الحفظ...' : 'إنشاء الصفحة التذكارية'}
            </button>
          </div>
        </form>
      )}

      {/* Approved Memorials Directory */}
      {visibleMemorials.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-10 text-center space-y-3 shadow-2xs">
          <div className="w-14 h-14 rounded-3xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center mx-auto border border-emerald-200/60 dark:border-emerald-800/50">
            <Heart className="w-7 h-7" />
          </div>
          <h2 className="font-display text-base font-black text-slate-900 dark:text-white">
            {searchQuery.trim() ? `لا توجد نتائج مطابقة لـ «${searchQuery}»` : 'لا توجد صفحات تذكارية مضافة بعد'}
          </h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
            يمكنك إنشاء صفحة تذكارية لأحد أقاربك أو أحبائك المتوفين من أهالي شها ليشارك الجميع بالدعاء والتسبيح والصدقة الجارية له.
          </p>
          {!searchQuery.trim() && (
            <button
              type="button"
              onClick={() => setShowAddForm(true)}
              className="mt-2 px-5 py-2.5 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black inline-flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>أضف أول صفحة تذكارية</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {visibleMemorials.map(mem => (
            <article
              key={mem.id}
              onClick={() => handleOpenMemorial(mem.id)}
              className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-emerald-500/80 p-4 shadow-2xs hover:shadow-md transition-all cursor-pointer flex flex-col justify-between gap-3 group"
            >
              <div className="flex items-start gap-3">
                {mem.photoUrl ? (
                  <img
                    src={mem.photoUrl}
                    alt={mem.fullName}
                    loading="lazy"
                    className="w-14 h-14 rounded-2xl object-cover border border-emerald-200/70 dark:border-emerald-800 shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/50 flex items-center justify-center shrink-0">
                    <Heart className="w-6 h-6" />
                  </div>
                )}

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h3 className="font-display text-sm font-black text-slate-900 dark:text-white group-hover:text-emerald-700 dark:group-hover:text-emerald-400 truncate">
                      {mem.fullName}
                    </h3>
                    {mem.status === 'pending' && (
                      <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                        قيد المراجعة
                      </span>
                    )}
                  </div>
                  {mem.relationNote && (
                    <p className="text-[11px] font-bold text-slate-500 truncate">{mem.relationNote}</p>
                  )}
                  {mem.deathDate && (
                    <p className="text-[10px] text-slate-400 font-semibold">تاريخ الوفاة: {mem.deathDate}</p>
                  )}
                </div>
              </div>

              {mem.bio && (
                <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                  {mem.bio}
                </p>
              )}

              <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-100 dark:border-slate-800">
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{mem.prayersCount + mem.tasbeehCount + mem.quranCount + mem.charityDeedsCount} دعوة ومشاركة</span>
                </span>
                <span className="text-xs font-black text-emerald-800 dark:text-amber-300">
                  ادعُ له ←
                </span>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
