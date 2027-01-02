import React, { useEffect, useMemo, useState } from 'react';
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
  ShieldCheck,
  AlertTriangle,
  Copy,
  Check,
  ExternalLink,
  Headphones,
  BookMarked,
  Type,
  Layers,
  Settings2,
  FileEdit,
  Link2,
  UserCheck
} from 'lucide-react';
import { NativeTopBar } from '../components/common/NativeTopBar';
import { CustomSelect } from '../components/common/CustomSelect';
import { TasbeehWidget } from '../components/sadaqah/TasbeehWidget';
import { SadaqahEditOrRequestModal } from '../components/sadaqah/SadaqahEditOrRequestModal';
import { useDirectory } from '../context/DirectoryContext';
import {
  useSadaqah,
  SadaqahMemorial,
  SadaqahReportReason
} from '../context/SadaqahContext';
import { AuthenticDhikr, DuaCategory, MushafLinkType } from '../data/sadaqahContent';
import { matchesQuery, normalizeArabicText } from '../utils/search';
import {
  groupSadaqahMemorials,
  buildSadaqahMemorialUrl,
  buildSadaqahFamilyUrl,
  buildSadaqahOwnerCollectionUrl
} from '../utils/sadaqahGrouping';
import { optimizeProfileImage } from '../utils/imageOptimizer';
import { goBack, navigateTo } from '../utils/navigation';
import { sanitizeExternalUrl } from '../utils/clientCrypto';

interface SadaqahPageProps {
  initialMemorialId?: string;
  initialFamily?: string;
  initialOwnerUid?: string;
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const REPORT_REASON_OPTIONS: { value: SadaqahReportReason; label: string }[] = [
  { value: 'duplicate', label: 'تكرار صفحة لنفس المتوفى' },
  { value: 'inaccurate', label: 'معلومات أو تواريخ غير دقيقة' },
  { value: 'privacy', label: 'طلب خصوصية من الأسرة (إزالة صورة أو بيانات)' },
  { value: 'offensive', label: 'محتوى غير لائق أو مخالف' }
];

const DUA_CATEGORY_FILTERS: { id: 'all' | DuaCategory; label: string }[] = [
  { id: 'all', label: 'كل الأدعية' },
  { id: 'deceased', label: 'للمتوفى' },
  { id: 'parents', label: 'للوالدين' },
  { id: 'general', label: 'جوامع الدعاء' },
  { id: 'admin', label: 'مضافة من الإدارة' }
];

const MUSHAF_TYPE_META: Record<MushafLinkType, { label: string; icon: React.ComponentType<{ className?: string }> }> = {
  mushaf: { label: 'مصحف للقراءة', icon: BookOpen },
  audio: { label: 'تلاوات صوتية', icon: Headphones },
  tafsir: { label: 'تفسير وتدبر', icon: BookMarked },
  other: { label: 'مورد قرآني', icon: ExternalLink }
};

export const SadaqahPage: React.FC<SadaqahPageProps> = ({
  initialMemorialId,
  initialFamily,
  initialOwnerUid,
  onShowToast
}) => {
  const { currentUser, isAdmin } = useDirectory();
  const {
    memorials,
    entries,
    editRequests,
    cmsConfig,
    activeDuas,
    activePassages,
    activeMushafLinks,
    activeCustomBlocks,
    findPotentialDuplicates,
    createMemorial,
    updateMemorial,
    submitSadaqahEditRequest,
    addAuthorizedContributor,
    addSadaqahEntry,
    submitSadaqahReport
  } = useSadaqah();

  const [selectedMemorialId, setSelectedMemorialId] = useState<string | null>(initialMemorialId || null);
  const [selectedFamily, setSelectedFamily] = useState<string | null>(initialFamily || null);
  const [selectedOwnerUid, setSelectedOwnerUid] = useState<string | null>(initialOwnerUid || null);
  const [hubTab, setHubTab] = useState<'memorials' | 'duas' | 'tasbeeh' | 'quran' | 'additions'>('memorials');
  const [directoryView, setDirectoryView] = useState<'grouped' | 'all' | 'mine'>('grouped');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);

  // Sync deep-link route props cleanly
  useEffect(() => {
    setSelectedMemorialId(initialMemorialId || null);
    setSelectedFamily(initialFamily || null);
    setSelectedOwnerUid(initialOwnerUid || null);
  }, [initialMemorialId, initialFamily, initialOwnerUid]);

  // Reading preferences
  const [duaCategory, setDuaCategory] = useState<'all' | DuaCategory>('all');
  const [largeDuaFont, setLargeDuaFont] = useState(false);
  const [largeQuranFont, setLargeQuranFont] = useState(false);

  // Add memorial form state
  const [fullName, setFullName] = useState('');
  const [familyGroupName, setFamilyGroupName] = useState('');
  const [relationNote, setRelationNote] = useState('');
  const [deathDate, setDeathDate] = useState('');
  const [bio, setBio] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [allowFamilyContributions, setAllowFamilyContributions] = useState(true);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [isSubmittingMemorial, setIsSubmittingMemorial] = useState(false);

