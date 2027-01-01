import React, { useMemo, useState } from 'react';
import {
  CalendarCheck2,
  CheckCircle2,
  Clock,
  ExternalLink,
  Lock,
  Palette,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Unlock,
  XCircle
} from 'lucide-react';
import { useDirectory } from '../../context/DirectoryContext';
import type { Listing, InAppBookingApprovalStatus } from '../../types';
import {
  BOOKING_APPROVAL_META,
  PROFILE_LAYOUT_PRESETS,
  CONTACT_STYLE_OPTIONS,
  isListingCustomized,
  resolveListingBookingEligibility,
  resolveListingProfileConfig
} from '../../utils/profileCustomization';
import { EditProfileModal } from '../modals/EditProfileModal';
import { navigateTo } from '../../utils/navigation';
import { requestConfirm } from '../../lib/notify';

interface ProfileControlsAdminTabProps {
  onShowToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

type FilterMode = 'pending' | 'approved' | 'locked' | 'customized' | 'all';

export const ProfileControlsAdminTab: React.FC<ProfileControlsAdminTabProps> = ({ onShowToast }) => {
  const { listings, categories, updateListingProfile, adminSession, currentUser, logAdminAction } = useDirectory();

  const [filterMode, setFilterMode] = useState<FilterMode>('pending');
  const [searchQuery, setSearchQuery] = useState('');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingListing, setEditingListing] = useState<Listing | null>(null);

  const reviewerLabel = adminSession?.name || adminSession?.email || currentUser?.displayName || 'الإدارة';

  const stats = useMemo(() => {
    let pending = 0;
    let activeBooking = 0;
    let locked = 0;
    let customized = 0;
    for (const l of listings) {
      const cfg = resolveListingProfileConfig(l);
      const elig = resolveListingBookingEligibility(l);
      if (cfg.inAppBookingApproval === 'pending') pending++;
      if (elig.canVisitorsBook) activeBooking++;
      if (cfg.inAppBookingAdminLocked || cfg.inAppBookingApproval === 'disabled_by_admin') locked++;
      if (isListingCustomized(l)) customized++;
    }
    return { pending, activeBooking, locked, customized };
  }, [listings]);

