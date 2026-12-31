import type { WorkspaceClient, WorkspaceDebt, WorkspaceItem, WorkspaceRecord } from '../context/WorkspaceContext';

export type ShopSubType =
  | 'grocery'
  | 'clothing'
  | 'accessories'
  | 'electronics'
  | 'restaurant'
  | 'homeware'
  | 'general';

export interface ShopSpecialtyConfig {
  id: ShopSubType;
  labelAr: string;
  shortLabelAr: string;
  descriptionAr: string;
  businessPlaceholderAr: string;
  itemNamePlaceholderAr: string;
  variantLabelAr: string;
  variantPlaceholderAr: string;
  unitOptions: string[];
  quickCategories: string[];
  supportsExpiry: boolean;
  supportsOrderChannel: boolean;
  receiptFooterAr: string;
}

export const SHOP_SPECIALTIES: Record<ShopSubType, ShopSpecialtyConfig> = {
  grocery: {
    id: 'grocery',
    labelAr: 'بقالة وسوبر ماركت',
    shortLabelAr: 'بقالة وسوبر ماركت',
    descriptionAr: 'مخزون بالقطعة والكيلو، تواريخ صلاحية، باركود سريع، كاشير وفواتير يومية',
    businessPlaceholderAr: 'مثال: سوبر ماركت الأمانة',
    itemNamePlaceholderAr: 'اسم السلعة (مثال: زيت عباد 1 لتر، جبنة بيضاء...)',
    variantLabelAr: 'الوزن / العبوة',
    variantPlaceholderAr: 'مثال: 1 كيلو / 500 جم / علبة',
    unitOptions: ['قطعة', 'كيلو', 'علبة', 'زجاجة', 'كيس', 'كرتونة'],
    quickCategories: ['ألبان وأجبان', 'بقوليات وسلع أساسية', 'مشروبات', 'مخبوزات', 'منظفات', 'سناكس وحلويات'],
    supportsExpiry: true,
    supportsOrderChannel: false,
    receiptFooterAr: 'شكراً لتسوقك معنا — يسعدنا خدمتك دائماً'
  },
  clothing: {
    id: 'clothing',
    labelAr: 'محل ملابس وأحذية',
    shortLabelAr: 'ملابس وأحذية',
    descriptionAr: 'إدارة المقاسات والألوان والمواسم، فواتير البيع والاستبدال، وجرد الموديلات',
    businessPlaceholderAr: 'مثال: بوتيك الأناقة للملابس',
    itemNamePlaceholderAr: 'اسم الموديل (مثال: قميص قطن، عباية، كوتشي رياضي...)',
    variantLabelAr: 'المقاس واللون والموسم',
    variantPlaceholderAr: 'مثال: مقاس XL - أسود - شتوي',
    unitOptions: ['قطعة', 'طقم', 'حذاء', 'شنطة', 'دستة'],
    quickCategories: ['رجالي', 'حريمي', 'أطفال', 'أحذية وشنط', 'ملابس بيتي', 'عبايات وطرح'],
    supportsExpiry: false,
    supportsOrderChannel: false,
    receiptFooterAr: 'الاستبدال خلال 14 يوماً بنفس حالة الشراء ومع الفاتورة'
  },
  accessories: {
    id: 'accessories',
    labelAr: 'إكسسوارات ومستحضرات تجميل وهدايا',
    shortLabelAr: 'إكسسوارات وهدايا',
    descriptionAr: 'موديلات وخامات، أطقم وقطع، ساعات وبرفانات، متابعة الصلاحية لمستحضرات التجميل',
    businessPlaceholderAr: 'مثال: عالم الإكسسوارات والهدايا',
    itemNamePlaceholderAr: 'اسم القطعة (مثال: ساعة ستانلس، طقم فضة، برفان...)',
    variantLabelAr: 'الموديل / الخامة / اللون',
    variantPlaceholderAr: 'مثال: ذهبي - ستانلس أصلي / 100 مل',
    unitOptions: ['قطعة', 'طقم', 'عبوة', 'بوكس هدية', 'زوج'],
    quickCategories: ['ساعات ونظارات', 'إكسسوارات حريمي', 'برفانات وعطور', 'مستحضرات تجميل', 'هدايا وتغليف', 'فضة وستانلس'],
    supportsExpiry: true,
    supportsOrderChannel: false,
    receiptFooterAr: 'تتهنى بمشترياتك — نورتنا دائماً'
  },
  electronics: {
    id: 'electronics',
    labelAr: 'موبايلات وإلكترونيات وكمبيوتر',
    shortLabelAr: 'موبايلات وإلكترونيات',
    descriptionAr: 'تتبع السيريال ومدة الضمان، الموبايلات والإكسسوارات، الباركود وفواتير البيع',
    businessPlaceholderAr: 'مثال: الشهاوي للموبايلات والإلكترونيات',
    itemNamePlaceholderAr: 'اسم الجهاز أو الملحق (مثال: شاحن سريع، سماعة، هاتف...)',
    variantLabelAr: 'السيريال / المواصفات والضمان',
    variantPlaceholderAr: 'مثال: 128GB - ضمان سنة / IMEI',
    unitOptions: ['جهاز', 'قطعة', 'كابل', 'ملحق', 'بطارية'],
    quickCategories: ['هواتف ذكية', 'شواحن وكابلات', 'سماعات', 'جرابات وإسكرينات', 'كمبيوتر وشبكات', 'قطع غيار'],
    supportsExpiry: false,
    supportsOrderChannel: false,
    receiptFooterAr: 'يسري الضمان وفق الفاتورة والرقم التسلسلي المسجل'
  },
  restaurant: {
    id: 'restaurant',
    labelAr: 'مطعم وكافيه ومخبز',
    shortLabelAr: 'مطعم وكافيه',
    descriptionAr: 'قائمة وجبات ومشروبات، كاشير طلبات صالة وتيك أواي وتوصيل، وحساب التكلفة اليومية',
    businessPlaceholderAr: 'مثال: مطعم ومشويات البركة',
    itemNamePlaceholderAr: 'اسم الوجبة أو المشروب (مثال: ساندويتش شاورما، وجبة فراخ...)',
    variantLabelAr: 'الحجم / الإضافات',
    variantPlaceholderAr: 'مثال: حجم كبير / سبايسي / بدون بصل',
    unitOptions: ['وجبة', 'ساندويتش', 'مشروب', 'طبق', 'علبة', 'كيلو'],
    quickCategories: ['مشويات', 'ساندويتشات', 'وجبات عائلية', 'مشروبات ساخنة', 'عصائر', 'حلويات ومخبوزات'],
    supportsExpiry: true,
    supportsOrderChannel: true,
    receiptFooterAr: 'بالهنا والشفا — طلبك يهمنا دائماً'
  },
  homeware: {
    id: 'homeware',
    labelAr: 'أدوات منزلية ومنظفات وأجهزة',
    shortLabelAr: 'أدوات منزلية',
    descriptionAr: 'أطقم المطبخ والأدوات المنزلية والمنظفات، البيع بالقطعة والطقم والجملة',
    businessPlaceholderAr: 'مثال: بيت العروسة للأدوات المنزلية',
    itemNamePlaceholderAr: 'اسم المنتج (مثال: طقم حلل جرانيت، مسحوق غسيل...)',
    variantLabelAr: 'المقاس / عدد القطع / الخامة',
    variantPlaceholderAr: 'مثال: 10 قطع - جرانيت تركي',
    unitOptions: ['قطعة', 'طقم', 'عبوة', 'جركن', 'كرتونة'],
    quickCategories: ['أطقم مطبخ', 'بلاستيك وتنظيم', 'أجهزة صغيرة', 'منظفات ومعطرات', 'مفروشات', 'مستلزمات عرائس'],
    supportsExpiry: false,
    supportsOrderChannel: false,
    receiptFooterAr: 'شكراً لثقتكم — يسعدنا خدمتكم دائماً'
  },
  general: {
    id: 'general',
    labelAr: 'محل تجاري عام',
    shortLabelAr: 'محل تجاري',
    descriptionAr: 'نظام مبيعات ومخزون مرن يناسب جميع الأنشطة التجارية بالتجزئة والجملة',
    businessPlaceholderAr: 'مثال: محلات التوفيق التجارية',
    itemNamePlaceholderAr: 'اسم المنتج *',
    variantLabelAr: 'المواصفات / الموديل',
    variantPlaceholderAr: 'مثال: اللون / المقاس / النوع (اختياري)',
    unitOptions: ['قطعة', 'علبة', 'طقم', 'كيلو', 'كرتونة'],
    quickCategories: ['الأكثر مبيعاً', 'عروض خاصة', 'منتجات جديدة', 'جملة', 'متنوعات'],
    supportsExpiry: true,
    supportsOrderChannel: false,
    receiptFooterAr: 'شكراً لتعاملكم معنا'
  }
};

