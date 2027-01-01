import type {
  Listing,
  ListingProfileConfig,
  ProfileAccentTone,
  ProfileContactStyle,
  ProfileLayoutStyle,
  ProfilePrimaryAction,
  ProfileSectionKey,
  InAppBookingApprovalStatus,
  BookingModeOverride
} from '../types';

export const DEFAULT_PROFILE_SECTION_ORDER: ProfileSectionKey[] = [
  'booking_card',
  'contact_bar',
  'overview',
  'hours',
  'location',
  'gallery',
  'reviews'
];

export const PROFILE_SECTION_META: Record<
  ProfileSectionKey,
  { labelAr: string; descAr: string }
> = {
  booking_card: {
    labelAr: 'بطاقة الحجز والطلب المباشر',
    descAr: 'زر الحجز أو طلب الأوردر من داخل التطبيق (بعد اعتماد الإدارة)'
  },
  contact_bar: {
    labelAr: 'أيقونات وقنوات التواصل',
    descAr: 'الهاتف وواتساب وحسابات السوشيال والروابط الرسمية'
  },
  overview: {
    labelAr: 'النبذة والخدمات المتوفرة',
    descAr: 'الوصف التفصيلي وقائمة التخصصات والخدمات'
  },
  hours: {
    labelAr: 'مواعيد العمل وحالة التوفر',
    descAr: 'أيام وساعات الاستقبال وخدمة التوصيل'
  },
  location: {
    labelAr: 'العنوان والموقع على الخريطة',
    descAr: 'العنوان التفصيلي وزر الاتجاهات عبر خرائط جوجل'
  },
  gallery: {
    labelAr: 'معرض الصور والأعمال',
    descAr: 'صور المكان أو الأعمال والمنتجات'
  },
  reviews: {
    labelAr: 'تقييمات وآراء الأهالي',
    descAr: 'مراجعات وتقييمات مستخدمي شها ون'
  }
};

export const PROFILE_LAYOUT_PRESETS: {
  id: ProfileLayoutStyle;
  labelAr: string;
  descAr: string;
}[] = [
  {
    id: 'modern_glass',
    labelAr: 'زجاجي عصري (افتراضي)',
    descAr: 'توازن مثالي بين الغلاف الزجاجي وبطاقات المعلومات الواضحة'
  },
  {
    id: 'compact_native',
    labelAr: 'مختصر سريع للهاتف',
    descAr: 'غلاف مدمج ووصول فوري لأزرار التواصل والطلب دون تمرير طويل'
  },
  {
    id: 'showcase_pro',
    labelAr: 'عرض متميز للأنشطة',
    descAr: 'غلاف عريض بارز وإبراز المميزات والمعرض بصورة جذابة'
  },
  {
    id: 'minimal_clean',
    labelAr: 'هادئ وبسيط',
    descAr: 'تصميم خفيف ومباشر يركّز على الاسم وأرقام التواصل بوضوح'
  }
];

export const PROFILE_ACCENT_THEMES: Record<
  ProfileAccentTone,
  {
    labelAr: string;
    swatchClass: string;
    coverGradient: string;
    primaryBtnClass: string;
    softBadgeClass: string;
    activeTabClass: string;
    ringClass: string;
    cardGradient: string;
  }
