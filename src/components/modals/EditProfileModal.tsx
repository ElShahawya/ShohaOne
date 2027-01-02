import React, { useState, useRef, useMemo } from 'react';
import {
  X,
  Upload,
  Image as ImageIcon,
  Check,
  AlertCircle,
  Trash2,
  ExternalLink,
  Plus,
  RefreshCw,
  Camera,
  Layers,
  Phone,
  MapPin,
  Clock,
  Save,
  Share2,
  Palette,
  SlidersHorizontal,
  CalendarCheck2,
  Eye,
  EyeOff,
  ArrowUp,
  ArrowDown,
  ShieldCheck,
  Lock,
  Sparkles,
  Megaphone
} from 'lucide-react';
import {
  Listing,
  ListingSocialLink,
  ListingProfileConfig,
  ProfileLayoutStyle,
  ProfileAccentTone,
  ProfileContactStyle,
  ProfilePrimaryAction,
  ProfileSectionKey,
  BookingModeOverride,
  InAppBookingApprovalStatus
} from '../../types';
import { CustomSelect } from '../common/CustomSelect';
import { ModalPortal } from '../common/ModalPortal';
import {
  SocialPlatformIcon,
  getSocialIconContainerClass
} from '../common/SocialPlatformIcon';
import {
  optimizeProfileImage,
  validateAndProbeImageUrl,
  formatFileSize,
  CompressionResult
} from '../../utils/imageOptimizer';
import {
  SOCIAL_PLATFORMS,
  SocialPlatformKey,
  sanitizeSocialLinks,
  detectPlatformFromUrl
} from '../../utils/socialPlatforms';
import {
  BOOKING_APPROVAL_META,
  CONTACT_STYLE_OPTIONS,
  PROFILE_ACCENT_THEMES,
  PROFILE_LAYOUT_PRESETS,
  PROFILE_SECTION_META,
  buildSafeOwnerProfileConfig,
  resolveListingProfileConfig
} from '../../utils/profileCustomization';

interface EditProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  listing: Listing;
  isAdmin?: boolean;
  onSave: (updates: Partial<Listing>) => Promise<boolean>;
  onShowToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

type ModalTab = 'design' | 'sections' | 'booking' | 'social' | 'media' | 'info';

const BOOKING_MODE_OPTIONS: { value: BookingModeOverride; label: string }[] = [
  { value: 'auto', label: 'تلقائي حسب قسم النشاط' },
  { value: 'doctor_appointment', label: 'حجز كشف طبي ورقم دور' },
  { value: 'lab_booking', label: 'حجز تحليل أو سحب منزلي' },
  { value: 'food_order', label: 'طلب وجبات ومنيو مطعم' },
  { value: 'store_order', label: 'طلب منتجات من محل / بقالة' },
  { value: 'pharmacy_order', label: 'طلب أدوية ومستلزمات من صيدلية' },
  { value: 'transport_request', label: 'طلب مشوار أو توصيل' },
  { value: 'service_booking', label: 'حجز موعد أو طلب خدمة عامة' }
];

const AVAILABILITY_OPTIONS: { value: NonNullable<Listing['availabilityStatus']>; label: string }[] = [
  { value: 'open_now', label: 'مفتوح الآن' },
  { value: 'accepting_requests', label: 'يستقبل الطلبات والحجوزات' },
  { value: 'out_of_hours', label: 'خارج أوقات العمل' },
  { value: 'closed', label: 'مغلق حالياً' }
];