export const SHOP_SPECIALTY_LIST: ShopSpecialtyConfig[] = [
  SHOP_SPECIALTIES.grocery,
  SHOP_SPECIALTIES.clothing,
  SHOP_SPECIALTIES.accessories,
  SHOP_SPECIALTIES.electronics,
  SHOP_SPECIALTIES.restaurant,
  SHOP_SPECIALTIES.homeware,
  SHOP_SPECIALTIES.general
];

export function getShopSpecialtyConfig(subType?: ShopSubType | string): ShopSpecialtyConfig {
  if (subType && subType in SHOP_SPECIALTIES) {
    return SHOP_SPECIALTIES[subType as ShopSubType];
  }
  return SHOP_SPECIALTIES.general;
}

export interface PosLineCalculationInput {
  itemId?: string;
  name: string;
  qty: number;
  unitPrice: number;
  unitCost?: number;
}

export interface PosTotalsResult {
  subtotal: number;
  discount: number;
  netTotal: number;
  paidAmount: number;
  remainingDebt: number;
  estimatedProfit: number;
  itemCount: number;
}

export function computePosTotals(
  lines: PosLineCalculationInput[],
  discountRaw = 0,
  paidAmountRaw?: number
): PosTotalsResult {
  let subtotal = 0;
  let totalCost = 0;
  let itemCount = 0;

  for (const line of lines) {
    const qty = Math.max(0, Number(line.qty) || 0);
    const price = Math.max(0, Number(line.unitPrice) || 0);
    const cost = Math.max(0, Number(line.unitCost) || 0);
    subtotal += qty * price;
    totalCost += qty * cost;
    itemCount += qty;
  }

  subtotal = Math.round(subtotal * 100) / 100;
  const discount = Math.min(subtotal, Math.max(0, Math.round((Number(discountRaw) || 0) * 100) / 100));
  const netTotal = Math.max(0, Math.round((subtotal - discount) * 100) / 100);
  const paidCandidate = paidAmountRaw === undefined || Number.isNaN(paidAmountRaw) ? netTotal : Number(paidAmountRaw);
  const paidAmount = Math.min(netTotal, Math.max(0, Math.round(paidCandidate * 100) / 100));
  const remainingDebt = Math.max(0, Math.round((netTotal - paidAmount) * 100) / 100);
  const estimatedProfit = Math.round((netTotal - totalCost) * 100) / 100;

  return { subtotal, discount, netTotal, paidAmount, remainingDebt, estimatedProfit, itemCount };
}