  const filteredListings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return listings.filter(l => {
      const cfg = resolveListingProfileConfig(l);
      const elig = resolveListingBookingEligibility(l);

      if (filterMode === 'pending' && cfg.inAppBookingApproval !== 'pending') return false;
      if (filterMode === 'approved' && !elig.canVisitorsBook && cfg.inAppBookingApproval !== 'approved') return false;
      if (filterMode === 'locked' && !cfg.inAppBookingAdminLocked && cfg.inAppBookingApproval !== 'disabled_by_admin') return false;
      if (filterMode === 'customized' && !isListingCustomized(l)) return false;

      if (q) {
        const catName = categories.find(c => c.id === l.categoryId)?.nameAr || '';
        return (
          l.name.toLowerCase().includes(q) ||
          (l.phone || '').toLowerCase().includes(q) ||
          (l.titleOrSpecialty || '').toLowerCase().includes(q) ||
          catName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [listings, categories, filterMode, searchQuery]);

  const applyBookingDecision = async (
    listing: Listing,
    nextStatus: InAppBookingApprovalStatus,
    options: { enabled: boolean; locked: boolean; actionCode: string; actionLabel: string }
  ) => {
    setBusyId(listing.id);
    try {
      const prev = resolveListingProfileConfig(listing);
      const adminNote = (noteDrafts[listing.id] ?? prev.inAppBookingAdminNote ?? '').trim().slice(0, 240);
      const nextCfg = {
        ...prev,
        inAppBookingApproval: nextStatus,
        inAppBookingEnabled: options.enabled,
        inAppBookingAdminLocked: options.locked,
        inAppBookingAdminNote: adminNote,
        inAppBookingReviewedBy: reviewerLabel,
        inAppBookingReviewedAt: new Date().toISOString()
      };
      const ok = await updateListingProfile(listing.id, { profileConfig: nextCfg });
      if (ok) {
        logAdminAction(
          options.actionCode,
          listing.name,
          `${options.actionLabel}${adminNote ? ` — ملاحظة: ${adminNote}` : ''}`
        );
        onShowToast(`تم ${options.actionLabel} لـ «${listing.name}»`, 'success');
      } else {
        onShowToast('تعذر تنفيذ القرار حالياً', 'error');
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleResetVisualConfig = async (listing: Listing) => {
    const confirmed = await requestConfirm({
      title: 'إعادة ضبط مظهر الصفحة',
      description: `هل تريد إعادة تخطيط وألوان وترتيب أقسام «${listing.name}» إلى الوضع الافتراضي مع الاحتفاظ بحالة موافقة الحجز؟`,
      confirmLabel: 'إعادة الضبط',
      variant: 'warning'
    });
    if (!confirmed) return;

    setBusyId(listing.id);
    try {
      const prev = resolveListingProfileConfig(listing);
      const ok = await updateListingProfile(listing.id, {
        profileConfig: {
          inAppBookingApproval: prev.inAppBookingApproval,
          inAppBookingEnabled: prev.inAppBookingEnabled,
          inAppBookingAdminLocked: prev.inAppBookingAdminLocked,
          inAppBookingAdminNote: prev.inAppBookingAdminNote,
          inAppBookingReviewedBy: reviewerLabel,
          inAppBookingReviewedAt: new Date().toISOString()
        }
      });
      if (ok) {
        logAdminAction('RESET_PROFILE_STYLE', listing.name, 'إعادة ضبط تخصيص الصفحة للافتراضي');
        onShowToast(`تمت إعادة ضبط مظهر «${listing.name}» للافتراضي`, 'success');
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5" dir="rtl">
      {/* Header & KPIs */}
      <div className="p-5 rounded-3xl bg-gradient-to-br from-[#062823] via-[#0b3b33] to-slate-950 text-white border border-emerald-500/30 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center text-amber-300">
              <SlidersHorizontal className="w-5 h-5" />
            </span>
            <div>
              <h2 className="font-display text-base sm:text-lg font-black">
                إدارة صفحات الخدمات وموافقات الحجز والطلب
              </h2>
              <p className="text-[11.5px] text-emerald-100/80">
                مراجعة طلبات تفعيل الحجز والطلب داخل التطبيق، والتحكم في قفلها أو تخصيص مظهر أي صفحة
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            { label: 'طلبات تفعيل معلقة', value: stats.pending, icon: Clock, tone: 'text-amber-300', filter: 'pending' as FilterMode },
            { label: 'صفحات مفعّلة للحجز', value: stats.activeBooking, icon: CalendarCheck2, tone: 'text-emerald-300', filter: 'approved' as FilterMode },
            { label: 'موقوفة إدارياً', value: stats.locked, icon: Lock, tone: 'text-rose-300', filter: 'locked' as FilterMode },
            { label: 'صفحات مخصّصة', value: stats.customized, icon: Palette, tone: 'text-sky-300', filter: 'customized' as FilterMode }
          ].map(card => {
            const Icon = card.icon;
            return (
              <button
                key={card.label}
                type="button"
                onClick={() => setFilterMode(card.filter)}
                className={`p-3 rounded-2xl border text-right transition-all cursor-pointer ${
                  filterMode === card.filter
                    ? 'bg-white/20 border-amber-300/60'
                    : 'bg-white/10 border-white/10 hover:bg-white/15'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] text-emerald-100/80 font-bold">
                  <span>{card.label}</span>
                  <Icon className={`w-4 h-4 ${card.tone}`} />
                </div>
                <div className="text-xl font-black mt-1 tabular-nums">{card.value}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Filters & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5 flex-wrap">
          {([
            { id: 'pending', label: `المعلقة (${stats.pending})` },
            { id: 'approved', label: `المفعّلة (${stats.activeBooking})` },
            { id: 'locked', label: `الموقوفة (${stats.locked})` },
            { id: 'customized', label: `المخصّصة (${stats.customized})` },
            { id: 'all', label: `الكل (${listings.length})` }
          ] as { id: FilterMode; label: string }[]).map(f => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterMode(f.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer transition-all ${
                filterMode === f.id
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="ابحث باسم النشاط أو الهاتف..."
            className="w-full pr-9 pl-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold focus:outline-none focus:border-emerald-500"
          />
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
      </div>

      {/* Listings Governance List */}
      {filteredListings.length === 0 ? (
        <div className="p-10 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-2">
          <ShieldCheck className="w-10 h-10 text-emerald-500/70 mx-auto" />
          <p className="text-sm font-black text-slate-800 dark:text-white">
            لا توجد عناصر مطابقة في هذا التصنيف حالياً
          </p>
          <p className="text-xs text-slate-500">
            جرّب التبديل إلى «الكل» للتحكم المباشر في أي صفحة خدمة أو تفعيل الحجز لها.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredListings.slice(0, 60).map(item => {
            const cfg = resolveListingProfileConfig(item);
            const elig = resolveListingBookingEligibility(item);
            const badge = BOOKING_APPROVAL_META[cfg.inAppBookingApproval];
            const cat = categories.find(c => c.id === item.categoryId);
            const layoutLabel = PROFILE_LAYOUT_PRESETS.find(p => p.id === cfg.layoutStyle)?.labelAr || cfg.layoutStyle;
            const contactLabel = CONTACT_STYLE_OPTIONS.find(c => c.id === cfg.contactStyle)?.labelAr || cfg.contactStyle;
            const isBusy = busyId === item.id;

            return (
              <div
                key={item.id}
                className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-black text-slate-900 dark:text-white">{item.name}</h3>
                      {cat && (
                        <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                          {cat.nameAr}
                        </span>
                      )}
                      <span className={`text-[10.5px] font-black px-2.5 py-0.5 rounded-full border ${badge.badgeClass}`}>
                        {badge.labelAr}
                      </span>
                      {elig.canVisitorsBook && (
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-600 text-white">
                          ظاهر للزوار الآن
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                      <span>التخطيط: <strong className="text-slate-700 dark:text-slate-200">{layoutLabel}</strong></span>
                      <span>التواصل: <strong className="text-slate-700 dark:text-slate-200">{contactLabel}</strong></span>
                      <span>الأقسام المخفية: <strong className="text-slate-700 dark:text-slate-200">{cfg.hiddenSections.length}</strong></span>
                      {item.ownerUserId && <span className="text-emerald-700 dark:text-emerald-400 font-bold">مملوكة لمقدم خدمة</span>}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                    <button
                      type="button"
                      onClick={() => navigateTo({ page: 'listing', listingId: item.id })}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>معاينة</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingListing(item)}
                      className="px-2.5 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>تخصيص كامل</span>
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleResetVisualConfig(item)}
                      className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-amber-600 cursor-pointer"
                      title="إعادة ضبط المظهر للافتراضي"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Admin Note + Decision Buttons */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <input
                    type="text"
                    maxLength={240}
                    value={noteDrafts[item.id] ?? cfg.inAppBookingAdminNote ?? ''}
                    onChange={e => setNoteDrafts(prev => ({ ...prev, [item.id]: e.target.value }))}
                    placeholder="ملاحظة إدارية اختيارية لصاحب الصفحة..."
                    className="flex-1 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                  />

                  <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        applyBookingDecision(item, 'approved', {
                          enabled: true,
                          locked: false,
                          actionCode: 'APPROVE_LISTING_BOOKING',
                          actionLabel: 'اعتماد وتفعيل الحجز والطلب'
                        })
                      }
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black inline-flex items-center gap-1 disabled:opacity-50 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>اعتماد وتفعيل</span>
                    </button>

                    {cfg.inAppBookingApproval === 'pending' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          applyBookingDecision(item, 'rejected', {
                            enabled: false,
                            locked: false,
                            actionCode: 'REJECT_LISTING_BOOKING',
                            actionLabel: 'رفض طلب تفعيل الحجز'
                          })
                        }
                        className="px-3 py-1.5 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800 text-[11px] font-black inline-flex items-center gap-1 disabled:opacity-50 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>رفض</span>
                      </button>
                    )}

                    {cfg.inAppBookingAdminLocked || cfg.inAppBookingApproval === 'disabled_by_admin' ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          applyBookingDecision(item, 'not_requested', {
                            enabled: false,
                            locked: false,
                            actionCode: 'UNLOCK_LISTING_BOOKING',
                            actionLabel: 'فتح القفل الإداري للحجز'
                          })
                        }
                        className="px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-white text-[11px] font-black inline-flex items-center gap-1 disabled:opacity-50 cursor-pointer"
                      >
                        <Unlock className="w-3.5 h-3.5" />
                        <span>فتح القفل</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          applyBookingDecision(item, 'disabled_by_admin', {
                            enabled: false,
                            locked: true,
                            actionCode: 'LOCK_LISTING_BOOKING',
                            actionLabel: 'إيقاف وقفل الحجز إدارياً'
                          })
                        }
                        className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-[11px] font-black inline-flex items-center gap-1 disabled:opacity-50 cursor-pointer"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>إيقاف وقفل</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {editingListing && (
        <EditProfileModal
          isOpen={Boolean(editingListing)}
          onClose={() => setEditingListing(null)}
          listing={editingListing}
          isAdmin={true}
          onSave={async (updates) => updateListingProfile(editingListing.id, updates)}
          onShowToast={onShowToast}
        />
      )}
    </div>
  );
};