export const EditProfileModal: React.FC<EditProfileModalProps> = ({
  isOpen,
  onClose,
  listing,
  isAdmin = false,
  onSave,
  onShowToast
}) => {
  const initialCfg = useMemo(() => resolveListingProfileConfig(listing), [listing]);

  const [activeTab, setActiveTab] = useState<ModalTab>('design');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Basic Info State
  const [name, setName] = useState(listing.name || '');
  const [titleOrSpecialty, setTitleOrSpecialty] = useState(listing.titleOrSpecialty || '');
  const [phone, setPhone] = useState(listing.phone || '');
  const [whatsapp, setWhatsapp] = useState(listing.whatsapp || '');
  const [secondaryPhone, setSecondaryPhone] = useState(listing.secondaryPhone || '');
  const [email, setEmail] = useState(listing.email || '');
  const [address, setAddress] = useState(listing.address || '');
  const [workingHours, setWorkingHours] = useState(listing.workingHours || '');
  const [availabilityStatus, setAvailabilityStatus] = useState<NonNullable<Listing['availabilityStatus']>>(
    listing.availabilityStatus || (listing.isOpenNow === false ? 'closed' : 'open_now')
  );
  const [deliveryAvailable, setDeliveryAvailable] = useState(Boolean(listing.deliveryAvailable));
  const [description, setDescription] = useState(listing.description || '');

  // Profile Customization State
  const [layoutStyle, setLayoutStyle] = useState<ProfileLayoutStyle>(initialCfg.layoutStyle);
  const [accentTone, setAccentTone] = useState<ProfileAccentTone>(initialCfg.accentTone);
  const [contactStyle, setContactStyle] = useState<ProfileContactStyle>(initialCfg.contactStyle);
  const [primaryAction, setPrimaryAction] = useState<ProfilePrimaryAction>(initialCfg.primaryAction);
  const [coverHeight, setCoverHeight] = useState<'compact' | 'standard' | 'hero'>(initialCfg.coverHeight);
  const [welcomeBanner, setWelcomeBanner] = useState(initialCfg.welcomeBanner);
  const [highlights, setHighlights] = useState<string[]>(initialCfg.highlights);
  const [newHighlight, setNewHighlight] = useState('');

  // Sections & Channel Visibility State
  const [sectionOrder, setSectionOrder] = useState<ProfileSectionKey[]>(initialCfg.sectionOrder);
  const [hiddenSections, setHiddenSections] = useState<ProfileSectionKey[]>(initialCfg.hiddenSections);
  const [showPhone, setShowPhone] = useState(initialCfg.showPhone);
  const [showWhatsapp, setShowWhatsapp] = useState(initialCfg.showWhatsapp);
  const [showSecondaryPhone, setShowSecondaryPhone] = useState(initialCfg.showSecondaryPhone);
  const [showSocialLinks, setShowSocialLinks] = useState(initialCfg.showSocialLinks);
  const [showEmail, setShowEmail] = useState(initialCfg.showEmail);
  const [showMapDirections, setShowMapDirections] = useState(initialCfg.showMapDirections);
  const [showMetrics, setShowMetrics] = useState(initialCfg.showMetrics);

  // Booking & Ordering Governance State
  const [inAppBookingEnabled, setInAppBookingEnabled] = useState(initialCfg.inAppBookingEnabled);
  const [bookingModeOverride, setBookingModeOverride] = useState<BookingModeOverride>(initialCfg.bookingModeOverride);
  const [customCtaLabel, setCustomCtaLabel] = useState(initialCfg.customCtaLabel);
  const [bookingNote, setBookingNote] = useState(initialCfg.bookingNote);
  const [inAppBookingApproval, setInAppBookingApproval] = useState<InAppBookingApprovalStatus>(
    initialCfg.inAppBookingApproval
  );
  const [inAppBookingAdminLocked, setInAppBookingAdminLocked] = useState(initialCfg.inAppBookingAdminLocked);
  const [inAppBookingAdminNote, setInAppBookingAdminNote] = useState(initialCfg.inAppBookingAdminNote);

  // Media State
  const [coverImageUrl, setCoverImageUrl] = useState(listing.coverImageUrl || '');
  const [coverMode, setCoverMode] = useState<'upload' | 'url'>('upload');
  const [coverUrlInput, setCoverUrlInput] = useState('');
  const [coverCompressInfo, setCoverCompressInfo] = useState<CompressionResult | null>(null);
  const [isProcessingCover, setIsProcessingCover] = useState(false);
  const [coverError, setCoverError] = useState<string | null>(null);

  const [imageUrl, setImageUrl] = useState(listing.imageUrl || '');
  const [avatarMode, setAvatarMode] = useState<'upload' | 'url'>('upload');
  const [avatarUrlInput, setAvatarUrlInput] = useState('');
  const [avatarCompressInfo, setAvatarCompressInfo] = useState<CompressionResult | null>(null);
  const [isProcessingAvatar, setIsProcessingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  // Social Links State
  const [socialLinks, setSocialLinks] = useState<ListingSocialLink[]>(() => {
    const list: ListingSocialLink[] = listing.socialLinks ? [...listing.socialLinks] : [];
    const ensure = (url: string | undefined, title: string, icon: SocialPlatformKey) => {
      if (url && !list.some(l => l.url === url)) list.push({ title, url, icon });
    };
    ensure(listing.facebookUrl, 'فيسبوك', 'facebook');
    ensure(listing.instagramUrl, 'انستجرام', 'instagram');
    ensure(listing.telegramUrl, 'تيليجرام', 'telegram');
    ensure(listing.websiteUrl, 'الموقع الإلكتروني', 'website');
    ensure(listing.tiktokUrl, 'تيك توك', 'tiktok');
    ensure(listing.youtubeUrl, 'يوتيوب', 'youtube');
    ensure(listing.linkedinUrl, 'لينكد إن', 'linkedin');
    return list;
  });

  const [selectedPlatform, setSelectedPlatform] = useState<SocialPlatformKey>('facebook');
  const [linkInput, setLinkInput] = useState('');
  const [customTitle, setCustomTitle] = useState('');

  const coverFileInputRef = useRef<HTMLInputElement>(null);
  const avatarFileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  // Helpers for sections
  const toggleSectionVisibility = (key: ProfileSectionKey) => {
    setHiddenSections(prev =>
      prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
    );
  };

  const moveSection = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= sectionOrder.length) return;
    const next = [...sectionOrder];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    setSectionOrder(next);
  };

  const handleAddHighlight = () => {
    const clean = newHighlight.trim().slice(0, 40);
    if (!clean) return;
    if (highlights.length >= 4) {
      onShowToast('الحد الأقصى 4 مميزات مختصرة', 'info');
      return;
    }
    if (highlights.includes(clean)) return;
    setHighlights(prev => [...prev, clean]);
    setNewHighlight('');
  };

  // Media Handlers
  const handleCoverFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCoverError(null);
    setIsProcessingCover(true);
    try {
      const res = await optimizeProfileImage(file, 'cover');
      setCoverImageUrl(res.dataUrl);
      setCoverCompressInfo(res);
      onShowToast(`تم ضغط صورة الغلاف (${formatFileSize(res.compressedSizeBytes)})`, 'success');
    } catch (err: any) {
      setCoverError(err.message || 'تعذر معالجة صورة الغلاف');
      onShowToast(err.message || 'فشل رفع الغلاف', 'error');
    } finally {
      setIsProcessingCover(false);
      if (coverFileInputRef.current) coverFileInputRef.current.value = '';
    }
  };

  const handleApplyCoverUrl = async () => {
    if (!coverUrlInput.trim()) return;
    setCoverError(null);
    setIsProcessingCover(true);
    try {
      const probe = await validateAndProbeImageUrl(coverUrlInput.trim());
      if (!probe.valid) {
        setCoverError(probe.error || 'الرابط غير صالح');
      } else {
        setCoverImageUrl(coverUrlInput.trim());
        setCoverCompressInfo(null);
        setCoverUrlInput('');
        onShowToast('تم التحقق من رابط الغلاف', 'success');
      }
    } catch {
      setCoverError('تعذر التحقق من الرابط');
    } finally {
      setIsProcessingCover(false);
    }
  };

  const handleAvatarFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarError(null);
    setIsProcessingAvatar(true);
    try {
      const res = await optimizeProfileImage(file, 'avatar');
      setImageUrl(res.dataUrl);
      setAvatarCompressInfo(res);
      onShowToast(`تم ضغط الصورة (${formatFileSize(res.compressedSizeBytes)})`, 'success');
    } catch (err: any) {
      setAvatarError(err.message || 'تعذر معالجة الصورة');
      onShowToast(err.message || 'فشل رفع الصورة', 'error');
    } finally {
      setIsProcessingAvatar(false);
      if (avatarFileInputRef.current) avatarFileInputRef.current.value = '';
    }
  };

  const handleApplyAvatarUrl = async () => {
    if (!avatarUrlInput.trim()) return;
    setAvatarError(null);
    setIsProcessingAvatar(true);
    try {
      const probe = await validateAndProbeImageUrl(avatarUrlInput.trim());
      if (!probe.valid) {
        setAvatarError(probe.error || 'الرابط غير صالح');
      } else {
        setImageUrl(avatarUrlInput.trim());
        setAvatarCompressInfo(null);
        setAvatarUrlInput('');
        onShowToast('تم التحقق من رابط الصورة', 'success');
      }
    } catch {
      setAvatarError('تعذر التحقق من الرابط');
    } finally {
      setIsProcessingAvatar(false);
    }
  };

  // Social Link Handlers
  const handleAddSocialLink = () => {
    if (!linkInput.trim()) {
      onShowToast('أدخل الرابط أو اسم المستخدم أولاً', 'error');
      return;
    }
    const platformConfig = SOCIAL_PLATFORMS[selectedPlatform];
    const formattedUrl = platformConfig.formatUrl(linkInput.trim());
    if (!platformConfig.isValid(linkInput.trim())) {
      onShowToast('صيغة الرابط غير صحيحة', 'error');
      return;
    }
    const finalTitle = customTitle.trim() || platformConfig.nameAr.split(' ')[0];
    if (socialLinks.some(l => l.url.toLowerCase() === formattedUrl.toLowerCase())) {
      onShowToast('هذا الرابط مضاف بالفعل', 'info');
      return;
    }
    setSocialLinks(prev => [...prev, { title: finalTitle, url: formattedUrl, icon: platformConfig.key }]);
    setLinkInput('');
    setCustomTitle('');
    onShowToast(`تمت إضافة رابط ${finalTitle}`, 'success');
  };

  const handleRequestBookingActivation = () => {
    if (inAppBookingAdminLocked) {
      onShowToast('ميزة الحجز مقفولة إدارياً لهذه الصفحة حالياً', 'error');
      return;
    }
    setInAppBookingApproval('pending');
    setInAppBookingEnabled(true);
    onShowToast('تم تجهيز طلب تفعيل الحجز — اضغط "حفظ التعديلات" لإرساله للإدارة', 'info');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      onShowToast('يُرجى كتابة اسم الصفحة أو النشاط', 'error');
      setActiveTab('info');
      return;
    }
    if (!phone.trim()) {
      onShowToast('يُرجى إدخال رقم الهاتف الأساسي', 'error');
      setActiveTab('info');
      return;
    }

    setIsSubmitting(true);
    try {
      const sanitizedLinks = sanitizeSocialLinks(socialLinks);
      const findUrl = (key: SocialPlatformKey) =>
        sanitizedLinks.find(l => detectPlatformFromUrl(l.url) === key)?.url || '';

      const draftProfileConfig: ListingProfileConfig = {
        layoutStyle,
        accentTone,
        contactStyle,
        primaryAction,
        coverHeight,
        welcomeBanner,
        customCtaLabel,
        highlights,
        hiddenSections,
        sectionOrder,
        showPhone,
        showWhatsapp,
        showSecondaryPhone,
        showSocialLinks,
        showEmail,
        showMapDirections,
        showMetrics,
        inAppBookingEnabled,
        bookingModeOverride,
        bookingNote,
        inAppBookingApproval,
        inAppBookingAdminLocked,
        inAppBookingAdminNote,
        ...(isAdmin
          ? {
              inAppBookingReviewedBy: 'الإدارة',
              inAppBookingReviewedAt: new Date().toISOString()
            }
          : {})
      };

      const safeProfileConfig = buildSafeOwnerProfileConfig(
        listing.profileConfig,
        draftProfileConfig,
        isAdmin
      );

      const updates: Partial<Listing> = {
        name: name.trim(),
        titleOrSpecialty: titleOrSpecialty.trim(),
        phone: phone.trim(),
        whatsapp: whatsapp.trim(),
        secondaryPhone: secondaryPhone.trim(),
        email: email.trim(),
        address: address.trim() || 'شها، مركز المنصورة',
        workingHours: workingHours.trim(),
        availabilityStatus,
        isOpenNow: availabilityStatus === 'open_now' || availabilityStatus === 'accepting_requests',
        deliveryAvailable,
        description: description.trim(),
        coverImageUrl: coverImageUrl.trim(),
        imageUrl: imageUrl.trim(),
        socialLinks: sanitizedLinks,
        facebookUrl: findUrl('facebook'),
        instagramUrl: findUrl('instagram'),
        telegramUrl: findUrl('telegram'),
        websiteUrl: findUrl('website'),
        tiktokUrl: findUrl('tiktok'),
        youtubeUrl: findUrl('youtube'),
        linkedinUrl: findUrl('linkedin'),
        profileConfig: safeProfileConfig
      };

      const success = await onSave(updates);
      if (success) {
        onShowToast('تم حفظ وتحديث إعدادات الصفحة بنجاح', 'success');
        onClose();
      } else {
        onShowToast('تعذر حفظ التعديلات حالياً', 'error');
      }
    } catch (err: any) {
      onShowToast(err.message || 'حدث خطأ أثناء الحفظ', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const approvalMeta = BOOKING_APPROVAL_META[inAppBookingApproval];
  const activeAccent = PROFILE_ACCENT_THEMES[accentTone];

  const modalTabs: { id: ModalTab; label: string; icon: React.ElementType; badge?: string | number }[] = [
    { id: 'design', label: 'المظهر والشكل', icon: Palette },
    { id: 'sections', label: 'الأقسام والظهور', icon: SlidersHorizontal },
    {
      id: 'booking',
      label: 'الحجز والطلب',
      icon: CalendarCheck2,
      badge: inAppBookingApproval === 'approved' && inAppBookingEnabled ? 'مفعّل' : inAppBookingApproval === 'pending' ? 'معلق' : undefined
    },
    { id: 'social', label: 'أيقونات التواصل', icon: Share2, badge: socialLinks.length || undefined },
    { id: 'media', label: 'الغلاف والصور', icon: ImageIcon },
    { id: 'info', label: 'البيانات الأساسية', icon: Layers }
  ];

  return (
    <ModalPortal isOpen={isOpen} onClose={onClose}>
      <div
        className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/70 backdrop-blur-md animate-fade-in"
        dir="rtl"
        role="dialog"
        aria-modal="true"
        onClick={onClose}
      >
        <div
          className="relative w-full max-w-3xl bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden flex flex-col max-h-[92dvh]"
          onClick={e => e.stopPropagation()}
        >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-gradient-to-l from-emerald-950 via-[#062823] to-slate-950 text-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-white/10 border border-white/15 text-amber-300 flex items-center justify-center shrink-0">
              <SlidersHorizontal className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-black truncate">
                استوديو تخصيص وإدارة الصفحة
              </h2>
              <p className="text-[11px] text-emerald-200/80 truncate">
                {listing.name} {isAdmin ? '· صلاحية إدارة كاملة' : '· تحكّم المالك'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="إغلاق"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Horizontal Tab Bar */}
        <div className="flex items-center gap-1 overflow-x-auto scrollbar-none px-4 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60">
          {modalTabs.map(t => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-black shrink-0 transition-all cursor-pointer ${
                  active
                    ? 'bg-emerald-700 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
                {t.badge !== undefined && (
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${active ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}`}>
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-4 sm:p-6 space-y-6 flex-1">
          {/* TAB 1: DESIGN & APPEARANCE */}
          {activeTab === 'design' && (
            <div className="space-y-6">
              {/* Live Mini Preview */}
              <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
                <div className={`h-14 bg-gradient-to-br ${activeAccent.coverGradient} px-4 flex items-center justify-between text-white`}>
                  <span className="text-[11px] font-black text-amber-300">معاينة مباشرة لشكل صفحتك</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/15 font-bold">
                    {PROFILE_LAYOUT_PRESETS.find(p => p.id === layoutStyle)?.labelAr}
                  </span>
                </div>
                <div className="p-3.5 flex items-center justify-between gap-3 flex-wrap">
                  <div className="min-w-0">
                    <p className="text-sm font-black text-slate-900 dark:text-white truncate">{name || listing.name}</p>
                    <p className="text-[11px] text-slate-500 truncate">{welcomeBanner || titleOrSpecialty || 'مظهر احترافي مخصّص لزوار شها ون'}</p>
                  </div>
                  <span className={`px-3 py-1.5 rounded-xl text-[11px] font-black ${activeAccent.primaryBtnClass}`}>
                    {customCtaLabel || (primaryAction === 'whatsapp' ? 'واتساب' : primaryAction === 'phone' ? 'اتصال الآن' : 'الزر الرئيسي')}
                  </span>
                </div>
              </div>

              {/* Layout Style */}
              <div className="space-y-2.5">
                <label className="text-xs font-black text-slate-900 dark:text-white block">
                  نمط عرض الصفحة للزوار
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {PROFILE_LAYOUT_PRESETS.map(preset => {
                    const selected = layoutStyle === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setLayoutStyle(preset.id)}
                        className={`p-3.5 rounded-2xl border text-right transition-all cursor-pointer ${
                          selected
                            ? 'bg-emerald-50/80 dark:bg-emerald-950/40 border-emerald-500 ring-2 ring-emerald-500/20'
                            : 'bg-white dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 hover:border-emerald-300'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black text-slate-900 dark:text-white">{preset.labelAr}</span>
                          {selected && <Check className="w-4 h-4 text-emerald-600" />}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                          {preset.descAr}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Accent Tone */}
              <div className="space-y-2.5">
                <label className="text-xs font-black text-slate-900 dark:text-white block">
                  اللون المميز للصفحة
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {(Object.keys(PROFILE_ACCENT_THEMES) as ProfileAccentTone[]).map(toneKey => {
                    const t = PROFILE_ACCENT_THEMES[toneKey];
                    const selected = accentTone === toneKey;
                    return (
                      <button
                        key={toneKey}
                        type="button"
                        onClick={() => setAccentTone(toneKey)}
                        className={`p-3 rounded-2xl border flex items-center gap-2.5 cursor-pointer transition-all ${
                          selected
                            ? 'border-emerald-600 bg-emerald-50/60 dark:bg-emerald-950/40'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50'
                        }`}
                      >
                        <span className={`w-6 h-6 rounded-full bg-gradient-to-br ${t.swatchClass} shrink-0 shadow-xs`} />
                        <span className="text-xs font-black text-slate-800 dark:text-slate-100 truncate">{t.labelAr}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Contact Icons Display Style */}
              <div className="space-y-2.5">
                <label className="text-xs font-black text-slate-900 dark:text-white block">
                  طريقة عرض أيقونات وقنوات التواصل
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {CONTACT_STYLE_OPTIONS.map(opt => {
                    const selected = contactStyle === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setContactStyle(opt.id)}
                        className={`p-3 rounded-2xl border text-right transition-all cursor-pointer ${
                          selected
                            ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/40'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-black text-slate-900 dark:text-white">{opt.labelAr}</span>
                          {selected && <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                        </div>
                        <p className="text-[10.5px] text-slate-500 mt-1">{opt.descAr}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Cover height & Primary CTA */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="text-xs font-black text-slate-700 dark:text-slate-300 block mb-1.5">
                    ارتفاع صورة الغلاف
                  </label>
                  <CustomSelect
                    value={coverHeight}
                    onChange={(val) => setCoverHeight(val as 'compact' | 'standard' | 'hero')}
                    options={[
                      { value: 'compact', label: 'مدمج (سريع للموبايل)' },
                      { value: 'standard', label: 'متوسط متوازن (افتراضي)' },
                      { value: 'hero', label: 'عريض بارز (Showcase)' }
                    ]}
                  />
                </div>
                <div>
                  <label className="text-xs font-black text-slate-700 dark:text-slate-300 block mb-1.5">
                    الإجراء الأساسي في الشريط السفلي
                  </label>
                  <CustomSelect
                    value={primaryAction}
                    onChange={(val) => setPrimaryAction(val as ProfilePrimaryAction)}
                    options={[
                      { value: 'booking_order', label: 'زر الحجز/الطلب (إن كان معتمداً)' },
                      { value: 'phone', label: 'اتصال هاتفي مباشر' },
                      { value: 'whatsapp', label: 'مراسلة واتساب' },
                      { value: 'chat', label: 'محادثة داخل التطبيق' }
                    ]}
                  />
                </div>
              </div>

              {/* Welcome Banner */}
              <div className="space-y-1.5">
                <label className="text-xs font-black text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <Megaphone className="w-3.5 h-3.5 text-amber-500" />
                  <span>شريط ترحيب أو تنبيه مثبت للزوار (اختياري)</span>
                </label>
                <input
                  type="text"
                  maxLength={180}
                  value={welcomeBanner}
                  onChange={e => setWelcomeBanner(e.target.value)}
                  placeholder="مثال: خصم 15% على الطلبات طوال الأسبوع · التوصيل مجاني داخل شها"
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold focus:outline-none focus:border-emerald-500"
                />
              </div>

              {/* Custom Highlights (max 4) */}
              <div className="space-y-2">
                <label className="text-xs font-black text-slate-700 dark:text-slate-300 block">
                  مميزات مختصرة تظهر أسفل اسمك (بحد أقصى 4)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={40}
                    value={newHighlight}
                    onChange={e => setNewHighlight(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddHighlight();
                      }
                    }}
                    placeholder="مثال: توصيل خلال 20 دقيقة / كشف منزلي..."
                    className="flex-1 px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                  />
                  <button
                    type="button"
                    onClick={handleAddHighlight}
                    className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer"
                  >
                    إضافة
                  </button>
                </div>
                {highlights.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {highlights.map((hl, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-800 dark:text-emerald-200"
                      >
                        <span>{hl}</span>
                        <button
                          type="button"
                          onClick={() => setHighlights(prev => prev.filter((_, i) => i !== idx))}
                          className="text-rose-500 hover:text-rose-700 cursor-pointer"
                          aria-label="حذف"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: SECTIONS ORDER & VISIBILITY */}
          {activeTab === 'sections' && (
            <div className="space-y-6">
              <div className="space-y-2.5">
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    ترتيب وإظهار أقسام صفحتك
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    اختر الأقسام التي تظهر للزوار ورتّب أولويتها من الأعلى للأسفل
                  </p>
                </div>

                <div className="space-y-2">
                  {sectionOrder.map((key, idx) => {
                    const meta = PROFILE_SECTION_META[key];
                    const isHidden = hiddenSections.includes(key);
                    return (
                      <div
                        key={key}
                        className={`flex items-center justify-between gap-2 p-3 rounded-2xl border transition-all ${
                          isHidden
                            ? 'bg-slate-50/70 dark:bg-slate-800/30 border-slate-200/70 dark:border-slate-800 opacity-70'
                            : 'bg-white dark:bg-slate-800/60 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-6 h-6 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-[11px] font-black flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-black text-slate-900 dark:text-white truncate">{meta.labelAr}</p>
                            <p className="text-[10.5px] text-slate-500 truncate">{meta.descAr}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => moveSection(idx, -1)}
                            disabled={idx === 0}
                            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-200 disabled:opacity-30 cursor-pointer"
                            title="تحريك لأعلى"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveSection(idx, 1)}
                            disabled={idx === sectionOrder.length - 1}
                            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-200 disabled:opacity-30 cursor-pointer"
                            title="تحريك لأسفل"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleSectionVisibility(key)}
                            className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black inline-flex items-center gap-1 cursor-pointer ${
                              isHidden
                                ? 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                                : 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300'
                            }`}
                          >
                            {isHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            <span>{isHidden ? 'مخفي' : 'ظاهر'}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Individual Channel Visibility */}
              <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  التحكم في إظهار عناصر التواصل والإحصائيات
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {[
                    { label: 'إظهار رقم الهاتف الأساسي', val: showPhone, set: setShowPhone },
                    { label: 'إظهار زر واتساب المباشر', val: showWhatsapp, set: setShowWhatsapp },
                    { label: 'إظهار الرقم الإضافي', val: showSecondaryPhone, set: setShowSecondaryPhone },
                    { label: 'إظهار أيقونات السوشيال والروابط', val: showSocialLinks, set: setShowSocialLinks },
                    { label: 'إظهار البريد الإلكتروني', val: showEmail, set: setShowEmail },
                    { label: 'إظهار زر الاتجاهات والخريطة', val: showMapDirections, set: setShowMapDirections },
                    { label: 'إظهار عدّاد المشاهدات والاتصالات', val: showMetrics, set: setShowMetrics }
                  ].map((item, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => item.set(!item.val)}
                      className={`flex items-center justify-between p-3 rounded-2xl border text-right cursor-pointer transition-all ${
                        item.val
                          ? 'bg-emerald-50/60 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60'
                          : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200">{item.label}</span>
                      <span
                        className={`w-10 h-6 rounded-full p-0.5 transition-colors flex items-center ${
                          item.val ? 'bg-emerald-600 justify-end' : 'bg-slate-300 dark:bg-slate-700 justify-start'
                        }`}
                      >
                        <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: IN-APP BOOKING & ORDERING GOVERNANCE */}
          {activeTab === 'booking' && (
            <div className="space-y-5">
              {/* Current Approval Status Banner */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                    <span className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                      حالة الحجز والطلب من داخل التطبيق
                    </span>
                  </div>
                  <span className={`text-[11px] font-black px-2.5 py-1 rounded-full border ${approvalMeta.badgeClass}`}>
                    {approvalMeta.labelAr}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {approvalMeta.descAr}
                </p>
                {inAppBookingAdminNote && (
                  <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-xs font-bold text-amber-900 dark:text-amber-200">
                    ملاحظة الإدارة: {inAppBookingAdminNote}
                  </div>
                )}
              </div>

              {/* Owner Controls */}
              {!isAdmin && (
                <div className="p-4 rounded-2xl bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3">
                  {inAppBookingAdminLocked ? (
                    <div className="flex items-center gap-2 text-xs font-bold text-rose-600 dark:text-rose-400">
                      <Lock className="w-4 h-4 shrink-0" />
                      <span>تم قفل ميزة الحجز والطلب لهذه الصفحة من قِبل الإدارة، تواصل مع الإدارة للمراجعة.</span>
                    </div>
                  ) : inAppBookingApproval === 'approved' ? (
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-black text-slate-900 dark:text-white">
                          إظهار زر الحجز والطلب للزوار
                        </p>
                        <p className="text-[11px] text-slate-500">
                          صفحتك معتمدة من الإدارة — يمكنك إظهار الزر أو إخفاؤه مؤقتاً في أي وقت
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setInAppBookingEnabled(!inAppBookingEnabled)}
                        className={`w-12 h-7 rounded-full p-0.5 transition-colors flex items-center cursor-pointer ${
                          inAppBookingEnabled ? 'bg-emerald-600 justify-end' : 'bg-slate-300 dark:bg-slate-700 justify-start'
                        }`}
                      >
                        <span className="w-6 h-6 rounded-full bg-white shadow-xs" />
                      </button>
                    </div>
                  ) : inAppBookingApproval === 'pending' ? (
                    <div className="flex items-center gap-2 text-xs font-bold text-amber-700 dark:text-amber-300">
                      <Clock className="w-4 h-4 shrink-0" />
                      <span>طلب التفعيل مرسل للإدارة وبانتظار الموافقة — لن يظهر الزر للزوار إلا بعد الاعتماد.</span>
                    </div>
                  ) : (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-black text-slate-900 dark:text-white">
                          هل تريد استقبال حجوزات أو طلبات من داخل التطبيق؟
                        </p>
                        <p className="text-[11px] text-slate-500">
                          قدّم طلب تفعيل لتراجعه الإدارة وتفتحه على صفحتك مجاناً بدون أي عمولات
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleRequestBookingActivation}
                        className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                        <span>طلب تفعيل الحجز والطلب</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Admin Direct Governance Panel */}
              {isAdmin && (
                <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-300/70 dark:border-emerald-800 space-y-3.5">
                  <div className="flex items-center gap-2 text-xs font-black text-emerald-900 dark:text-emerald-200">
                    <ShieldCheck className="w-4 h-4" />
                    <span>تحكم الإدارة المباشر في حالة الحجز والطلب</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                        قرار الإدارة
                      </label>
                      <CustomSelect
                        value={inAppBookingApproval}
                        onChange={val => {
                          const next = val as InAppBookingApprovalStatus;
                          setInAppBookingApproval(next);
                          if (next === 'approved') {
                            setInAppBookingAdminLocked(false);
                            setInAppBookingEnabled(true);
                          } else if (next === 'disabled_by_admin') {
                            setInAppBookingAdminLocked(true);
                            setInAppBookingEnabled(false);
                          }
                        }}
                        options={[
                          { value: 'approved', label: 'معتمد ومفعّل للزوار' },
                          { value: 'not_requested', label: 'غير مفعّل (إخفاء عن الزوار)' },
                          { value: 'pending', label: 'قيد المراجعة' },
                          { value: 'rejected', label: 'مرفوض' },
                          { value: 'disabled_by_admin', label: 'موقوف ومقفول إدارياً' }
                        ]}
                      />
                    </div>

                    <div className="flex items-end">
                      <button
                        type="button"
                        onClick={() => {
                          const nextLocked = !inAppBookingAdminLocked;
                          setInAppBookingAdminLocked(nextLocked);
                          if (nextLocked) {
                            setInAppBookingEnabled(false);
                            setInAppBookingApproval('disabled_by_admin');
                          } else if (inAppBookingApproval === 'disabled_by_admin') {
                            setInAppBookingApproval('not_requested');
                          }
                        }}
                        className={`w-full py-2.5 px-3 rounded-xl border text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                          inAppBookingAdminLocked
                            ? 'bg-rose-600 text-white border-rose-600'
                            : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>{inAppBookingAdminLocked ? 'مقفول إدارياً (اضغط لفتح القفل)' : 'قفل ومنع التفعيل إدارياً'}</span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                      ملاحظة الإدارة لصاحب الصفحة (اختياري)
                    </label>
                    <input
                      type="text"
                      maxLength={240}
                      value={inAppBookingAdminNote}
                      onChange={e => setInAppBookingAdminNote(e.target.value)}
                      placeholder="سبب الموافقة أو الرفض أو الإيقاف..."
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                    />
                  </div>
                </div>
              )}

              {/* Booking Behavior Customization */}
              <div className="space-y-3.5">
                <div>
                  <label className="text-xs font-black text-slate-700 dark:text-slate-300 block mb-1.5">
                    نوع نموذج الحجز أو الطلب
                  </label>
                  <CustomSelect
                    value={bookingModeOverride}
                    onChange={val => setBookingModeOverride(val as BookingModeOverride)}
                    options={BOOKING_MODE_OPTIONS}
                  />
                </div>

                <div>
                  <label className="text-xs font-black text-slate-700 dark:text-slate-300 block mb-1.5">
                    نص الزر المخصّص (اختياري)
                  </label>
                  <input
                    type="text"
                    maxLength={45}
                    value={customCtaLabel}
                    onChange={e => setCustomCtaLabel(e.target.value)}
                    placeholder="مثال: احجز دورك في العيادة الآن / اطلب أوردرك فوراً"
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                  />
                </div>

                <div>
                  <label className="text-xs font-black text-slate-700 dark:text-slate-300 block mb-1.5">
                    تعليمات تظهر للعميل قبل الحجز أو الطلب (اختياري)
                  </label>
                  <textarea
                    rows={2}
                    maxLength={200}
                    value={bookingNote}
                    onChange={e => setBookingNote(e.target.value)}
                    placeholder="مثال: الحجز متاح يومياً من 4 عصراً حتى 10 مساءً · التوصيل داخل شها مجاناً للطلبات فوق 200 ج.م"
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold resize-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: SOCIAL & CONTACT ICONS */}
          {activeTab === 'social' && (
            <div className="space-y-5">
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
                <h3 className="text-xs font-black text-slate-900 dark:text-white">
                  إضافة رابط أو حساب تواصل جديد
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <CustomSelect
                    value={selectedPlatform}
                    onChange={val => setSelectedPlatform(val as SocialPlatformKey)}
                    options={Object.values(SOCIAL_PLATFORMS).map(p => ({
                      value: p.key,
                      label: p.nameAr
                    }))}
                  />
                  <input
                    type="text"
                    value={customTitle}
                    onChange={e => setCustomTitle(e.target.value)}
                    placeholder={`عنوان مختصر (مثل: ${SOCIAL_PLATFORMS[selectedPlatform].nameAr.split(' ')[0]})`}
                    className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    dir="ltr"
                    value={linkInput}
                    onChange={e => setLinkInput(e.target.value)}
                    placeholder={SOCIAL_PLATFORMS[selectedPlatform].placeholder}
                    className="flex-1 px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono text-left"
                  />
                  <button
                    type="button"
                    onClick={handleAddSocialLink}
                    className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>إضافة</span>
                  </button>
                </div>
              </div>

              {socialLinks.length === 0 ? (
                <div className="p-8 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-1.5">
                  <Share2 className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                  <p className="text-xs font-black text-slate-700 dark:text-slate-300">لا توجد روابط سوشيال مضافة بعد</p>
                  <p className="text-[11px] text-slate-500">أضف روابط فيسبوك أو انستجرام أو تيك توك لتظهر بأيقونات نظيفة على صفحتك</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {socialLinks.map((lnk, idx) => {
                    const platformKey = detectPlatformFromUrl(lnk.url);
                    return (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-white dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${getSocialIconContainerClass(platformKey)}`}>
                            <SocialPlatformIcon platform={platformKey} className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-black text-slate-900 dark:text-white truncate">{lnk.title}</p>
                            <p dir="ltr" className="text-[10.5px] text-slate-400 truncate text-right">{lnk.url}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {/^https?:\/\//i.test(lnk.url) && (
                            <a
                              href={lnk.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300"
                              title="فتح الرابط"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => setSocialLinks(prev => prev.filter((_, i) => i !== idx))}
                            className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 cursor-pointer"
                            title="حذف الرابط"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 5: MEDIA (COVER & AVATAR) */}
          {activeTab === 'media' && (
            <div className="space-y-5">
              {/* Cover Upload */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-slate-900 dark:text-white">صورة الغلاف (Cover)</span>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => setCoverMode('upload')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${coverMode === 'upload' ? 'bg-emerald-700 text-white' : 'bg-white dark:bg-slate-800 text-slate-500'}`}
                    >
                      رفع من الجهاز
                    </button>
                    <button
                      type="button"
                      onClick={() => setCoverMode('url')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${coverMode === 'url' ? 'bg-emerald-700 text-white' : 'bg-white dark:bg-slate-800 text-slate-500'}`}
                    >
                      رابط صورة
                    </button>
                  </div>
                </div>

                {coverImageUrl && (
                  <div className="relative h-32 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700">
                    <img src={coverImageUrl} alt="غلاف" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setCoverImageUrl('')}
                      className="absolute top-2 left-2 p-1.5 rounded-xl bg-black/60 text-white hover:bg-rose-600 cursor-pointer"
                      title="إزالة الغلاف"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {coverMode === 'upload' ? (
                  <div>
                    <input
                      ref={coverFileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleCoverFileUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={isProcessingCover}
                      onClick={() => coverFileInputRef.current?.click()}
                      className="w-full py-3 rounded-xl border border-dashed border-emerald-400 dark:border-emerald-700 bg-white dark:bg-slate-900 text-xs font-black text-emerald-700 dark:text-emerald-300 flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {isProcessingCover ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                      <span>{isProcessingCover ? 'جاري الضغط والرفع...' : 'اختيار صورة غلاف'}</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <input
                      type="url"
                      dir="ltr"
                      value={coverUrlInput}
                      onChange={e => setCoverUrlInput(e.target.value)}
                      placeholder="https://..."
                      className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono text-left"
                    />
                    <button
                      type="button"
                      onClick={handleApplyCoverUrl}
                      className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-black cursor-pointer"
                    >
                      تطبيق
                    </button>
                  </div>
                )}
                {coverCompressInfo && (
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-bold">
                    تم الضغط إلى {formatFileSize(coverCompressInfo.compressedSizeBytes)}
                  </p>
                )}
                {coverError && (
                  <p className="text-[11px] text-rose-600 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" /> {coverError}
                  </p>
                )}
              </div>

              {/* Avatar Upload */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-slate-900 dark:text-white">الصورة الشخصية / اللوجو</span>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => setAvatarMode('upload')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${avatarMode === 'upload' ? 'bg-emerald-700 text-white' : 'bg-white dark:bg-slate-800 text-slate-500'}`}
                    >
                      رفع من الجهاز
                    </button>
                    <button
                      type="button"
                      onClick={() => setAvatarMode('url')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${avatarMode === 'url' ? 'bg-emerald-700 text-white' : 'bg-white dark:bg-slate-800 text-slate-500'}`}
                    >
                      رابط صورة
                    </button>
                  </div>
                </div>

                {imageUrl && (
                  <div className="flex items-center gap-3">
                    <img src={imageUrl} alt="لوجو" className="w-20 h-20 rounded-2xl object-cover border border-slate-200 dark:border-slate-700" />
                    <button
                      type="button"
                      onClick={() => setImageUrl('')}
                      className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 text-xs font-bold cursor-pointer"
                    >
                      حذف الصورة
                    </button>
                  </div>
                )}

                {avatarMode === 'upload' ? (
                  <div>
                    <input
                      ref={avatarFileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleAvatarFileUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={isProcessingAvatar}
                      onClick={() => avatarFileInputRef.current?.click()}
                      className="w-full py-3 rounded-xl border border-dashed border-emerald-400 dark:border-emerald-700 bg-white dark:bg-slate-900 text-xs font-black text-emerald-700 dark:text-emerald-300 flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {isProcessingAvatar ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
                      <span>{isProcessingAvatar ? 'جاري الضغط...' : 'اختيار صورة شخصية / لوجو'}</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <input
                      type="url"
                      dir="ltr"
                      value={avatarUrlInput}
                      onChange={e => setAvatarUrlInput(e.target.value)}
                      placeholder="https://..."
                      className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono text-left"
                    />
                    <button
                      type="button"
                      onClick={handleApplyAvatarUrl}
                      className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-black cursor-pointer"
                    >
                      تطبيق
                    </button>
                  </div>
                )}
                {avatarCompressInfo && (
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-bold">
                    تم الضغط إلى {formatFileSize(avatarCompressInfo.compressedSizeBytes)}
                  </p>
                )}
                {avatarError && (
                  <p className="text-[11px] text-rose-600 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" /> {avatarError}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* TAB 6: BASIC INFO */}
          {activeTab === 'info' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="text-xs font-black text-slate-700 dark:text-slate-300 block mb-1">
                    الاسم / اسم النشاط *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={e => setName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="text-xs font-black text-slate-700 dark:text-slate-300 block mb-1">
                    التخصص أو المسمى المهني
                  </label>
                  <input
                    type="text"
                    value={titleOrSpecialty}
                    onChange={e => setTitleOrSpecialty(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-black text-slate-700 dark:text-slate-300 flex items-center gap-1 mb-1">
                    <Phone className="w-3.5 h-3.5 text-emerald-600" /> الهاتف الأساسي *
                  </label>
                  <input
                    type="tel"
                    dir="ltr"
                    required
                    value={phone}
                    onChange={e => setPhone(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono text-left"
                  />
                </div>
                <div>
                  <label className="text-xs font-black text-slate-700 dark:text-slate-300 block mb-1">
                    رقم واتساب
                  </label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={whatsapp}
                    onChange={e => setWhatsapp(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono text-left"
                  />
                </div>
                <div>
                  <label className="text-xs font-black text-slate-700 dark:text-slate-300 block mb-1">
                    رقم إضافي
                  </label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={secondaryPhone}
                    onChange={e => setSecondaryPhone(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono text-left"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="text-xs font-black text-slate-700 dark:text-slate-300 flex items-center gap-1 mb-1">
                    <MapPin className="w-3.5 h-3.5 text-emerald-600" /> العنوان داخل شها
                  </label>
                  <input
                    type="text"
                    value={address}
                    onChange={e => setAddress(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="text-xs font-black text-slate-700 dark:text-slate-300 flex items-center gap-1 mb-1">
                    <Clock className="w-3.5 h-3.5 text-amber-500" /> ساعات العمل
                  </label>
                  <input
                    type="text"
                    value={workingHours}
                    onChange={e => setWorkingHours(e.target.value)}
                    placeholder="مثال: يومياً 9 صباحاً - 11 مساءً"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="text-xs font-black text-slate-700 dark:text-slate-300 block mb-1">
                    حالة التوفر الحالية
                  </label>
                  <CustomSelect
                    value={availabilityStatus}
                    onChange={val => setAvailabilityStatus(val as NonNullable<Listing['availabilityStatus']>)}
                    options={AVAILABILITY_OPTIONS}
                  />
                </div>
                <div>
                  <label className="text-xs font-black text-slate-700 dark:text-slate-300 block mb-1">
                    البريد الإلكتروني (اختياري)
                  </label>
                  <input
                    type="email"
                    dir="ltr"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono text-left"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => setDeliveryAvailable(!deliveryAvailable)}
                className={`w-full flex items-center justify-between p-3 rounded-2xl border cursor-pointer ${
                  deliveryAvailable
                    ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800'
                    : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800'
                }`}
              >
                <span className="text-xs font-black text-slate-800 dark:text-slate-200">
                  توفير خدمة التوصيل للمنازل داخل شها
                </span>
                <span
                  className={`w-10 h-6 rounded-full p-0.5 transition-colors flex items-center ${
                    deliveryAvailable ? 'bg-emerald-600 justify-end' : 'bg-slate-300 dark:bg-slate-700 justify-start'
                  }`}
                >
                  <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
                </span>
              </button>

              <div>
                <label className="text-xs font-black text-slate-700 dark:text-slate-300 block mb-1">
                  نبذة عن النشاط والخدمات
                </label>
                <textarea
                  rows={3}
                  maxLength={2000}
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold resize-none"
                />
              </div>
            </div>
          )}

          {/* Footer Save Bar */}
          <div className="sticky bottom-0 pt-3 pb-1 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-black cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 sm:flex-initial px-6 py-2.5 rounded-xl bg-gradient-to-l from-emerald-700 to-teal-600 hover:from-emerald-800 hover:to-teal-700 text-white text-xs font-black inline-flex items-center justify-center gap-2 shadow-md shadow-emerald-700/25 disabled:opacity-60 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{isSubmitting ? 'جاري الحفظ...' : 'حفظ ونشر التخصيص'}</span>
            </button>
          </div>
        </form>
        </div>
      </div>
    </ModalPortal>
  );
};