export interface ExpiryRadarBucketItem {
  item: WorkspaceItem;
  daysRemaining: number;
}

export interface PharmacyRadarSummary {
  expired: ExpiryRadarBucketItem[];
  expiring30: ExpiryRadarBucketItem[];
  expiring90: ExpiryRadarBucketItem[];
  lowStock: WorkspaceItem[];
}

export function classifyPharmacyRadar(items: WorkspaceItem[], nowMs: number = Date.now()): PharmacyRadarSummary {
  const expired: ExpiryRadarBucketItem[] = [];
  const expiring30: ExpiryRadarBucketItem[] = [];
  const expiring90: ExpiryRadarBucketItem[] = [];
  const lowStock: WorkspaceItem[] = [];
  const dayMs = 24 * 60 * 60 * 1000;

  for (const item of items) {
    if (typeof item.stock === 'number' && item.stock <= (item.lowStockThreshold ?? 3)) {
      lowStock.push(item);
    }
    if (item.expiryDate) {
      const parsed = Date.parse(item.expiryDate);
      if (!Number.isNaN(parsed)) {
        const daysRemaining = Math.ceil((parsed - nowMs) / dayMs);
        if (daysRemaining <= 0) {
          expired.push({ item, daysRemaining });
        } else if (daysRemaining <= 30) {
          expiring30.push({ item, daysRemaining });
        } else if (daysRemaining <= 90) {
          expiring90.push({ item, daysRemaining });
        }
      }
    }
  }

  expired.sort((a, b) => a.daysRemaining - b.daysRemaining);
  expiring30.sort((a, b) => a.daysRemaining - b.daysRemaining);
  expiring90.sort((a, b) => a.daysRemaining - b.daysRemaining);
  lowStock.sort((a, b) => (a.stock ?? 0) - (b.stock ?? 0));

  return { expired, expiring30, expiring90, lowStock };
}