> = {
  emerald: {
    labelAr: 'زمردي شها ون',
    swatchClass: 'from-emerald-700 to-teal-500',
    coverGradient: 'from-[#062823] via-[#0b463c] to-slate-950',
    primaryBtnClass: 'bg-gradient-to-l from-emerald-700 to-teal-600 hover:from-emerald-800 hover:to-teal-700 text-white shadow-emerald-700/25',
    softBadgeClass: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200/70 dark:border-emerald-800/60',
    activeTabClass: 'bg-emerald-700 text-white shadow-md shadow-emerald-700/25',
    ringClass: 'ring-emerald-500/30',
    cardGradient: 'from-[#062823] via-[#0b3b33] to-slate-950 border-emerald-500/30'
  },
  gold: {
    labelAr: 'ذهبي فاخر',
    swatchClass: 'from-amber-600 to-yellow-500',
    coverGradient: 'from-[#291b06] via-[#4a2f0b] to-slate-950',
    primaryBtnClass: 'bg-gradient-to-l from-amber-600 to-amber-500 hover:from-amber-700 hover:to-amber-600 text-white shadow-amber-600/25',
    softBadgeClass: 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200/70 dark:border-amber-800/60',
    activeTabClass: 'bg-amber-600 text-white shadow-md shadow-amber-600/25',
    ringClass: 'ring-amber-500/30',
    cardGradient: 'from-[#221606] via-[#3f2809] to-slate-950 border-amber-400/35'
  },
  ocean: {
    labelAr: 'أزرق طبي ومهني',
    swatchClass: 'from-sky-700 to-cyan-500',
    coverGradient: 'from-[#08263b] via-[#0c4a6e] to-slate-950',
    primaryBtnClass: 'bg-gradient-to-l from-sky-700 to-cyan-600 hover:from-sky-800 hover:to-cyan-700 text-white shadow-sky-700/25',
    softBadgeClass: 'bg-sky-50 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300 border-sky-200/70 dark:border-sky-800/60',
    activeTabClass: 'bg-sky-700 text-white shadow-md shadow-sky-700/25',
    ringClass: 'ring-sky-500/30',
    cardGradient: 'from-[#08263b] via-[#0c3e5e] to-slate-950 border-sky-400/30'
  },
  slate: {
    labelAr: 'رسمي هادئ',
    swatchClass: 'from-slate-800 to-slate-600',
    coverGradient: 'from-slate-950 via-slate-800 to-slate-950',
    primaryBtnClass: 'bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white text-white dark:text-slate-950 shadow-slate-900/20',
    softBadgeClass: 'bg-slate-100 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700',
    activeTabClass: 'bg-slate-900 dark:bg-white text-white dark:text-slate-950 shadow-md',
    ringClass: 'ring-slate-500/30',
    cardGradient: 'from-slate-950 via-slate-900 to-slate-950 border-slate-600/40'
  }
};

export const CONTACT_STYLE_OPTIONS: {
  id: ProfileContactStyle;
  labelAr: string;
  descAr: string;
}[] = [
  { id: 'pills', labelAr: 'أزرار زجاجية أنيقة', descAr: 'أيقونات واضحة داخل شرائح مرتبة وسهلة اللمس' },
  { id: 'grid', labelAr: 'بطاقات منظمة', descAr: 'شبكة متوازنة تعرض الرقم والوصف لكل قناة' },
  { id: 'minimal_icons', labelAr: 'أيقونات دائرية نظيفة', descAr: 'شريط أيقونات مختصر يشبه تطبيقات التواصل الأصلية' }
];

export const BOOKING_APPROVAL_META: Record<
  InAppBookingApprovalStatus,
  { labelAr: string; descAr: string; badgeClass: string }
> = {
  not_requested: {
    labelAr: 'غير مفعّل للزوار',
    descAr: 'يمكن لصاحب الصفحة تقديم طلب لتفعيل الحجز والطلب من داخل التطبيق، ولا يظهر للزوار إلا بعد موافقة الإدارة.',
    badgeClass: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
  },
  pending: {
    labelAr: 'قيد مراجعة الإدارة',
    descAr: 'تم إرسال طلب تفعيل الحجز/الطلب بنجاح، وسيظهر الزر للزوار فور اعتماد الإدارة.',
    badgeClass: 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-300/70 dark:border-amber-800'
  },
  approved: {
    labelAr: 'معتمد من الإدارة',
    descAr: 'الإدارة اعتمدت تفعيل الحجز والطلب لهذه الصفحة، ويمكن لصاحبها تشغيله أو إيقافه مؤقتاً في أي وقت.',
    badgeClass: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-300/70 dark:border-emerald-800'
  },
  rejected: {
    labelAr: 'تم رفض الطلب',
    descAr: 'لم تتم الموافقة على التفعيل حالياً. يمكنك مراجعة ملاحظة الإدارة وإعادة تقديم الطلب بعد استكمال البيانات.',
    badgeClass: 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border-rose-300/70 dark:border-rose-800'
  },
  disabled_by_admin: {
    labelAr: 'موقوف بقرار إداري',
    descAr: 'تم إيقاف ميزة الحجز والطلب داخل التطبيق لهذه الصفحة من قِبل الإدارة.',
    badgeClass: 'bg-rose-100 dark:bg-rose-950/80 text-rose-900 dark:text-rose-200 border-rose-300 dark:border-rose-800'
  }
};