  // Edit / Edit-Request Modal State
  const [editModalState, setEditModalState] = useState<{
    memorial: SadaqahMemorial;
    mode: 'owner_edit' | 'request_edit';
  } | null>(null);

  // Memorial detail interactive state
  const [detailTab, setDetailTab] = useState<'dua' | 'tasbeeh' | 'quran' | 'charity'>('dua');
  const [customDuaText, setCustomDuaText] = useState('');
  const [contributorDisplayName, setContributorDisplayName] = useState('');
  const [shareAsAnonymous, setShareAsAnonymous] = useState(true);

  // Quran reading state
  const [selectedPassageId, setSelectedPassageId] = useState(() => activePassages[0]?.id || 'surah_fatiha');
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
        matchesQuery(m.familyGroupName || '', q) ||
        matchesQuery(m.relationNote || '', q) ||
        matchesQuery(m.createdByName || '', q) ||
        matchesQuery(m.bio || '', q)
      );
    });
  }, [memorials, currentUser, isAdmin, searchQuery]);

  const groupedDirectory = useMemo(
    () => groupSadaqahMemorials(visibleMemorials, currentUser?.uid),
    [visibleMemorials, currentUser?.uid]
  );

  const existingFamilySuggestions = useMemo(() => {
    const names = new Set<string>();
    for (const m of memorials) {
      if (m.familyGroupName?.trim()) names.add(m.familyGroupName.trim());
    }
    return Array.from(names).slice(0, 8);
  }, [memorials]);

  const activeMemorial: SadaqahMemorial | null = useMemo(() => {
    const id = selectedMemorialId || initialMemorialId;
    if (!id) return null;
    return memorials.find(m => m.id === id) || null;
  }, [selectedMemorialId, initialMemorialId, memorials]);

  // Dedicated Collection View (Family or Account Uploader link)
  const activeCollection = useMemo(() => {
    if (activeMemorial) return null;
    const fam = selectedFamily?.trim();
    const ownUid = selectedOwnerUid?.trim();
    if (!fam && !ownUid) return null;

    const uid = currentUser?.uid || '';
    const accessible = memorials.filter(
      m => m.status === 'approved' || isAdmin || (uid && m.createdByUid === uid)
    );

    if (fam) {
      const normFam = normalizeArabicText(fam).replace(/^عائله\s+|^عائلة\s+/g, '').trim();
      const items = accessible.filter(m => {
        const mf = normalizeArabicText(m.familyGroupName || '').replace(/^عائله\s+|^عائلة\s+/g, '').trim();
        return mf && mf === normFam;
      });
      const displayTitle = fam.startsWith('عائلة') || fam.startsWith('عائله') ? fam : `عائلة ${fam}`;
      return {
        kind: 'family' as const,
        title: displayTitle,
        shareUrl: buildSadaqahFamilyUrl(fam),
        items
      };
    }

    if (ownUid) {
      const items = accessible.filter(m => m.createdByUid === ownUid);
      const uploaderName = items[0]?.createdByName || 'أحد أهالي شها';
      return {
        kind: 'uploader' as const,
        title: `صفحات متوفي ${uploaderName}`,
        shareUrl: buildSadaqahOwnerCollectionUrl(ownUid),
        items
      };
    }

    return null;
  }, [activeMemorial, selectedFamily, selectedOwnerUid, memorials, currentUser, isAdmin]);

  const memorialEntries = useMemo(() => {
    if (!activeMemorial) return [];
    return entries.filter(e => e.memorialId === activeMemorial.id && e.status === 'approved');
  }, [entries, activeMemorial]);

  const myPendingEditRequestsForActive = useMemo(() => {
    if (!activeMemorial || !currentUser?.uid) return [];
    return editRequests.filter(
      r => r.memorialId === activeMemorial.id && r.requesterUid === currentUser.uid && r.status === 'pending'
    );
  }, [editRequests, activeMemorial, currentUser?.uid]);

  const filteredDuas = useMemo(() => {
    if (duaCategory === 'all') return activeDuas;
    return activeDuas.filter(d => d.category === duaCategory);
  }, [activeDuas, duaCategory]);

  const activePassage = useMemo(() => {
    return activePassages.find(p => p.id === selectedPassageId) || activePassages[0] || null;
  }, [activePassages, selectedPassageId]);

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
    setSelectedFamily(null);
    setSelectedOwnerUid(null);
    navigateTo({ page: 'sadaqah', memorialId: id });
  };

  const handleOpenFamily = (familyName: string) => {
    setSelectedMemorialId(null);
    setSelectedOwnerUid(null);
    setSelectedFamily(familyName);
    navigateTo({ page: 'sadaqah', family: familyName });
  };

  const handleOpenOwnerCollection = (ownerUid: string) => {
    setSelectedMemorialId(null);
    setSelectedFamily(null);
    setSelectedOwnerUid(ownerUid);
    navigateTo({ page: 'sadaqah', ownerUid });
  };

  const handleBackToDirectory = () => {
    setSelectedMemorialId(null);
    setSelectedFamily(null);
    setSelectedOwnerUid(null);
    navigateTo({ page: 'sadaqah' });
  };

  const handleCopyDirectLink = (url: string, label: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    navigator.clipboard.writeText(url).catch(() => {});
    onShowToast?.(`تم نسخ ${label} بنجاح`, 'success');
  };

  const handleShareCollection = (title: string, url: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const text = `صدقة جارية ودعاء لـ ${title} — شارك بالدعاء عبر منصة شها ون`;
    if (navigator.share) {
      navigator.share({ title: `صدقة جارية — ${title}`, text, url }).catch(() => {});
    } else {
      navigator.clipboard.writeText(`${text}\n${url}`).catch(() => {});
      onShowToast?.(`تم نسخ رابط «${title}» للمشاركة`, 'success');
    }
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
        familyGroupName: familyGroupName.trim() || undefined,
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
      setFamilyGroupName('');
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

  const handleShareMemorial = (mem: SadaqahMemorial, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const url = buildSadaqahMemorialUrl(mem.id);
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

  const handleLogTasbeehForMemorial = async (dhikr: AuthenticDhikr, count: number) => {
    if (!activeMemorial || count <= 0) return;
    await addSadaqahEntry({
      memorialId: activeMemorial.id,
      entryType: 'tasbeeh',
      authorUid: currentUser?.uid,
      authorName: getSenderLabel(),
      text: `${dhikr.text} (${count} مرة)`,
      count,
      status: 'approved'
    });
    onShowToast?.('جزاك الله خيراً — تم تسجيل الذكر والدعاء بنية الصدقة', 'success');
  };

  const handleLogQuran = async () => {
    if (!activeMemorial || !activePassage) return;
    const summary = quranNote.trim()
      ? `تلاوة ${activePassage.title} — ${quranNote.trim()}`
      : `تلاوة ${activePassage.title} والدعاء للمتوفى`;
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

  // ==================== SHARED RENDERERS: DUAS & QURAN/MUSHAF ====================
  const renderDuasLibrary = (forMemorial?: SadaqahMemorial) => (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {DUA_CATEGORY_FILTERS.map(cat => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setDuaCategory(cat.id)}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-black whitespace-nowrap cursor-pointer transition-all ${
                duaCategory === cat.id
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-emerald-400'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setLargeDuaFont(v => !v)}
          className={`px-3 py-1.5 rounded-xl text-[11px] font-black inline-flex items-center gap-1.5 border cursor-pointer transition-colors ${
            largeDuaFont
              ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
          }`}
        >
          <Type className="w-3.5 h-3.5" />
          <span>{largeDuaFont ? 'خط كبير' : 'تكبير الخط'}</span>
        </button>
      </div>

      {filteredDuas.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-dashed border-slate-200 dark:border-slate-700 p-8 text-center text-xs font-bold text-slate-400">
          لا توجد أدعية في هذا التصنيف حالياً.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredDuas.map(dua => (
            <div
              key={dua.id}
              className="relative overflow-hidden rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 flex flex-col justify-between gap-4 shadow-2xs hover:border-emerald-400/70 transition-all"
            >
              <div className="absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-emerald-500/40 to-transparent" />
              <div className="space-y-3">
                <p
                  className={`font-bold text-slate-800 dark:text-slate-100 leading-[2.1] select-text ${
                    largeDuaFont ? 'text-base sm:text-lg' : 'text-sm'
                  }`}
                >
                  {dua.text}
                </p>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="inline-block text-[10px] font-black px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/50 dark:border-emerald-800/50">
                    {dua.source}
                  </span>
                  {dua.isAdminAdded && (
                    <span className="inline-block text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
                      مضاف من الإدارة
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                {forMemorial ? (
                  <button
                    type="button"
                    onClick={() => void handleLogAuthenticDua(dua.text)}
                    className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer active:scale-95 transition-all"
                  >
                    اللهم آمين • تسجيل الدعاء
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      const shareText = `${dua.text}\n— من قسم الصدقة الجارية في منصة شها ون`;
                      if (navigator.share) {
                        navigator.share({ title: 'دعاء مأثور — شها ون', text: shareText }).catch(() => {});
                      } else {
                        navigator.clipboard.writeText(shareText).catch(() => {});
                        onShowToast?.('تم نسخ الدعاء لمشاركته', 'success');
                      }
                    }}
                    className="px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 text-emerald-800 dark:text-emerald-200 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>مشاركة الدعاء</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    const suffix = forMemorial ? `\n— دعاء لـ ${forMemorial.fullName}` : '';
                    navigator.clipboard.writeText(`${dua.text}${suffix}`).catch(() => {});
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
      )}
    </div>
  );

  const renderQuranAndMushaf = (forMemorial?: SadaqahMemorial) => (
    <div className="space-y-4">
      {/* Mushaf & Recitation External Resources (Admin-managed) */}
      {activeMushafLinks.length > 0 && (
        <div className="rounded-3xl bg-gradient-to-br from-[#06241f] via-[#0c352e] to-[#0f1f1d] text-white border border-emerald-500/25 p-4 sm:p-5 space-y-3 shadow-md">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm sm:text-base font-black text-white flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-amber-300" />
                <span>المصحف الإلكتروني والتلاوات القرآنية</span>
              </h3>
              <p className="text-[11px] text-emerald-100/80">
                روابط موثوقة لقراءة المصحف الكريم كاملاً والاستماع للتلاوات والتفسير
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {activeMushafLinks.map(link => {
              const safeHref = sanitizeExternalUrl(link.url);
              if (!safeHref) return null;
              const meta = MUSHAF_TYPE_META[link.type] || MUSHAF_TYPE_META.other;
              const Icon = meta.icon;
              return (
                <a
                  key={link.id}
                  href={safeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 hover:border-amber-300/45 p-3.5 flex flex-col justify-between gap-2.5 transition-all group"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-200">
                        <Icon className="w-3 h-3" />
                        <span>{meta.label}</span>
                      </span>
                      <ExternalLink className="w-3.5 h-3.5 text-emerald-200/70 group-hover:text-amber-300 transition-colors" />
                    </div>
                    <h4 className="text-xs sm:text-sm font-black text-white leading-snug">
                      {link.title}
                    </h4>
                    {link.description && (
                      <p className="text-[11px] text-emerald-100/75 leading-relaxed line-clamp-2">
                        {link.description}
                      </p>
                    )}
                  </div>
                  <span className="text-[11px] font-black text-amber-300 inline-flex items-center gap-1">
                    <span>فتح الآن</span>
                    <span>←</span>
                  </span>
                </a>
              );
            })}
          </div>
        </div>
      )}

      {/* Built-in & Admin-added Quran Short Passages */}
      {activePassage && (
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 space-y-4 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {activePassages.map(p => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedPassageId(p.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black cursor-pointer transition-colors ${
                    activePassage.id === p.id
                      ? 'bg-emerald-700 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {p.title}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setLargeQuranFont(v => !v)}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-black inline-flex items-center gap-1 border cursor-pointer ${
                largeQuranFont
                  ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200'
                  : 'bg-slate-100 dark:bg-slate-800 border-transparent text-slate-600 dark:text-slate-300'
              }`}
            >
              <Type className="w-3.5 h-3.5" />
              <span>{largeQuranFont ? 'خط مصحف كبير' : 'تكبير الخط'}</span>
            </button>
          </div>

          <div className="rounded-2xl bg-[#faf7ef] dark:bg-slate-950/80 border border-amber-300/60 dark:border-amber-900/50 p-5 sm:p-7 space-y-3 text-center">
            <div className="text-xs font-black text-emerald-800 dark:text-amber-300">
              {activePassage.title} — <span className="font-semibold opacity-80">{activePassage.surahMeta}</span>
            </div>
            <p
              className={`leading-[2.4] font-bold text-slate-900 dark:text-slate-100 select-text ${
                largeQuranFont ? 'text-xl sm:text-2xl' : 'text-base sm:text-xl'
              }`}
            >
              {activePassage.verses}
            </p>
          </div>

          {forMemorial && (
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
          )}
        </div>
      )}
    </div>
  );

  const renderEditModal = () =>
    editModalState ? (
      <SadaqahEditOrRequestModal
        isOpen={true}
        mode={editModalState.mode}
        memorial={editModalState.memorial}
        requesterName={currentUser?.displayName || 'أحد أهالي شها'}
        onClose={() => setEditModalState(null)}
        onSaveOwnerEdit={async patch => updateMemorial(editModalState.memorial.id, patch)}
        onSubmitEditRequest={async payload => {
          await submitSadaqahEditRequest({
            memorialId: editModalState.memorial.id,
            memorialName: editModalState.memorial.fullName,
            requesterName: currentUser?.displayName || 'أحد أهالي شها',
            ...payload
          });
          return true;
        }}
        onShowToast={onShowToast}
      />
    ) : null;

  const renderMemorialCard = (mem: SadaqahMemorial, options?: { hideFamilyTag?: boolean }) => {
    const isMine = Boolean(isAdmin || (currentUser?.uid && mem.createdByUid === currentUser.uid));
    return (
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
              {isMine && (
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800">
                  إضافتك
                </span>
              )}
            </div>
            {!options?.hideFamilyTag && mem.familyGroupName && (
              <button
                type="button"
                onClick={e => {
                  e.stopPropagation();
                  handleOpenFamily(mem.familyGroupName!);
                }}
                className="inline-flex items-center gap-1 text-[10.5px] font-black px-2 py-0.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/50 hover:bg-amber-100 cursor-pointer"
              >
                <Users className="w-3 h-3" />
                <span>{mem.familyGroupName}</span>
              </button>
            )}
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
            <span>{mem.prayersCount + mem.tasbeehCount + mem.quranCount + mem.charityDeedsCount} مشاركة</span>
          </span>

          <div className="flex items-center gap-1">
            {isMine && (
              <button
                type="button"
                onClick={e => {
                  e.stopPropagation();
                  setEditModalState({ memorial: mem, mode: 'owner_edit' });
                }}
                className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-emerald-700 cursor-pointer"
                title="تعديل بيانات الصفحة"
              >
                <FileEdit className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={e => handleCopyDirectLink(buildSadaqahMemorialUrl(mem.id), `رابط صفحة «${mem.fullName}»`, e)}
              className="px-2 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 text-emerald-800 dark:text-emerald-300 text-[10.5px] font-black inline-flex items-center gap-1 cursor-pointer"
              title="نسخ رابط هذا الشخص فقط"
            >
              <Link2 className="w-3 h-3" />
              <span>الرابط</span>
            </button>
            <span className="text-xs font-black text-emerald-800 dark:text-amber-300 pr-1">
              ادعُ له ←
            </span>
          </div>
        </div>
      </article>
    );
  };

  // ==================== DEDICATED FAMILY / ACCOUNT COLLECTION VIEW ====================
  if (activeCollection) {
    return (
      <div className="space-y-5 pb-12" dir="rtl">
        <NativeTopBar
          title={activeCollection.title}
          subtitle={`${activeCollection.items.length} صفحة تذكارية مجمّعة`}
          backLabel="كل المتوفين"
          onBack={handleBackToDirectory}
          onShare={() => handleShareCollection(activeCollection.title, activeCollection.shareUrl)}
          badgeText={activeCollection.kind === 'family' ? 'صفحة عائلة' : 'مجموعة متوفين'}
          badgeVariant="emerald"
        />

        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#06241f] via-[#0c352e] to-[#111918] text-white p-5 sm:p-7 border border-emerald-500/25 shadow-lg space-y-4">
          <div className="absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-amber-300/70 to-transparent" />
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-amber-300/25 text-[11px] font-bold text-amber-200">
                <Users className="w-3.5 h-3.5" />
                <span>اللهم اغفر لهم وارحمهم وأسكنهم فسيح جناتك</span>
              </div>
              <h1 className="font-display text-xl sm:text-2xl font-black text-white">
                {activeCollection.title}
              </h1>
              <p className="text-xs text-emerald-100/80">
                يمكنك مشاركة رابط هذه الصفحة بالكامل للأهل والأقارب أو نسخ رابط كل متوفى على حدة.
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap shrink-0">
              <button
                type="button"
                onClick={() => handleShareCollection(activeCollection.title, activeCollection.shareUrl)}
                className="px-4 py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                <span>مشاركة رابط العائلة بالكامل</span>
              </button>
              <button
                type="button"
                onClick={() => handleCopyDirectLink(activeCollection.shareUrl, `رابط ${activeCollection.title}`)}
                className="px-3.5 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/15 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>نسخ الرابط</span>
              </button>
            </div>
          </div>
        </section>

        {activeCollection.items.length === 0 ? (
          <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center space-y-2">
            <Users className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-black text-slate-700 dark:text-slate-200">لا توجد صفحات معتمدة في هذه المجموعة حالياً</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {activeCollection.items.map(mem => renderMemorialCard(mem, { hideFamilyTag: activeCollection.kind === 'family' }))}
          </div>
        )}

        {renderEditModal()}
      </div>
    );
  }

  // ==================== INDIVIDUAL MEMORIAL PAGE ====================
  if (activeMemorial) {
    return (
      <div className="space-y-5 pb-12" dir="rtl">
        <NativeTopBar
          title={activeMemorial.fullName}
          subtitle={activeMemorial.familyGroupName || 'صفحة صدقة جارية ودعاء'}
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

        {myPendingEditRequestsForActive.length > 0 && (
          <div className="rounded-2xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/70 px-4 py-3 text-xs font-bold text-sky-900 dark:text-sky-200 flex items-center gap-2">
            <Clock className="w-4 h-4 shrink-0 text-sky-600" />
            <span>لديك طلب تعديل قيد مراجعة الإدارة لهذه الصفحة، وسيُطبّق فور الموافقة عليه.</span>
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
              <div className="flex items-center justify-center sm:justify-start gap-1.5 flex-wrap">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold text-amber-200">
                  رحمه الله وغفر له وأسكنه فسيح جناته
                </span>
                {activeMemorial.familyGroupName && (
                  <button
                    type="button"
                    onClick={() => handleOpenFamily(activeMemorial.familyGroupName!)}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-[11px] font-black text-amber-200 cursor-pointer"
                  >
                    <Users className="w-3 h-3" />
                    <span>{activeMemorial.familyGroupName}</span>
                  </button>
                )}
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
                {activeMemorial.createdByName && (
                  <button
                    type="button"
                    onClick={() =>
                      activeMemorial.createdByUid && activeMemorial.createdByUid !== 'guest_local'
                        ? handleOpenOwnerCollection(activeMemorial.createdByUid)
                        : undefined
                    }
                    className="inline-flex items-center gap-1 text-emerald-200/90 hover:text-amber-200 cursor-pointer"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>أضافها: {activeMemorial.createdByName}</span>
                  </button>
                )}
              </div>
              {activeMemorial.bio && (
                <p className="text-xs sm:text-sm text-emerald-50/90 leading-relaxed pt-1 max-w-2xl">
                  {activeMemorial.bio}
                </p>
              )}
            </div>
          </div>

          {/* Quiet Collective Summary */}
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

          {/* Action Row: Individual Link + Family Link + Owner Direct Edit OR Visitor Edit Request */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleShareMemorial(activeMemorial)}
                className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
                <span>{copiedLink ? 'تم نسخ رابط الشخص' : 'مشاركة رابط الشخص'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleCopyDirectLink(buildSadaqahMemorialUrl(activeMemorial.id), `رابط «${activeMemorial.fullName}»`)}
                className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs inline-flex items-center gap-1.5 border border-white/15 cursor-pointer transition-colors"
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>نسخ الرابط</span>
              </button>

              {activeMemorial.familyGroupName && (
                <button
                  type="button"
                  onClick={() =>
                    handleShareCollection(
                      activeMemorial.familyGroupName!,
                      buildSadaqahFamilyUrl(activeMemorial.familyGroupName!)
                    )
                  }
                  className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-amber-200 font-bold text-xs inline-flex items-center gap-1.5 border border-amber-300/25 cursor-pointer transition-colors"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>رابط العائلة</span>
                </button>
              )}

              {canManageMemorial ? (
                <>
                  <button
                    type="button"
                    onClick={() => setEditModalState({ memorial: activeMemorial, mode: 'owner_edit' })}
                    className="px-3.5 py-2 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/35 text-emerald-100 font-black text-xs inline-flex items-center gap-1.5 border border-emerald-400/35 cursor-pointer transition-colors"
                  >
                    <FileEdit className="w-3.5 h-3.5" />
                    <span>تعديل البيانات</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowContributorBox(v => !v)}
                    className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs inline-flex items-center gap-1.5 border border-white/15 cursor-pointer transition-colors"
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>المساهمون</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setEditModalState({ memorial: activeMemorial, mode: 'request_edit' })}
                  className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-amber-200 font-black text-xs inline-flex items-center gap-1.5 border border-amber-300/30 cursor-pointer transition-colors"
                >
                  <FileEdit className="w-3.5 h-3.5" />
                  <span>طلب تعديل (بموافقة الإدارة)</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowReportBox(v => !v)}
              className="px-3 py-2 rounded-xl bg-white/8 hover:bg-white/15 text-emerald-100/80 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Flag className="w-3.5 h-3.5" />
              <span>إبلاغ / خصوصية</span>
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
            { id: 'dua' as const, label: 'الأدعية المأثورة', icon: Heart },
            { id: 'tasbeeh' as const, label: 'السبحة والذكر', icon: Sparkles },
            { id: 'quran' as const, label: 'القرآن والمصحف', icon: BookOpen },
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
            {renderDuasLibrary(activeMemorial)}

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

        {/* TAB 2: UPGRADED TASBEEH WIDGET */}
        {detailTab === 'tasbeeh' && (
          <TasbeehWidget
            memorialName={activeMemorial.fullName}
            onLogForMemorial={handleLogTasbeehForMemorial}
            onShowToast={onShowToast}
          />
        )}

        {/* TAB 3: QURAN & MUSHAF */}
        {detailTab === 'quran' && renderQuranAndMushaf(activeMemorial)}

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
              {cmsConfig.charityPresets.map(preset => (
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
        {renderEditModal()}
      </div>
    );
  }

  // ==================== MAIN SADAQAH HUB VIEW ====================
  return (
    <div className="space-y-5 pb-12" dir="rtl">
      <NativeTopBar
        title={cmsConfig.heroTitle}
        subtitle="الدعاء للمتوفين • السبحة • المصحف • الصدقة الجارية"
        backLabel="الرئيسية"
        onBack={() => goBack({ page: 'home' })}
        badgeText="رحمة ودعاء"
        badgeVariant="emerald"
      />

      {/* Serene Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#06241f] via-[#0c352e] to-[#111918] text-white p-5 sm:p-7 border border-emerald-500/25 shadow-lg space-y-4">
        <div className="absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-amber-300/70 to-transparent" />

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5 flex-1 min-w-[240px]">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-amber-300/25 text-[11px] font-bold text-amber-200">
              <Heart className="w-3.5 h-3.5" />
              <span>{cmsConfig.heroVerse}</span>
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-black text-white">
              {cmsConfig.heroTitle}
            </h1>
            <p className="text-xs sm:text-sm text-emerald-100/85 max-w-2xl leading-relaxed">
              {cmsConfig.heroSubtitle}
            </p>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={() => navigateTo({ page: 'admin' })}
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-amber-200 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
            >
              <Settings2 className="w-3.5 h-3.5" />
              <span>تخصيص القسم (الإدارة)</span>
            </button>
          )}
        </div>

        {/* Native 5-Section Hub Switcher */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1">
          {[
            { id: 'memorials' as const, label: 'الصفحات التذكارية', icon: Heart, count: visibleMemorials.length },
            { id: 'duas' as const, label: 'الأدعية المأثورة', icon: BookMarked, count: activeDuas.length },
            { id: 'tasbeeh' as const, label: 'السبحة الإلكترونية', icon: Sparkles },
            { id: 'quran' as const, label: 'المصحف والقرآن', icon: BookOpen },
            { id: 'additions' as const, label: 'إضافات الخير', icon: Layers, count: activeCustomBlocks.length }
          ].map(tab => {
            const Icon = tab.icon;
            const active = hubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setHubTab(tab.id)}
                className={`px-3 py-2.5 rounded-2xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                  active
                    ? 'bg-amber-400 text-slate-950 shadow-md'
                    : 'bg-white/10 hover:bg-white/15 text-emerald-50 border border-white/10'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{tab.label}</span>
                {typeof tab.count === 'number' && tab.count > 0 && (
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-full tabular-nums ${
                      active ? 'bg-slate-950/15 text-slate-950' : 'bg-white/15 text-amber-200'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* ==================== HUB TAB 1: MEMORIALS DIRECTORY ==================== */}
      {hubTab === 'memorials' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="ابحث باسم المتوفى أو العائلة..."
                className="w-full pr-10 pl-4 py-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs sm:text-sm font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <Search className="w-4 h-4 text-emerald-700 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            <button
              type="button"
              onClick={() => setShowAddForm(v => !v)}
              className="px-5 py-3 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white font-black text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-sm active:scale-95 transition-all cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة صفحة لمتوفى</span>
            </button>
          </div>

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
                    اسم العائلة / المجموعة (اختياري — لتجميع متوفي العائلة معاً)
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={familyGroupName}
                    onChange={e => setFamilyGroupName(e.target.value)}
                    placeholder="مثال: عائلة الشهاوي"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold focus:outline-none focus:border-emerald-500"
                  />
                  {existingFamilySuggestions.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {existingFamilySuggestions.slice(0, 5).map(fam => (
                        <button
                          key={fam}
                          type="button"
                          onClick={() => setFamilyGroupName(fam)}
                          className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800 cursor-pointer"
                        >
                          {fam}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    صلة القرابة (اختياري)
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={relationNote}
                    onChange={e => setRelationNote(e.target.value)}
                    placeholder="مثال: والد ... / جد ..."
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

          {/* Smart Directory View Switcher */}
          {visibleMemorials.length > 0 && (
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 flex-wrap">
                {[
                  { id: 'grouped' as const, label: 'تنظيم ذكي (العائلات والفردي)' },
                  { id: 'all' as const, label: `عرض الكل (${visibleMemorials.length})` },
                  ...(currentUser?.uid
                    ? [{ id: 'mine' as const, label: `إضافاتي (${groupedDirectory.myMemorials.length})` }]
                    : [])
                ].map(v => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setDirectoryView(v.id)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-black cursor-pointer transition-all ${
                      directoryView === v.id
                        ? 'bg-emerald-700 text-white shadow-xs'
                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-emerald-400'
                    }`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
              {currentUser?.uid && groupedDirectory.myMemorials.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    handleShareCollection(
                      `متوفي ${currentUser.displayName || 'أسرتي'}`,
                      buildSadaqahOwnerCollectionUrl(currentUser.uid)
                    )
                  }
                  className="px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-[11px] font-black inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>مشاركة رابط كل إضافاتي</span>
                </button>
              )}
            </div>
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
          ) : directoryView === 'mine' ? (
            groupedDirectory.myMemorials.length === 0 ? (
              <div className="rounded-3xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center space-y-2">
                <p className="text-sm font-black text-slate-700 dark:text-slate-200">لم تقم بإضافة أي صفحات تذكارية بعد</p>
                <p className="text-xs text-slate-500">كل ما تضيفه بحسابك يظهر هنا معاً ويمكنك تعديله أو مشاركة رابط واحد لكل إضافاتك.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {groupedDirectory.myMemorials.map(mem => renderMemorialCard(mem))}
              </div>
            )
          ) : directoryView === 'all' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {visibleMemorials.map(mem => renderMemorialCard(mem))}
            </div>
          ) : (
            <div className="space-y-6">
              {/* 1. Grouped Family & Multi-Upload Account Collections */}
              {groupedDirectory.groups.length > 0 && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                      <Users className="w-4.5 h-4.5 text-emerald-600 dark:text-emerald-400" />
                      <span>صفحات العائلات والمجموعات ({groupedDirectory.groups.length})</span>
                    </h2>
                    <span className="text-[11px] font-bold text-slate-500">
                      مرتّبة معاً برابط مشاركة جماعي ورابط لكل شخص
                    </span>
                  </div>

                  {groupedDirectory.groups.map(grp => {
                    const shareUrl = grp.familyParam
                      ? buildSadaqahFamilyUrl(grp.familyParam)
                      : buildSadaqahOwnerCollectionUrl(grp.ownerUidParam || '');
                    return (
                      <section
                        key={grp.id}
                        className="rounded-3xl bg-gradient-to-br from-emerald-50/70 via-white to-amber-50/40 dark:from-emerald-950/25 dark:via-slate-900 dark:to-slate-900 border border-emerald-200/80 dark:border-emerald-800/60 p-4 sm:p-5 space-y-3.5 shadow-xs"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-emerald-100 dark:border-emerald-900/50">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-10 h-10 rounded-2xl bg-emerald-700 text-amber-300 flex items-center justify-center shrink-0">
                              <Users className="w-5 h-5" />
                            </span>
                            <div className="min-w-0">
                              <h3 className="font-display text-sm sm:text-base font-black text-slate-900 dark:text-white truncate">
                                {grp.title}
                              </h3>
                              <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                                {grp.subtitle}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                grp.familyParam
                                  ? handleOpenFamily(grp.familyParam)
                                  : handleOpenOwnerCollection(grp.ownerUidParam || '')
                              }
                              className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-black cursor-pointer"
                            >
                              فتح صفحة المجموعة
                            </button>
                            <button
                              type="button"
                              onClick={e => handleShareCollection(grp.title, shareUrl, e)}
                              className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Share2 className="w-3.5 h-3.5" />
                              <span>رابط العائلة</span>
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                          {grp.memorials.map(mem => renderMemorialCard(mem, { hideFamilyTag: grp.kind === 'family' }))}
                        </div>
                      </section>
                    );
                  })}
                </div>
              )}

              {/* 2. Standalone Individual Memorials */}
              {groupedDirectory.singles.length > 0 && (
                <div className="space-y-3">
                  <h2 className="font-display text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <Heart className="w-4.5 h-4.5 text-emerald-600 dark:text-emerald-400" />
                    <span>صفحات تذكارية فردية ({groupedDirectory.singles.length})</span>
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {groupedDirectory.singles.map(mem => renderMemorialCard(mem))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ==================== HUB TAB 2: DUAS LIBRARY ==================== */}
      {hubTab === 'duas' && renderDuasLibrary()}

      {/* ==================== HUB TAB 3: STANDALONE TASBEEH ==================== */}
      {hubTab === 'tasbeeh' && <TasbeehWidget onShowToast={onShowToast} />}

      {/* ==================== HUB TAB 4: QURAN & MUSHAF ==================== */}
      {hubTab === 'quran' && renderQuranAndMushaf()}

      {/* ==================== HUB TAB 5: ADMIN CUSTOM ADDITIONS & CHARITY ==================== */}
      {hubTab === 'additions' && (
        <div className="space-y-4">
          {activeCustomBlocks.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {activeCustomBlocks.map(block => (
                <div
                  key={block.id}
                  className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 flex flex-col justify-between gap-3.5 shadow-2xs"
                >
                  <div className="space-y-2">
                    <span className="inline-flex items-center gap-1 text-[10px] font-black px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                      {block.kind === 'charity'
                        ? 'مبادرة صدقة جارية'
                        : block.kind === 'link'
                        ? 'رابط ومورد ديني'
                        : block.kind === 'reminder'
                        ? 'تذكير وفائدة'
                        : 'محتوى ديني'}
                    </span>
                    <h3 className="font-display text-sm sm:text-base font-black text-slate-900 dark:text-white">
                      {block.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                      {block.content}
                    </p>
                  </div>

                  {sanitizeExternalUrl(block.linkUrl) && (
                    <a
                      href={sanitizeExternalUrl(block.linkUrl) || '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black inline-flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <span>{block.linkLabel || 'فتح الرابط'}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Charity Ideas Card */}
          <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-3 shadow-2xs">
            <h3 className="font-display text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <HandHeart className="w-4 h-4 text-emerald-600" />
              <span>أفكار للصدقة الجارية وأبواب الخير</span>
            </h3>
            <p className="text-xs text-slate-500">
              أبواب خير مقترحة يمكنك القيام بها بنية الصدقة الجارية عن نفسك أو عن أحبائك المتوفين — المنصة للتذكير بالخير ولا تجمع أي أموال.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {cmsConfig.charityPresets.map((idea, idx) => (
                <div
                  key={`${idea}_${idx}`}
                  className="rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-800/40 px-4 py-3 text-xs font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{idea}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      {renderEditModal()}
    </div>
  );
};