export function buildWhatsAppLink(phone: string | undefined, message: string): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 8) return null;
  let normalized = digits;
  if (normalized.startsWith('01') && normalized.length === 11) {
    normalized = `20${normalized.slice(1)}`;
  } else if (normalized.startsWith('00')) {
    normalized = normalized.slice(2);
  }
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export interface StudentPerformanceReport {
  presentCount: number;
  absentCount: number;
  lateCount: number;
  attendanceRate: number;
  examCount: number;
  averageExamPercent: number | null;
  remainingTuition: number;
  whatsappText: string;
}

export function computeStudentReportMetrics(
  client: WorkspaceClient,
  records: WorkspaceRecord[],
  debts: WorkspaceDebt[],
  businessName: string
): StudentPerformanceReport {
  const nameNorm = client.name.trim();
  const mine = records.filter(r => (r.clientName || '').trim() === nameNorm);

  let presentCount = 0;
  let absentCount = 0;
  let lateCount = 0;
  for (const r of mine) {
    if (r.kind === 'attendance') {
      if (r.attendanceStatus === 'present') presentCount++;
      else if (r.attendanceStatus === 'absent') absentCount++;
      else if (r.attendanceStatus === 'late') lateCount++;
    }
  }
  const totalAttendance = presentCount + absentCount + lateCount;
  const attendanceRate = totalAttendance > 0 ? Math.round(((presentCount + lateCount * 0.5) / totalAttendance) * 100) : 0;

  const exams = mine.filter(r => r.kind === 'exam' && typeof r.score === 'number' && (r.maxScore ?? 100) > 0);
  const examCount = exams.length;
  const averageExamPercent =
    examCount > 0
      ? Math.round(
          exams.reduce((sum, ex) => sum + ((ex.score || 0) / (ex.maxScore || 100)) * 100, 0) / examCount
        )
      : null;

  const remainingTuition = debts
    .filter(d => d.direction === 'receivable' && d.partyName.trim() === nameNorm && d.remainingAmount > 0)
    .reduce((sum, d) => sum + d.remainingAmount, 0);

  const lines = [
    `تقرير متابعة الطالب: ${client.name}`,
    businessName ? `من: ${businessName}` : '',
    client.groupOrTag ? `المجموعة: ${client.groupOrTag}` : '',
    `الحضور: ${presentCount} حضور · ${lateCount} تأخير · ${absentCount} غياب${totalAttendance > 0 ? ` (${attendanceRate}%)` : ''}`,
    averageExamPercent !== null ? `متوسط الامتحانات (${examCount}): ${averageExamPercent}%` : 'لم تُسجل امتحانات بعد',
    remainingTuition > 0 ? `المتبقي من المصروفات: ${remainingTuition.toLocaleString()} ج.م` : 'المصروفات مسددة بالكامل',
    '— صادر عبر مساحة العمل في شها ون'
  ].filter(Boolean);

  return {
    presentCount,
    absentCount,
    lateCount,
    attendanceRate,
    examCount,
    averageExamPercent,
    remainingTuition,
    whatsappText: lines.join('\n')
  };
}