export interface ResolvedProfileConfig {
  layoutStyle: ProfileLayoutStyle;
  accentTone: ProfileAccentTone;
  contactStyle: ProfileContactStyle;
  primaryAction: ProfilePrimaryAction;
  coverHeight: 'compact' | 'standard' | 'hero';
  welcomeBanner: string;
  customCtaLabel: string;
  highlights: string[];
  hiddenSections: ProfileSectionKey[];
  sectionOrder: ProfileSectionKey[];
  showPhone: boolean;
  showWhatsapp: boolean;
  showSecondaryPhone: boolean;
  showSocialLinks: boolean;
  showEmail: boolean;
  showMapDirections: boolean;
  showMetrics: boolean;
  inAppBookingEnabled: boolean;
  bookingModeOverride: BookingModeOverride;
  bookingNote: string;
  inAppBookingApproval: InAppBookingApprovalStatus;
  inAppBookingAdminLocked: boolean;
  inAppBookingAdminNote: string;
  inAppBookingReviewedBy: string;
  inAppBookingReviewedAt: string;
  bookingRequestedAt: string;
}

export function resolveListingProfileConfig(listing?: Listing | null): ResolvedProfileConfig {
  const raw = listing?.profileConfig || {};
  const layoutStyle: ProfileLayoutStyle =
    raw.layoutStyle && ['modern_glass', 'compact_native', 'showcase_pro', 'minimal_clean'].includes(raw.layoutStyle)
      ? raw.layoutStyle
      : 'modern_glass';

  const accentTone: ProfileAccentTone =
    raw.accentTone && ['emerald', 'gold', 'ocean', 'slate'].includes(raw.accentTone)
      ? raw.accentTone
      : 'emerald';

  const contactStyle: ProfileContactStyle =
    raw.contactStyle && ['pills', 'grid', 'minimal_icons'].includes(raw.contactStyle)
      ? raw.contactStyle
      : 'pills';

  const primaryAction: ProfilePrimaryAction =
    raw.primaryAction && ['booking_order', 'whatsapp', 'phone', 'chat'].includes(raw.primaryAction)
      ? raw.primaryAction
      : 'booking_order';

  const coverHeight: 'compact' | 'standard' | 'hero' =
    raw.coverHeight && ['compact', 'standard', 'hero'].includes(raw.coverHeight)
      ? raw.coverHeight
      : layoutStyle === 'compact_native'
        ? 'compact'
        : layoutStyle === 'showcase_pro'
          ? 'hero'
          : 'standard';

  const validKeys = new Set<ProfileSectionKey>(DEFAULT_PROFILE_SECTION_ORDER);
  const customOrder = Array.isArray(raw.sectionOrder)
    ? raw.sectionOrder.filter((k): k is ProfileSectionKey => validKeys.has(k))
    : [];
  const mergedOrder: ProfileSectionKey[] = [...customOrder];
  for (const key of DEFAULT_PROFILE_SECTION_ORDER) {
    if (!mergedOrder.includes(key)) mergedOrder.push(key);
  }

  const hiddenSections = Array.isArray(raw.hiddenSections)
    ? Array.from(new Set(raw.hiddenSections.filter((k): k is ProfileSectionKey => validKeys.has(k))))
    : [];

  const highlights = Array.isArray(raw.highlights)
    ? raw.highlights
        .map(h => (typeof h === 'string' ? h.trim() : ''))
        .filter(Boolean)
        .slice(0, 4)
    : [];

  const approval: InAppBookingApprovalStatus =
    raw.inAppBookingApproval &&
    ['not_requested', 'pending', 'approved', 'rejected', 'disabled_by_admin'].includes(raw.inAppBookingApproval)
      ? raw.inAppBookingApproval
      : 'not_requested';

  const bookingModeOverride: BookingModeOverride =
    raw.bookingModeOverride &&
    [
      'auto',
      'doctor_appointment',
      'lab_booking',
      'food_order',
      'store_order',
      'pharmacy_order',
      'transport_request',
      'service_booking'
    ].includes(raw.bookingModeOverride)
      ? raw.bookingModeOverride
      : 'auto';

  return {
    layoutStyle,
    accentTone,
    contactStyle,
    primaryAction,
    coverHeight,
    welcomeBanner: (raw.welcomeBanner || '').trim().slice(0, 180),
    customCtaLabel: (raw.customCtaLabel || '').trim().slice(0, 45),
    highlights,
    hiddenSections,
    sectionOrder: mergedOrder,
    showPhone: raw.showPhone !== false,
    showWhatsapp: raw.showWhatsapp !== false,
    showSecondaryPhone: raw.showSecondaryPhone !== false,
    showSocialLinks: raw.showSocialLinks !== false,
    showEmail: raw.showEmail !== false,
    showMapDirections: raw.showMapDirections !== false,
    showMetrics: raw.showMetrics !== false,
    inAppBookingEnabled: raw.inAppBookingEnabled === true,
    bookingModeOverride,
    bookingNote: (raw.bookingNote || '').trim().slice(0, 200),
    inAppBookingApproval: approval,
    inAppBookingAdminLocked: raw.inAppBookingAdminLocked === true,
    inAppBookingAdminNote: (raw.inAppBookingAdminNote || '').trim().slice(0, 240),
    inAppBookingReviewedBy: (raw.inAppBookingReviewedBy || '').trim().slice(0, 120),
    inAppBookingReviewedAt: (raw.inAppBookingReviewedAt || '').trim().slice(0, 40),
    bookingRequestedAt: (raw.bookingRequestedAt || '').trim().slice(0, 40)
  };
}

