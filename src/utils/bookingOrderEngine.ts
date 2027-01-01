import type { Listing } from '../types';
import type { BookingStatus, OrderStatus } from '../context/CommunityHubContext';

export type ListingActionMode =
  | 'doctor_appointment'
  | 'lab_booking'
  | 'food_order'
  | 'store_order'
  | 'pharmacy_order'
  | 'transport_request'
  | 'service_booking';

export type BookingCategoryType = 'doctor' | 'lab' | 'teacher' | 'lawyer' | 'craftsman' | 'service';
export type OrderCategoryType = 'food' | 'shop' | 'pharmacy' | 'service';

export interface ListingBookingProfile {
  mode: ListingActionMode;
  primaryCtaAr: string;
  shortCtaAr: string;
  modalTitleAr: string;
  subtitleAr: string;
  bookingCategory?: BookingCategoryType;
  orderCategory?: OrderCategoryType;
  supportsMenuCatalog: boolean;
  supportsCustomOrder: boolean;
  supportsFulfillmentToggle: boolean;
  visitTypes?: string[];
  defaultTimeSlots?: string[];
  serviceInputLabelAr?: string;
  serviceInputPlaceholderAr?: string;
}

const DEFAULT_MEDICAL_SLOTS = [
  'صباحاً (10:00 ص – 01:00 م)',
  'ظهراً (01:00 م – 04:00 م)',
  'مساءً (05:00 م – 08:00 م)',
  'سهرة (08:00 م – 11:00 م)'
];

const DEFAULT_SERVICE_SLOTS = [
  'في أقرب وقت اليوم',
  'صباحاً (09:00 ص – 01:00 م)',
  'عصراً (02:00 م – 06:00 م)',
  'مساءً (06:00 م – 10:00 م)'
];

/**
 * Resolves the exact native booking/ordering flow for any listing category in SHAHA ONE.
 * Respects owner's profileConfig.bookingModeOverride and customCtaLabel when set.
 */
