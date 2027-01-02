import React, { useState } from 'react';
import {
  Heart,
  CheckCircle2,
  XCircle,
  Trash2,
  Flag,
  Eye,
  EyeOff,
  Clock,
  ShieldCheck,
  Plus,
  Sparkles,
  BookOpen,
  BookMarked,
  Layers,
  ExternalLink,
  Save,
  FileEdit
} from 'lucide-react';
import { useSadaqah } from '../../context/SadaqahContext';
import { useDirectory } from '../../context/DirectoryContext';
import { CustomSelect } from '../common/CustomSelect';
import { requestConfirm } from '../../lib/notify';
import {
  AUTHENTIC_DECEASED_DUAS,
  AUTHENTIC_ADHKAR,
  QURAN_PASSAGES,
  DuaCategory,
  MushafLinkType,
  SadaqahBlockKind
} from '../../data/sadaqahContent';

interface SadaqahAdminTabProps {
  onSuccessToast: (msg: string) => void;
}

const REASON_LABELS: Record<string, string> = {
  duplicate: 'تكرار صفحة',
  inaccurate: 'معلومات غير دقيقة',
  privacy: 'طلب خصوصية من الأسرة',
  offensive: 'محتوى مخالف'
};

const DUA_CATEGORY_OPTIONS: { value: DuaCategory; label: string }[] = [
  { value: 'deceased', label: 'دعاء للمتوفى' },
  { value: 'parents', label: 'دعاء للوالدين' },
  { value: 'general', label: 'جوامع الدعاء' },
  { value: 'admin', label: 'دعاء مخصص من الإدارة' }
];

const MUSHAF_TYPE_OPTIONS: { value: MushafLinkType; label: string }[] = [
  { value: 'mushaf', label: 'مصحف للقراءة' },
  { value: 'audio', label: 'تلاوات صوتية' },
  { value: 'tafsir', label: 'تفسير وتدبر' },
  { value: 'other', label: 'مورد قرآني' }
];

const BLOCK_KIND_OPTIONS: { value: SadaqahBlockKind; label: string }[] = [
  { value: 'text', label: 'نص أو فائدة دينية' },
  { value: 'link', label: 'رابط مصحف أو مورد خارجي' },
  { value: 'reminder', label: 'تذكير وإرشاد' },
  { value: 'charity', label: 'مبادرة صدقة جارية' }
];

type AdminSubTab = 'memorials' | 'edit_requests' | 'duas' | 'tasbeeh' | 'quran' | 'blocks' | 'reports';