export interface BookingEligibilityResult {
  canVisitorsBook: boolean;
  status: InAppBookingApprovalStatus;
  ownerEnabled: boolean;
  adminLocked: boolean;
  reasonAr: string;
}

/**
 * Single authoritative check (mirrored in firestore.rules) for whether visitors
 * can place an in-app booking or order on this listing.
 */
export function resolveListingBookingEligibility(listing?: Listing | null): BookingEligibilityResult {
  const cfg = resolveListingProfileConfig(listing);
  const sectionHidden = cfg.hiddenSections.includes('booking_card');

  if (cfg.inAppBookingAdminLocked || cfg.inAppBookingApproval === 'disabled_by_admin') {
    return {
      canVisitorsBook: false,
      status: 'disabled_by_admin',
      ownerEnabled: cfg.inAppBookingEnabled,
      adminLocked: true,
      reasonAr: cfg.inAppBookingAdminNote || 'تم إيقاف الحجز والطلب داخل التطبيق لهذه الصفحة بقرار من الإدارة.'
    };
  }

  if (cfg.inAppBookingApproval === 'rejected') {
    return {
      canVisitorsBook: false,
      status: 'rejected',
      ownerEnabled: cfg.inAppBookingEnabled,
      adminLocked: false,
      reasonAr: cfg.inAppBookingAdminNote || 'تم رفض طلب تفعيل الحجز/الطلب من الإدارة.'
    };
  }

  if (cfg.inAppBookingApproval === 'pending') {
    return {
      canVisitorsBook: false,
      status: 'pending',
      ownerEnabled: cfg.inAppBookingEnabled,
      adminLocked: false,
      reasonAr: 'طلب تفعيل الحجز والطلب داخل التطبيق قيد مراجعة الإدارة.'
    };
  }

  if (cfg.inAppBookingApproval === 'approved') {
    if (!cfg.inAppBookingEnabled || sectionHidden) {
      return {
        canVisitorsBook: false,
        status: 'approved',
        ownerEnabled: false,
        adminLocked: false,
        reasonAr: 'الميزة معتمدة من الإدارة ولكن صاحب الصفحة أوقف ظهورها مؤقتاً.'
      };
    }
    return {
      canVisitorsBook: true,
      status: 'approved',
      ownerEnabled: true,
      adminLocked: false,
      reasonAr: 'الحجز والطلب داخل التطبيق مفعّل ومعتمد.'
    };
  }

  return {
    canVisitorsBook: false,
    status: 'not_requested',
    ownerEnabled: cfg.inAppBookingEnabled,
    adminLocked: false,
    reasonAr: 'لم يتم تفعيل الحجز والطلب داخل التطبيق لهذه الصفحة بعد.'
  };
}

/**
 * Sanitizes an owner-submitted ListingProfileConfig update so client code never
 * attempts to tamper with Admin-only fields (matching firestore.rules invariants).
 */