export function resolveListingBookingProfile(
  listing: Pick<Listing, 'categoryId' | 'name' | 'titleOrSpecialty' | 'profileConfig'>
): ListingBookingProfile {
  const override = listing.profileConfig?.bookingModeOverride;
  const customCta = listing.profileConfig?.customCtaLabel?.trim();
  const cat = (listing.categoryId || '').toLowerCase();

  const applyCustom = (base: ListingBookingProfile): ListingBookingProfile =>
    customCta
      ? {
          ...base,
          primaryCtaAr: customCta,
          shortCtaAr: customCta.length > 16 ? customCta.slice(0, 15) + '…' : customCta
        }
      : base;

  if (override === 'doctor_appointment' || (!override || override === 'auto') && cat === 'doctors') {
    return applyCustom({
      mode: 'doctor_appointment',
      primaryCtaAr: 'احجز موعد كشف الآن',
      shortCtaAr: 'احجز كشف',
      modalTitleAr: 'حجز موعد كشف طبي',
      subtitleAr: 'احجز دورك مباشرة داخل التطبيق وتابع حالة الحجز ورقم الدور لحظة بلحظة',
      bookingCategory: 'doctor',
      supportsMenuCatalog: false,
      supportsCustomOrder: false,
      supportsFulfillmentToggle: false,
      visitTypes: ['كشف جديد', 'إعادة / متابعة', 'استشارة سريعة'],
      defaultTimeSlots: DEFAULT_MEDICAL_SLOTS,
      serviceInputLabelAr: 'ملاحظة طبية مختصرة (اختياري)',
      serviceInputPlaceholderAr: 'مثال: متابعة ضغط، كشف أطفال، أشعة سابقة...'
    });
  }

  if (override === 'lab_booking' || (!override || override === 'auto') && (cat === 'laboratories' || cat === 'labs')) {
    return applyCustom({
      mode: 'lab_booking',
      primaryCtaAr: 'احجز تحليل أو سحب منزلي',
      shortCtaAr: 'حجز تحليل',
      modalTitleAr: 'حجز موعد تحليل طبي',
      subtitleAr: 'احجز في المعمل أو اطلب سحب عينة من المنزل داخل قرية شها بخصوصية تامة',
      bookingCategory: 'lab',
      supportsMenuCatalog: false,
      supportsCustomOrder: false,
      supportsFulfillmentToggle: false,
      visitTypes: ['زيارة المعمل', 'سحب عينة منزلي'],
      defaultTimeSlots: DEFAULT_MEDICAL_SLOTS,
      serviceInputLabelAr: 'التحاليل المطلوبة *',
      serviceInputPlaceholderAr: 'مثال: صورة دم كاملة CBC، سكر صائم، وظائف كبد...'
    });
  }

  if (override === 'food_order' || (!override || override === 'auto') && cat === 'restaurants') {
    return applyCustom({
      mode: 'food_order',
      primaryCtaAr: 'اطلب الآن من المطعم',
      shortCtaAr: 'اطلب أكل',
      modalTitleAr: 'طلب وجبات من المطعم',
      subtitleAr: 'اختر من المنيو أو اكتب طلبك مباشرة — توصيل داخل شها أو استلام من المطعم بدون عمولات',
      orderCategory: 'food',
      supportsMenuCatalog: true,
      supportsCustomOrder: true,
      supportsFulfillmentToggle: true,
      serviceInputPlaceholderAr: 'مثال: 2 ساندويتش شاورما سوري + 1 بطاطس كبير...'
    });
  }

  if (override === 'pharmacy_order' || (!override || override === 'auto') && cat === 'pharmacies') {
    return applyCustom({
      mode: 'pharmacy_order',
      primaryCtaAr: 'اطلب دواء أو مستلزمات',
      shortCtaAr: 'طلب دواء',
      modalTitleAr: 'طلب دواء من الصيدلية',
      subtitleAr: 'اكتب أسماء الأدوية أو المستلزمات المطلوبة لتجهيزها أو توصيلها داخل شها بخصوصية تامة',
      orderCategory: 'pharmacy',
      supportsMenuCatalog: true,
      supportsCustomOrder: true,
      supportsFulfillmentToggle: true,
      serviceInputPlaceholderAr: 'مثال: بنادول إكسترا، فيتامين سي، قياس ضغط...'
    });
  }

  if (
    override === 'store_order' ||
    ((!override || override === 'auto') &&
      (cat === 'groceries' || cat === 'stores' || cat === 'stationery' || cat === 'libraries'))
  ) {
    return applyCustom({
      mode: 'store_order',
      primaryCtaAr: 'اطلب منتجات الآن',
      shortCtaAr: 'اطلب الآن',
      modalTitleAr: 'طلب منتجات من المحل',
      subtitleAr: 'أضف من قائمة المنتجات المتاحة أو اكتب طلباتك ليتم تجهيزها وتوصيلها بدون عمولات',
      orderCategory: 'shop',
      supportsMenuCatalog: true,
      supportsCustomOrder: true,
      supportsFulfillmentToggle: true,
      serviceInputPlaceholderAr: 'مثال: 2 كيلو أرز، 1 زجاجة زيت، علبة جبنة...'
    });
  }

  if (
    override === 'transport_request' ||
    ((!override || override === 'auto') && (cat === 'drivers' || cat === 'transport' || cat === 'delivery'))
  ) {
    return applyCustom({
      mode: 'transport_request',
      primaryCtaAr: 'اطلب مشوار أو توصيل',
      shortCtaAr: 'اطلب مشوار',
      modalTitleAr: 'طلب مشوار أو توصيل طلبات',
      subtitleAr: 'حدّد نقطة الانطلاق والوجهة والوقت المطلوب ليصلك التأكيد مباشرة',
      supportsMenuCatalog: false,
      supportsCustomOrder: false,
      supportsFulfillmentToggle: false
    });
  }

  if ((!override || override === 'auto') && (cat === 'teachers' || cat === 'schools')) {
    return applyCustom({
      mode: 'service_booking',
      primaryCtaAr: 'احجز حصة أو مجموعة',
      shortCtaAr: 'حجز حصة',
      modalTitleAr: 'حجز حصة / انضمام لمجموعة',
      subtitleAr: 'سجّل بيانات الطالب والصف الدراسي والموعد المناسب للتواصل والتأكيد',
      bookingCategory: 'teacher',
      supportsMenuCatalog: false,
      supportsCustomOrder: false,
      supportsFulfillmentToggle: false,
      visitTypes: ['انضمام لمجموعة', 'حصة خاصة', 'مراجعة امتحان'],
      defaultTimeSlots: DEFAULT_SERVICE_SLOTS,
      serviceInputLabelAr: 'الصف الدراسي والمادة المطلوبة *',
      serviceInputPlaceholderAr: 'مثال: الصف الثالث الإعدادي — رياضيات'
    });
  }

  if ((!override || override === 'auto') && cat === 'lawyers') {
    return applyCustom({
      mode: 'service_booking',
      primaryCtaAr: 'احجز استشارة قانونية',
      shortCtaAr: 'حجز استشارة',
      modalTitleAr: 'حجز موعد استشارة قانونية',
      subtitleAr: 'حدد موعداً مناسباً مع المكتب القانوني مع الحفاظ على خصوصية التفاصيل',
      bookingCategory: 'lawyer',
      supportsMenuCatalog: false,
      supportsCustomOrder: false,
      supportsFulfillmentToggle: false,
      visitTypes: ['استشارة بالمكتب', 'متابعة قضية', 'صياغة عقد'],
      defaultTimeSlots: DEFAULT_SERVICE_SLOTS,
      serviceInputLabelAr: 'موضوع الاستشارة المختصر *',
      serviceInputPlaceholderAr: 'مثال: مراجعة عقد إيجار / استشارة مدنية...'
    });
  }

  if ((!override || override === 'auto') && (cat === 'craftsmen' || cat === 'freelancers')) {
    return applyCustom({
      mode: 'service_booking',
      primaryCtaAr: 'اطلب الخدمة الآن',
      shortCtaAr: 'طلب خدمة',
      modalTitleAr: 'طلب خدمة صيانة أو صنايعي',
      subtitleAr: 'اشرح العطل أو العمل المطلوب وحدد العنوان والموعد المناسب داخل شها',
      bookingCategory: 'craftsman',
      supportsMenuCatalog: false,
      supportsCustomOrder: false,
      supportsFulfillmentToggle: false,
      visitTypes: ['زيارة منزلية عاجلة', 'معاينة وتقدير تكلفة', 'صيانة في الورشة'],
      defaultTimeSlots: DEFAULT_SERVICE_SLOTS,
      serviceInputLabelAr: 'وصف الخدمة أو العطل المطلوب *',
      serviceInputPlaceholderAr: 'مثال: تصليح تسريب مياه، تركيب لمبة، صيانة تكييف...'
    });
  }

  return applyCustom({
    mode: 'service_booking',
    primaryCtaAr: 'احجز موعد / اطلب خدمة',
    shortCtaAr: 'احجز خدمة',
    modalTitleAr: 'حجز موعد أو طلب خدمة',
    subtitleAr: 'أرسل طلبك مباشرة من داخل شها ون وتابع حالته من صفحة طلباتي وحجوزاتي',
    bookingCategory: 'service',
    supportsMenuCatalog: false,
    supportsCustomOrder: false,
    supportsFulfillmentToggle: false,
    visitTypes: ['حجز موعد', 'طلب خدمة', 'استفسار وتنسيق'],
    defaultTimeSlots: DEFAULT_SERVICE_SLOTS,
    serviceInputLabelAr: 'تفاصيل الطلب أو الخدمة *',
    serviceInputPlaceholderAr: 'اكتب تفاصيل الخدمة التي تحتاجها...'
  });
}