export const SadaqahAdminTab: React.FC<SadaqahAdminTabProps> = ({ onSuccessToast }) => {
  const { adminSession, currentUser, logAdminAction } = useDirectory();
  const {
    memorials,
    entries,
    reports,
    editRequests,
    cmsConfig,
    updateCmsConfig,
    updateMemorial,
    deleteMemorial,
    reviewSadaqahEditRequest,
    deleteSadaqahEntry,
    resolveSadaqahReport
  } = useSadaqah();

  const [subTab, setSubTab] = useState<AdminSubTab>('memorials');
  const [editReqNotes, setEditReqNotes] = useState<Record<string, string>>({});
  const [reviewingReqId, setReviewingReqId] = useState<string | null>(null);

  // Form states: New Dua
  const [duaText, setDuaText] = useState('');
  const [duaSource, setDuaSource] = useState('');
  const [duaCategory, setDuaCategory] = useState<DuaCategory>('deceased');

  // Form states: New Admin Tasbeeh
  const [dhikrText, setDhikrText] = useState('');
  const [dhikrShortLabel, setDhikrShortLabel] = useState('');
  const [dhikrVirtue, setDhikrVirtue] = useState('');
  const [dhikrTarget, setDhikrTarget] = useState('33');

  // Form states: New Mushaf Link
  const [mushafTitle, setMushafTitle] = useState('');
  const [mushafUrl, setMushafUrl] = useState('');
  const [mushafDesc, setMushafDesc] = useState('');
  const [mushafType, setMushafType] = useState<MushafLinkType>('mushaf');

  // Form states: New Quran Passage
  const [passageTitle, setPassageTitle] = useState('');
  const [passageMeta, setPassageMeta] = useState('');
  const [passageVerses, setPassageVerses] = useState('');

  // Form states: New Custom Addition Block
  const [blockTitle, setBlockTitle] = useState('');
  const [blockContent, setBlockContent] = useState('');
  const [blockKind, setBlockKind] = useState<SadaqahBlockKind>('text');
  const [blockLinkUrl, setBlockLinkUrl] = useState('');
  const [blockLinkLabel, setBlockLinkLabel] = useState('');

  // Form states: Hero Settings & Charity Presets
  const [heroVerse, setHeroVerse] = useState(cmsConfig.heroVerse);
  const [heroTitle, setHeroTitle] = useState(cmsConfig.heroTitle);
  const [heroSubtitle, setHeroSubtitle] = useState(cmsConfig.heroSubtitle);
  const [newCharityPreset, setNewCharityPreset] = useState('');

  const pendingMemorials = memorials.filter(m => m.status === 'pending');
  const pendingReports = reports.filter(r => r.status === 'pending');
  const pendingEditRequests = editRequests.filter(r => r.status === 'pending');
  const reviewerName = adminSession?.name || adminSession?.email || currentUser?.displayName || 'الإدارة';

  // ---- Handlers ----
  const handleAddDua = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!duaText.trim()) return;
    const item = {
      id: `admin_dua_${Date.now()}`,
      text: duaText.trim(),
      source: duaSource.trim() || 'مضاف من الإدارة',
      category: duaCategory,
      isActive: true,
      isAdminAdded: true
    };
    const { cloudSynced } = await updateCmsConfig(prev => ({
      ...prev,
      customDuas: [item, ...(prev.customDuas || [])]
    }));
    setDuaText('');
    setDuaSource('');
    onSuccessToast(cloudSynced ? 'تمت إضافة الدعاء ونشره فورياً للجميع' : 'تم حفظ الدعاء محلياً');
  };

  const handleAddDhikr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dhikrText.trim()) return;
    const targetNum = Math.max(1, Math.min(10000, parseInt(dhikrTarget, 10) || 33));
    const item = {
      id: `admin_dhikr_${Date.now()}`,
      shortLabel: dhikrShortLabel.trim() || dhikrText.trim().slice(0, 28),
      text: dhikrText.trim(),
      virtue: dhikrVirtue.trim() || 'ذكر مضاف من إدارة شها ون',
      suggestedTarget: targetNum,
      isActive: true,
      isAdminAdded: true
    };
    const { cloudSynced } = await updateCmsConfig(prev => ({
      ...prev,
      customAdhkar: [item, ...(prev.customAdhkar || [])]
    }));
    setDhikrText('');
    setDhikrShortLabel('');
    setDhikrVirtue('');
    setDhikrTarget('33');
    onSuccessToast(cloudSynced ? 'تمت إضافة التسبيح للسبحة ونشره فورياً' : 'تم حفظ التسبيح محلياً');
  };

  const handleAddMushafLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mushafTitle.trim() || !mushafUrl.trim()) return;
    const url = mushafUrl.trim().startsWith('http') ? mushafUrl.trim() : `https://${mushafUrl.trim()}`;
    const item = {
      id: `mushaf_${Date.now()}`,
      title: mushafTitle.trim(),
      description: mushafDesc.trim(),
      url,
      type: mushafType,
      isActive: true
    };
    const { cloudSynced } = await updateCmsConfig(prev => ({
      ...prev,
      mushafLinks: [item, ...(prev.mushafLinks || [])]
    }));
    setMushafTitle('');
    setMushafUrl('');
    setMushafDesc('');
    onSuccessToast(cloudSynced ? 'تمت إضافة رابط المصحف/التلاوة ونشره فوراً' : 'تم الحفظ محلياً');
  };

  const handleAddPassage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passageTitle.trim() || !passageVerses.trim()) return;
    const item = {
      id: `passage_${Date.now()}`,
      title: passageTitle.trim(),
      surahMeta: passageMeta.trim() || 'القرآن الكريم',
      verses: passageVerses.trim(),
      isActive: true,
      isAdminAdded: true
    };
    const { cloudSynced } = await updateCmsConfig(prev => ({
      ...prev,
      customPassages: [item, ...(prev.customPassages || [])]
    }));
    setPassageTitle('');
    setPassageMeta('');
    setPassageVerses('');
    onSuccessToast(cloudSynced ? 'تمت إضافة السورة/الآيات ونشرها فوراً' : 'تم الحفظ محلياً');
  };

  const handleAddCustomBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockTitle.trim() || !blockContent.trim()) return;
    const cleanUrl = blockLinkUrl.trim()
      ? blockLinkUrl.trim().startsWith('http')
        ? blockLinkUrl.trim()
        : `https://${blockLinkUrl.trim()}`
      : undefined;
    const item = {
      id: `block_${Date.now()}`,
      title: blockTitle.trim(),
      content: blockContent.trim(),
      kind: blockKind,
      linkUrl: cleanUrl,
      linkLabel: blockLinkLabel.trim() || undefined,
      isActive: true,
      createdAt: new Date().toISOString()
    };
    const { cloudSynced } = await updateCmsConfig(prev => ({
      ...prev,
      customBlocks: [item, ...(prev.customBlocks || [])]
    }));
    setBlockTitle('');
    setBlockContent('');
    setBlockLinkUrl('');
    setBlockLinkLabel('');
    onSuccessToast(cloudSynced ? 'تمت إضافة المحتوى المخصص ونشره فوراً' : 'تم الحفظ محلياً');
  };

  const handleSaveHeroSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const { cloudSynced } = await updateCmsConfig(prev => ({
      ...prev,
      heroVerse: heroVerse.trim() || prev.heroVerse,
      heroTitle: heroTitle.trim() || prev.heroTitle,
      heroSubtitle: heroSubtitle.trim() || prev.heroSubtitle
    }));
    onSuccessToast(cloudSynced ? 'تم تحديث عناوين القسم ونشرها فوراً' : 'تم حفظ العناوين محلياً');
  };

  const handleAddCharityPreset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCharityPreset.trim()) return;
    await updateCmsConfig(prev => ({
      ...prev,
      charityPresets: [newCharityPreset.trim(), ...(prev.charityPresets || [])]
    }));
    setNewCharityPreset('');
    onSuccessToast('تمت إضافة فكرة الصدقة الجارية');
  };

  return (
    <div className="space-y-5" dir="rtl">
      {/* Header Banner */}
      <div className="rounded-3xl bg-gradient-to-l from-[#06241f] via-[#0c352e] to-slate-950 text-white p-5 border border-emerald-500/25 shadow-lg flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-black text-amber-300">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>التحكم الكامل — صدقة جارية لأهل شها</span>
          </div>
          <h3 className="font-display text-lg font-black">إدارة الصفحات والأدعية والسبحة والمصحف والإضافات</h3>
          <p className="text-xs text-emerald-100/80">
            تحكم فوري أونلاين في كل محتوى قسم الصدقة الجارية: اعتماد الصفحات، إضافة أدعية، تسبيحات مخصصة، روابط مصحف، ونصوص وإضافات.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="px-3 py-2 rounded-2xl bg-white/10 border border-white/15 text-center min-w-[70px]">
            <div className="text-lg font-black tabular-nums">{memorials.length}</div>
            <div className="text-[10px] text-emerald-100/80 font-bold">الصفحات</div>
          </div>
          <div className="px-3 py-2 rounded-2xl bg-amber-500/20 border border-amber-400/25 text-center min-w-[70px]">
            <div className="text-lg font-black tabular-nums text-amber-200">{pendingMemorials.length}</div>
            <div className="text-[10px] text-amber-100/90 font-bold">بانتظار الاعتماد</div>
          </div>
          {pendingEditRequests.length > 0 && (
            <div className="px-3 py-2 rounded-2xl bg-sky-500/20 border border-sky-400/25 text-center min-w-[70px]">
              <div className="text-lg font-black tabular-nums text-sky-200">{pendingEditRequests.length}</div>
              <div className="text-[10px] text-sky-100/90 font-bold">طلبات تعديل</div>
            </div>
          )}
          {pendingReports.length > 0 && (
            <div className="px-3 py-2 rounded-2xl bg-rose-500/20 border border-rose-400/25 text-center min-w-[70px]">
              <div className="text-lg font-black tabular-nums text-rose-200">{pendingReports.length}</div>
              <div className="text-[10px] text-rose-100/90 font-bold">بلاغات</div>
            </div>
          )}
        </div>
      </div>

      {/* 7 CMS Sub-Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'memorials' as const, label: `الصفحات (${memorials.length})`, icon: Heart },
          { id: 'edit_requests' as const, label: `طلبات التعديل (${pendingEditRequests.length})`, icon: FileEdit },
          { id: 'duas' as const, label: `الأدعية (${cmsConfig.customDuas.length}+)`, icon: BookMarked },
          { id: 'tasbeeh' as const, label: `السبحة والأذكار (${cmsConfig.customAdhkar.length}+)`, icon: Sparkles },
          { id: 'quran' as const, label: `المصحف والقرآن (${cmsConfig.mushafLinks.length})`, icon: BookOpen },
          { id: 'blocks' as const, label: `إضافات وإعدادات (${cmsConfig.customBlocks.length})`, icon: Layers },
          { id: 'reports' as const, label: `البلاغات والسجل (${pendingReports.length})`, icon: Flag }
        ].map(t => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`px-3.5 py-2 rounded-2xl text-xs font-black inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                subTab === t.id
                  ? 'bg-emerald-700 text-white shadow-sm'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-emerald-400'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* ==================== 1.5. MEMORIAL EDIT REQUESTS QUEUE ==================== */}
      {subTab === 'edit_requests' && (
        <div className="space-y-3">
          {editRequests.length === 0 ? (
            <div className="rounded-3xl bg-white dark:bg-slate-900 border border-dashed border-slate-200 dark:border-slate-700 p-8 text-center text-xs font-bold text-slate-400">
              لا توجد طلبات تعديل مرسلة لصفحات المتوفين حتى الآن.
            </div>
          ) : (
            editRequests.map(req => {
              const targetMemorial = memorials.find(m => m.id === req.memorialId);
              const isBusy = reviewingReqId === req.id;
              return (
                <div
                  key={req.id}
                  className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3 shadow-2xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-sm font-black text-slate-900 dark:text-white">{req.memorialName}</h4>
                        <span
                          className={`text-[10px] font-black px-2.5 py-0.5 rounded-full ${
                            req.status === 'pending'
                              ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                              : req.status === 'approved'
                                ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                                : 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300'
                          }`}
                        >
                          {req.status === 'pending' ? 'بانتظار الموافقة' : req.status === 'approved' ? 'تم الاعتماد والتطبيق' : 'مرفوض'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        مقدم الطلب: <strong className="text-slate-700 dark:text-slate-200">{req.requesterName}</strong> · {new Date(req.createdAt).toLocaleDateString('ar-EG')}
                      </p>
                    </div>
                  </div>

                  <div className="p-3 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/50 text-xs font-bold text-amber-900 dark:text-amber-200">
                    سبب التعديل: {req.reason}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    {req.proposedFullName && (
                      <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70">
                        <span className="text-[10px] text-slate-400 block font-bold">الاسم المقترح (الحالي: {targetMemorial?.fullName || '—'})</span>
                        <span className="font-black text-emerald-700 dark:text-emerald-300">{req.proposedFullName}</span>
                      </div>
                    )}
                    {req.proposedFamilyGroupName !== undefined && (
                      <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70">
                        <span className="text-[10px] text-slate-400 block font-bold">اسم العائلة المقترح (الحالي: {targetMemorial?.familyGroupName || 'غير محدد'})</span>
                        <span className="font-black text-emerald-700 dark:text-emerald-300">{req.proposedFamilyGroupName || 'إزالة'}</span>
                      </div>
                    )}
                    {req.proposedRelationNote !== undefined && (
                      <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70">
                        <span className="text-[10px] text-slate-400 block font-bold">صلة القرابة المقترحة</span>
                        <span className="font-black text-emerald-700 dark:text-emerald-300">{req.proposedRelationNote}</span>
                      </div>
                    )}
                    {req.proposedDeathDate !== undefined && (
                      <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70">
                        <span className="text-[10px] text-slate-400 block font-bold">تاريخ الوفاة المقترح</span>
                        <span className="font-black text-emerald-700 dark:text-emerald-300">{req.proposedDeathDate}</span>
                      </div>
                    )}
                    {req.proposedBio !== undefined && (
                      <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 sm:col-span-2">
                        <span className="text-[10px] text-slate-400 block font-bold">النبذة المقترحة</span>
                        <span className="font-bold text-slate-800 dark:text-slate-200">{req.proposedBio}</span>
                      </div>
                    )}
                  </div>

                  {req.status === 'pending' && (
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <input
                        type="text"
                        maxLength={200}
                        value={editReqNotes[req.id] || ''}
                        onChange={e => setEditReqNotes(prev => ({ ...prev, [req.id]: e.target.value }))}
                        placeholder="ملاحظة إدارية اختيارية..."
                        className="flex-1 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                      />
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={async () => {
                            setReviewingReqId(req.id);
                            try {
                              const ok = await reviewSadaqahEditRequest(req.id, 'approved', {
                                adminNote: editReqNotes[req.id],
                                reviewerName
                              });
                              if (ok) {
                                logAdminAction('APPROVE_SADAQAH_EDIT', req.memorialName, `اعتماد وتطبيق تعديل مقترح من ${req.requesterName}`);
                                onSuccessToast(`تم اعتماد وتطبيق التعديل على «${req.memorialName}»`);
                              }
                            } finally {
                              setReviewingReqId(null);
                            }
                          }}
                          className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>اعتماد وتطبيق</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={async () => {
                            setReviewingReqId(req.id);
                            try {
                              const ok = await reviewSadaqahEditRequest(req.id, 'rejected', {
                                adminNote: editReqNotes[req.id],
                                reviewerName
                              });
                              if (ok) {
                                logAdminAction('REJECT_SADAQAH_EDIT', req.memorialName, `رفض طلب تعديل من ${req.requesterName}`);
                                onSuccessToast('تم رفض طلب التعديل');
                              }
                            } finally {
                              setReviewingReqId(null);
                            }
                          }}
                          className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-xs font-black inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>رفض</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ==================== 1. MEMORIALS MODERATION ==================== */}
      {subTab === 'memorials' && (
        <div className="space-y-3">
          {memorials.length === 0 ? (
            <div className="rounded-3xl bg-white dark:bg-slate-900 border border-dashed border-slate-200 dark:border-slate-700 p-8 text-center text-xs font-bold text-slate-400">
              لا توجد صفحات تذكارية مسجلة حتى الآن.
            </div>
          ) : (
            memorials.map(m => (
              <div
                key={m.id}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3 shadow-2xs"
              >
                <div className="flex items-start gap-3 min-w-0">
                  {m.photoUrl ? (
                    <img src={m.photoUrl} alt={m.fullName} className="w-12 h-12 rounded-2xl object-cover shrink-0" />
                  ) : (
                    <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 flex items-center justify-center shrink-0">
                      <Heart className="w-5 h-5" />
                    </div>
                  )}
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-black text-slate-900 dark:text-white">{m.fullName}</h4>
                      <span
                        className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                          m.status === 'approved'
                            ? 'bg-emerald-100 text-emerald-800'
                            : m.status === 'pending'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {m.status === 'approved' ? 'معتمد' : m.status === 'pending' ? 'بانتظار المراجعة' : 'مخفي/مرفوض'}
                      </span>
                    </div>
                    {m.relationNote && <p className="text-xs text-slate-500">{m.relationNote}</p>}
                    <p className="text-[11px] text-slate-400">
                      أضافها: {m.createdByName} • {m.prayersCount + m.tasbeehCount + m.quranCount + m.charityDeedsCount} مشاركة
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  {m.status !== 'approved' && (
                    <button
                      type="button"
                      onClick={async () => {
                        await updateMemorial(m.id, { status: 'approved' });
                        onSuccessToast(`تم اعتماد ونشر صفحة «${m.fullName}»`);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black inline-flex items-center gap-1 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>اعتماد</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      await updateMemorial(m.id, { status: m.status === 'hidden' ? 'approved' : 'hidden' });
                      onSuccessToast('تم تحديث حالة ظهور الصفحة');
                    }}
                    className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                    title={m.status === 'hidden' ? 'إظهار' : 'إخفاء'}
                  >
                    {m.status === 'hidden' ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await requestConfirm({
                        title: 'حذف الصفحة التذكارية',
                        description: `هل تريد حذف صفحة «${m.fullName}» نهائياً؟`,
                        confirmLabel: 'حذف نهائي',
                        variant: 'danger'
                      });
                      if (!ok) return;
                      await deleteMemorial(m.id);
                      onSuccessToast('تم حذف الصفحة التذكارية');
                    }}
                    className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 cursor-pointer"
                    title="حذف"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* ==================== 2. DUAS CMS ==================== */}
      {subTab === 'duas' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddDua}
            className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3 shadow-2xs"
          >
            <h4 className="font-display text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-emerald-600" />
              <span>إضافة دعاء جديد لقسم الصدقة الجارية</span>
            </h4>
            <textarea
              required
              rows={3}
              value={duaText}
              onChange={e => setDuaText(e.target.value)}
              placeholder="اكتب نص الدعاء الكامل..."
              className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={duaSource}
                onChange={e => setDuaSource(e.target.value)}
                placeholder="المصدر (مثال: رواه مسلم / سورة البقرة / دعاء مأثور)"
                className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
              />
              <CustomSelect
                value={duaCategory}
                onChange={v => setDuaCategory(v as DuaCategory)}
                options={DUA_CATEGORY_OPTIONS}
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer"
            >
              نشر الدعاء فورياً
            </button>
          </form>

          {/* Admin Custom Duas */}
          {cmsConfig.customDuas.length > 0 && (
            <div className="space-y-2">
              <h5 className="text-xs font-black text-slate-600 dark:text-slate-300">الأدعية المضافة من الإدارة ({cmsConfig.customDuas.length})</h5>
              {cmsConfig.customDuas.map(d => (
                <div
                  key={d.id}
                  className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 flex items-start justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <p className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 leading-relaxed">{d.text}</p>
                    <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400">{d.source}</span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        void updateCmsConfig(prev => ({
                          ...prev,
                          customDuas: prev.customDuas.map(x => (x.id === d.id ? { ...x, isActive: x.isActive === false } : x))
                        }))
                      }
                      className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 cursor-pointer"
                      title={d.isActive === false ? 'إظهار' : 'إخفاء'}
                    >
                      {d.isActive === false ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void updateCmsConfig(prev => ({
                          ...prev,
                          customDuas: prev.customDuas.filter(x => x.id !== d.id)
                        }))
                      }
                      className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 cursor-pointer"
                      title="حذف"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Built-in Duas visibility toggles */}
          <div className="space-y-2">
            <h5 className="text-xs font-black text-slate-600 dark:text-slate-300">الأدعية المأثورة الأساسية (تحكم في الظهور)</h5>
            {AUTHENTIC_DECEASED_DUAS.map(d => {
              const hidden = cmsConfig.hiddenDefaultDuaIds.includes(d.id);
              return (
                <div
                  key={d.id}
                  className={`rounded-2xl border p-3 flex items-center justify-between gap-3 ${
                    hidden
                      ? 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 opacity-60'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <p className="text-xs font-bold text-slate-700 dark:text-slate-200 line-clamp-1">{d.text}</p>
                  <button
                    type="button"
                    onClick={() =>
                      void updateCmsConfig(prev => ({
                        ...prev,
                        hiddenDefaultDuaIds: hidden
                          ? prev.hiddenDefaultDuaIds.filter(id => id !== d.id)
                          : [...prev.hiddenDefaultDuaIds, d.id]
                      }))
                    }
                    className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-[11px] font-black text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
                  >
                    {hidden ? 'إظهار' : 'إخفاء'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== 3. TASBEEH & ADHKAR CMS ==================== */}
      {subTab === 'tasbeeh' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddDhikr}
            className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3 shadow-2xs"
          >
            <h4 className="font-display text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span>إضافة تسبيح مخصص من الإدارة (يظهر للجميع في السبحة)</span>
            </h4>
            <textarea
              required
              rows={2}
              value={dhikrText}
              onChange={e => setDhikrText(e.target.value)}
              placeholder="نص التسبيح الكامل الذي سيظهر للمستخدم بعد اختياره..."
              className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold"
            />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                value={dhikrShortLabel}
                onChange={e => setDhikrShortLabel(e.target.value)}
                placeholder="عنوان مختصر للزر (اختياري)"
                className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
              />
              <input
                type="number"
                min={1}
                max={10000}
                value={dhikrTarget}
                onChange={e => setDhikrTarget(e.target.value)}
                placeholder="الهدف (مثال: 33)"
                className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold tabular-nums"
              />
              <input
                type="text"
                value={dhikrVirtue}
                onChange={e => setDhikrVirtue(e.target.value)}
                placeholder="فضل الذكر أو المصدر (اختياري)"
                className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer"
            >
              إضافة للسبحة ونشره فوراً
            </button>
          </form>

          {cmsConfig.customAdhkar.length > 0 && (
            <div className="space-y-2">
              <h5 className="text-xs font-black text-slate-600 dark:text-slate-300">تسبيحات مخصصة من الإدارة ({cmsConfig.customAdhkar.length})</h5>
              {cmsConfig.customAdhkar.map(d => (
                <div
                  key={d.id}
                  className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 flex items-start justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="text-xs font-black text-slate-900 dark:text-white">{d.text}</div>
                    <div className="text-[11px] text-slate-500">
                      الهدف: {d.suggestedTarget} • {d.virtue}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void updateCmsConfig(prev => ({
                        ...prev,
                        customAdhkar: prev.customAdhkar.filter(x => x.id !== d.id)
                      }))
                    }
                    className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-2">
            <h5 className="text-xs font-black text-slate-600 dark:text-slate-300">الأذكار الأساسية (تحكم في الظهور)</h5>
            {AUTHENTIC_ADHKAR.map(d => {
              const hidden = cmsConfig.hiddenDefaultDhikrIds.includes(d.id);
              return (
                <div
                  key={d.id}
                  className={`rounded-2xl border p-3 flex items-center justify-between gap-3 ${
                    hidden
                      ? 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 opacity-60'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <p className="text-xs font-bold text-slate-700 dark:text-slate-200 line-clamp-1">{d.text}</p>
                  <button
                    type="button"
                    onClick={() =>
                      void updateCmsConfig(prev => ({
                        ...prev,
                        hiddenDefaultDhikrIds: hidden
                          ? prev.hiddenDefaultDhikrIds.filter(id => id !== d.id)
                          : [...prev.hiddenDefaultDhikrIds, d.id]
                      }))
                    }
                    className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-[11px] font-black text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
                  >
                    {hidden ? 'إظهار' : 'إخفاء'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== 4. QURAN & MUSHAF LINKS CMS ==================== */}
      {subTab === 'quran' && (
        <div className="space-y-5">
          {/* Add Mushaf Link */}
          <form
            onSubmit={handleAddMushafLink}
            className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3 shadow-2xs"
          >
            <h4 className="font-display text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-emerald-600" />
              <span>إضافة رابط مصحف إلكتروني أو تلاوات أو تفسير</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                value={mushafTitle}
                onChange={e => setMushafTitle(e.target.value)}
                placeholder="العنوان (مثال: مصحف المدينة المنورة)"
                className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
              />
              <CustomSelect
                value={mushafType}
                onChange={v => setMushafType(v as MushafLinkType)}
                options={MUSHAF_TYPE_OPTIONS}
              />
            </div>
            <input
              type="url"
              required
              dir="ltr"
              value={mushafUrl}
              onChange={e => setMushafUrl(e.target.value)}
              placeholder="https://quran.com/ar"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-left"
            />
            <input
              type="text"
              value={mushafDesc}
              onChange={e => setMushafDesc(e.target.value)}
              placeholder="وصف مختصر للرابط (اختياري)"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
            />
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer"
            >
              إضافة رابط المصحف ونشره فوراً
            </button>
          </form>

          {/* Existing Mushaf Links */}
          <div className="space-y-2">
            <h5 className="text-xs font-black text-slate-600 dark:text-slate-300">روابط المصحف والتلاوات الحالية ({cmsConfig.mushafLinks.length})</h5>
            {cmsConfig.mushafLinks.map(link => (
              <div
                key={link.id}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                    <span>{link.title}</span>
                    <a href={link.url} target="_blank" rel="noopener noreferrer" className="text-emerald-600">
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                  <p className="text-[11px] text-slate-500 truncate">{link.url}</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      void updateCmsConfig(prev => ({
                        ...prev,
                        mushafLinks: prev.mushafLinks.map(l => (l.id === link.id ? { ...l, isActive: !l.isActive } : l))
                      }))
                    }
                    className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 cursor-pointer"
                  >
                    {link.isActive ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void updateCmsConfig(prev => ({
                        ...prev,
                        mushafLinks: prev.mushafLinks.filter(l => l.id !== link.id)
                      }))
                    }
                    className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Add Custom Quran Passage */}
          <form
            onSubmit={handleAddPassage}
            className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3 shadow-2xs"
          >
            <h4 className="font-display text-sm font-black text-slate-900 dark:text-white">
              إضافة سورة أو آيات للقراءة المباشرة داخل الصفحة
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                value={passageTitle}
                onChange={e => setPassageTitle(e.target.value)}
                placeholder="اسم السورة أو الآيات (مثال: سورة الملك - أوائل السورة)"
                className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
              />
              <input
                type="text"
                value={passageMeta}
                onChange={e => setPassageMeta(e.target.value)}
                placeholder="تفاصيل (مثال: مكية • الآيات 1-5)"
                className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
              />
            </div>
            <textarea
              required
              rows={3}
              value={passageVerses}
              onChange={e => setPassageVerses(e.target.value)}
              placeholder="اكتب الآيات الكريمة مضبوطة بالتشكيل..."
              className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold"
            />
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer"
            >
              إضافة السورة / الآيات
            </button>
          </form>

          {cmsConfig.customPassages.length > 0 && (
            <div className="space-y-2">
              {cmsConfig.customPassages.map(p => (
                <div key={p.id} className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-slate-900 dark:text-white">{p.title} — {p.surahMeta}</span>
                  <button
                    type="button"
                    onClick={() =>
                      void updateCmsConfig(prev => ({
                        ...prev,
                        customPassages: prev.customPassages.filter(x => x.id !== p.id)
                      }))
                    }
                    className="p-1.5 rounded-xl bg-rose-50 text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Built-in passages toggles */}
          <div className="space-y-2">
            <h5 className="text-xs font-black text-slate-600 dark:text-slate-300">السور الأساسية (تحكم في الظهور)</h5>
            {QURAN_PASSAGES.map(p => {
              const hidden = cmsConfig.hiddenDefaultPassageIds.includes(p.id);
              return (
                <div key={p.id} className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{p.title} ({p.surahMeta})</span>
                  <button
                    type="button"
                    onClick={() =>
                      void updateCmsConfig(prev => ({
                        ...prev,
                        hiddenDefaultPassageIds: hidden
                          ? prev.hiddenDefaultPassageIds.filter(id => id !== p.id)
                          : [...prev.hiddenDefaultPassageIds, p.id]
                      }))
                    }
                    className="px-3 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-[11px] font-black cursor-pointer"
                  >
                    {hidden ? 'إظهار' : 'إخفاء'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== 5. CUSTOM ADDITIONS & HERO SETTINGS ==================== */}
      {subTab === 'blocks' && (
        <div className="space-y-5">
          {/* Add Any Custom Block */}
          <form
            onSubmit={handleAddCustomBlock}
            className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3 shadow-2xs"
          >
            <h4 className="font-display text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-emerald-600" />
              <span>إضافة محتوى حر (نص / رابط / فائدة / مبادرة صدقة جارية)</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                value={blockTitle}
                onChange={e => setBlockTitle(e.target.value)}
                placeholder="عنوان البطاقة أو الإضافة"
                className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
              />
              <CustomSelect
                value={blockKind}
                onChange={v => setBlockKind(v as SadaqahBlockKind)}
                options={BLOCK_KIND_OPTIONS}
              />
            </div>
            <textarea
              required
              rows={3}
              value={blockContent}
              onChange={e => setBlockContent(e.target.value)}
              placeholder="اكتب النص أو التفاصيل أو الفائدة الدينية..."
              className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="url"
                dir="ltr"
                value={blockLinkUrl}
                onChange={e => setBlockLinkUrl(e.target.value)}
                placeholder="رابط اختياري (https://...)"
                className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-left"
              />
              <input
                type="text"
                value={blockLinkLabel}
                onChange={e => setBlockLinkLabel(e.target.value)}
                placeholder="نص زر الرابط (مثال: فتح المصحف / قراءة المزيد)"
                className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer"
            >
              نشر الإضافة في قسم الصدقة الجارية
            </button>
          </form>

          {cmsConfig.customBlocks.length > 0 && (
            <div className="space-y-2">
              {cmsConfig.customBlocks.map(b => (
                <div key={b.id} className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="text-xs font-black text-slate-900 dark:text-white">{b.title}</div>
                    <p className="text-xs text-slate-500 line-clamp-2">{b.content}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void updateCmsConfig(prev => ({
                        ...prev,
                        customBlocks: prev.customBlocks.filter(x => x.id !== b.id)
                      }))
                    }
                    className="p-2 rounded-xl bg-rose-50 text-rose-600 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Charity Presets */}
          <form
            onSubmit={handleAddCharityPreset}
            className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3 shadow-2xs"
          >
            <h4 className="font-display text-sm font-black text-slate-900 dark:text-white">
              أفكار الصدقة الجارية المقترحة
            </h4>
            <div className="flex gap-2">
              <input
                type="text"
                value={newCharityPreset}
                onChange={e => setNewCharityPreset(e.target.value)}
                placeholder="أضف فكرة صدقة جارية جديدة..."
                className="flex-1 px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
              />
              <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-black cursor-pointer">
                إضافة
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {cmsConfig.charityPresets.map((preset, idx) => (
                <span
                  key={`${preset}_${idx}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 text-[11px] font-bold"
                >
                  <span>{preset}</span>
                  <button
                    type="button"
                    onClick={() =>
                      void updateCmsConfig(prev => ({
                        ...prev,
                        charityPresets: prev.charityPresets.filter((_, i) => i !== idx)
                      }))
                    }
                    className="text-rose-500 cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          </form>

          {/* Hero Text Settings */}
          <form
            onSubmit={handleSaveHeroSettings}
            className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3 shadow-2xs"
          >
            <h4 className="font-display text-sm font-black text-slate-900 dark:text-white">
              تعديل نصوص وعناوين واجهة القسم
            </h4>
            <input
              type="text"
              value={heroVerse}
              onChange={e => setHeroVerse(e.target.value)}
              placeholder="الآية أو الشعار العلوي"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
            />
            <input
              type="text"
              value={heroTitle}
              onChange={e => setHeroTitle(e.target.value)}
              placeholder="عنوان القسم"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
            />
            <textarea
              rows={2}
              value={heroSubtitle}
              onChange={e => setHeroSubtitle(e.target.value)}
              placeholder="الوصف الترحيبي للقسم"
              className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
            />
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>حفظ العناوين ونشرها</span>
            </button>
          </form>
        </div>
      )}

      {/* ==================== 6. REPORTS & ENTRIES MODERATION ==================== */}
      {subTab === 'reports' && (
        <div className="space-y-5">
          <div className="space-y-2.5">
            <h4 className="text-xs font-black text-slate-700 dark:text-slate-200">
              بلاغات الخصوصية والتكرار ({reports.length})
            </h4>
            {reports.length === 0 ? (
              <div className="rounded-3xl bg-white dark:bg-slate-900 border border-dashed border-slate-200 dark:border-slate-700 p-6 text-center text-xs font-bold text-slate-400">
                لا توجد بلاغات حالياً.
              </div>
            ) : (
              reports.map(r => (
                <div
                  key={r.id}
                  className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Flag className="w-4 h-4 text-rose-500" />
                      <span className="text-xs font-black text-slate-900 dark:text-white">{r.memorialName}</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700">
                        {REASON_LABELS[r.reason] || r.reason}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{r.details}</p>
                  </div>
                  {r.status === 'pending' ? (
                    <button
                      type="button"
                      onClick={async () => {
                        await resolveSadaqahReport(r.id);
                        onSuccessToast('تم إغلاق البلاغ بعد المراجعة');
                      }}
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-black cursor-pointer"
                    >
                      تمت المعالجة
                    </button>
                  ) : (
                    <span className="text-[11px] font-bold text-emerald-600 inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      مغلق
                    </span>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="space-y-2.5">
            <h4 className="text-xs font-black text-slate-700 dark:text-slate-200">
              سجل الدعوات والمشاركات ({entries.length})
            </h4>
            {entries.length === 0 ? (
              <div className="rounded-3xl bg-white dark:bg-slate-900 border border-dashed border-slate-200 dark:border-slate-700 p-6 text-center text-xs font-bold text-slate-400">
                لا توجد دعوات أو مشاركات مسجلة بعد.
              </div>
            ) : (
              entries.slice(0, 40).map(e => (
                <div
                  key={e.id}
                  className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 flex items-start justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="text-[11px] font-black text-emerald-700 dark:text-emerald-400">
                      {e.authorName} • {new Date(e.createdAt).toLocaleDateString('ar-EG')}
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-200">{e.text}</p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteSadaqahEntry(e.id);
                      onSuccessToast('تم حذف المشاركة من السجل');
                    }}
                    className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 cursor-pointer shrink-0"
                    title="حذف المشاركة"
                  >
                    <XCircle className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