export function buildSafeOwnerProfileConfig(
  existingConfig: ListingProfileConfig | undefined,
  draft: ListingProfileConfig,
  isAdminActor: boolean
): ListingProfileConfig {
  const prev = resolveListingProfileConfig({ profileConfig: existingConfig } as Listing);

  const validKeys = new Set<ProfileSectionKey>(DEFAULT_PROFILE_SECTION_ORDER);
  const cleanHidden = Array.isArray(draft.hiddenSections)
    ? Array.from(new Set(draft.hiddenSections.filter(k => validKeys.has(k))))
    : prev.hiddenSections;
  const cleanOrder = Array.isArray(draft.sectionOrder)
    ? Array.from(new Set(draft.sectionOrder.filter(k => validKeys.has(k))))
    : prev.sectionOrder;
  for (const key of DEFAULT_PROFILE_SECTION_ORDER) {
    if (!cleanOrder.includes(key)) cleanOrder.push(key);
  }

  const cleanHighlights = Array.isArray(draft.highlights)
    ? draft.highlights.map(h => h.trim().slice(0, 40)).filter(Boolean).slice(0, 4)
    : prev.highlights;

  const base: ListingProfileConfig = {
    layoutStyle: draft.layoutStyle || prev.layoutStyle,
    accentTone: draft.accentTone || prev.accentTone,
    contactStyle: draft.contactStyle || prev.contactStyle,
    primaryAction: draft.primaryAction || prev.primaryAction,
    coverHeight: draft.coverHeight || prev.coverHeight,
    welcomeBanner: (draft.welcomeBanner ?? prev.welcomeBanner).trim().slice(0, 180),
    customCtaLabel: (draft.customCtaLabel ?? prev.customCtaLabel).trim().slice(0, 45),
    highlights: cleanHighlights,
    hiddenSections: cleanHidden,
    sectionOrder: cleanOrder,
    showPhone: draft.showPhone ?? prev.showPhone,
    showWhatsapp: draft.showWhatsapp ?? prev.showWhatsapp,
    showSecondaryPhone: draft.showSecondaryPhone ?? prev.showSecondaryPhone,
    showSocialLinks: draft.showSocialLinks ?? prev.showSocialLinks,
    showEmail: draft.showEmail ?? prev.showEmail,
    showMapDirections: draft.showMapDirections ?? prev.showMapDirections,
    showMetrics: draft.showMetrics ?? prev.showMetrics,
    inAppBookingEnabled: draft.inAppBookingEnabled ?? prev.inAppBookingEnabled,
    bookingModeOverride: draft.bookingModeOverride || prev.bookingModeOverride,
    bookingNote: (draft.bookingNote ?? prev.bookingNote).trim().slice(0, 200),
    inAppBookingApproval: prev.inAppBookingApproval,
    inAppBookingAdminLocked: prev.inAppBookingAdminLocked,
    inAppBookingAdminNote: prev.inAppBookingAdminNote,
    inAppBookingReviewedBy: prev.inAppBookingReviewedBy,
    inAppBookingReviewedAt: prev.inAppBookingReviewedAt,
    bookingRequestedAt: prev.bookingRequestedAt
  };

  if (isAdminActor) {
    base.inAppBookingApproval = draft.inAppBookingApproval || prev.inAppBookingApproval;
    base.inAppBookingAdminLocked = draft.inAppBookingAdminLocked ?? prev.inAppBookingAdminLocked;
    base.inAppBookingAdminNote = (draft.inAppBookingAdminNote ?? prev.inAppBookingAdminNote).trim().slice(0, 240);
    base.inAppBookingReviewedBy = (draft.inAppBookingReviewedBy ?? prev.inAppBookingReviewedBy).trim().slice(0, 120);
    base.inAppBookingReviewedAt = (draft.inAppBookingReviewedAt ?? prev.inAppBookingReviewedAt).trim().slice(0, 40);
    if (draft.bookingRequestedAt !== undefined) {
      base.bookingRequestedAt = draft.bookingRequestedAt;
    }
  } else {
    if (prev.inAppBookingAdminLocked) {
      base.inAppBookingEnabled = false;
    } else if (
      draft.inAppBookingApproval === 'pending' &&
      (prev.inAppBookingApproval === 'not_requested' || prev.inAppBookingApproval === 'rejected')
    ) {
      // Non-admin owner can ONLY request review when not locked and currently not_requested or rejected
      base.inAppBookingApproval = 'pending';
      base.inAppBookingEnabled = true;
      base.bookingRequestedAt = new Date().toISOString();
    }
  }

  return base;
}

export function isListingCustomized(listing: Listing): boolean {
  const cfg = listing.profileConfig;
  if (!cfg) return false;
  return Boolean(
    (cfg.layoutStyle && cfg.layoutStyle !== 'modern_glass') ||
    (cfg.accentTone && cfg.accentTone !== 'emerald') ||
    (cfg.contactStyle && cfg.contactStyle !== 'pills') ||
    (cfg.welcomeBanner && cfg.welcomeBanner.trim()) ||
    (cfg.customCtaLabel && cfg.customCtaLabel.trim()) ||
    (cfg.highlights && cfg.highlights.length > 0) ||
    (cfg.hiddenSections && cfg.hiddenSections.length > 0) ||
    cfg.inAppBookingApproval === 'approved' ||
    cfg.inAppBookingApproval === 'pending'
  );
}