/**
 * Generates the next N calendar dates in YYYY-MM-DD with Arabic day labels.
 */
export function getUpcomingBookingDates(days = 7, baseDate: Date = new Date()): { iso: string; shortLabel: string; dayName: string }[] {
  const result: { iso: string; shortLabel: string; dayName: string }[] = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(baseDate.getTime() + i * 24 * 60 * 60 * 1000);
    const iso = d.toISOString().slice(0, 10);
    const dayName =
      i === 0
        ? 'اليوم'
        : i === 1
          ? 'غداً'
          : d.toLocaleDateString('ar-EG', { weekday: 'short' });
    const shortLabel = d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' });
    result.push({ iso, shortLabel, dayName });
  }
  return result;
}

export const NEXT_ORDER_STATUS: Partial<Record<OrderStatus, { next: OrderStatus; labelAr: string }>> = {
  new: { next: 'accepted', labelAr: 'قبول الطلب' },
  accepted: { next: 'preparing', labelAr: 'بدء التجهيز' },
  preparing: { next: 'on_the_way', labelAr: 'خرج للتوصيل' },
  on_the_way: { next: 'completed', labelAr: 'تم التسليم' }
};

export const NEXT_BOOKING_STATUS: Partial<Record<BookingStatus, { next: BookingStatus; labelAr: string }>> = {
  waiting: { next: 'confirmed', labelAr: 'تأكيد الحجز' },
  confirmed: { next: 'in_consultation', labelAr: 'بدء الكشف / التنفيذ' },
  in_consultation: { next: 'completed', labelAr: 'تم بنجاح' }
};

export const BOOKING_STATUS_META: Record<BookingStatus, { label: string; color: string; stepIndex: number }> = {
  waiting: { label: 'في الانتظار', color: 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300', stepIndex: 0 },
  confirmed: { label: 'مؤكد', color: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300', stepIndex: 1 },
  in_consultation: { label: 'جارٍ الكشف / التنفيذ', color: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300', stepIndex: 2 },
  completed: { label: 'مكتمل', color: 'bg-emerald-600 text-white', stepIndex: 3 },
  cancelled: { label: 'ملغي', color: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300', stepIndex: -1 }
};

export const BOOKING_CATEGORY_LABELS: Record<BookingCategoryType, string> = {
  doctor: 'حجز طبيب',
  lab: 'حجز معمل تحاليل',
  teacher: 'حجز تعليمي',
  lawyer: 'استشارة قانونية',
  craftsman: 'طلب صنايعي / صيانة',
  service: 'حجز خدمة'
};
