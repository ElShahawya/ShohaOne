import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { useDirectory } from './DirectoryContext';
import { recordCategoryInterest } from '../utils/categoryInterest';
import { apiUrl } from '../lib/net';
import { encryptLocalString, decryptLocalString } from '../utils/clientCrypto';
import {
  type ShopSubType,
  computePosTotals,
  type PosLineCalculationInput,
  type PosTotalsResult
} from '../utils/workspaceSpecialties';
export type { ShopSubType } from '../utils/workspaceSpecialties';

// ── 14 Professional Activity Types Registry (extensible, 100% tailored terminology) ──
export type UserRoleType =
  | 'citizen'
  | 'shop'
  | 'pharmacy'
  | 'doctor'
  | 'lab'
  | 'teacher'
  | 'edu_center'
  | 'stationery'
  | 'lawyer'
  | 'workshop'
  | 'transport'
  | 'contractor'
  | 'beauty'
  | 'other';

export type WorkspaceTabId =
  | 'overview'
  | 'items'
  | 'records'
  | 'clients'
  | 'accounts'
  | 'debts'
  | 'alerts'
  | 'suppliers'
  | 'staff'
  | 'reports';

export interface ActivityTypeConfig {
  id: UserRoleType;
  labelAr: string;
  shortLabelAr: string;
  descriptionAr: string;
  hasWorkspace: boolean;
  workspaceTitleAr: string;
  businessPlaceholderAr: string;
  defaultLedgerCategoryAr: string;
  tabs: { id: WorkspaceTabId; labelAr: string }[];
  entityLabels: {
    item: string;
    itemsPlural: string;
    client: string;
    clientsPlural: string;
    record: string;
    recordsPlural: string;
    passCardTitle?: string;
    checkInLabel?: string;
    passCodePrefix?: string;
  };
  features: {
    inventory?: boolean;
    barcode?: boolean;
    expiry?: boolean;
    queue?: boolean;
    prescriptions?: boolean;
    labSamples?: boolean;
    attendanceAndExams?: boolean;
    guardians?: boolean;
    suppliers?: boolean;
    staff?: boolean;
    medicalPrivacy?: boolean;
    progressTracking?: boolean;
    memberPassCard?: boolean;
  };
  recommendedCategories: string[];
}

export const WORKSPACE_ACTIVITY_REGISTRY: Record<UserRoleType, ActivityTypeConfig> = {
  citizen: {
    id: 'citizen',
    labelAr: 'مستخدم من أهالي شها',
    shortLabelAr: 'مستخدم عادي',
    descriptionAr: 'تصفح الخدمات والأطباء والمحلات والأخبار والسوق والطلبات',
    hasWorkspace: false,
    workspaceTitleAr: 'مساحة العمل الشخصية',
    businessPlaceholderAr: 'اسم النشاط',
    defaultLedgerCategoryAr: 'إيراد عام',
    tabs: [
      { id: 'overview', labelAr: 'نظرة عامة' },
      { id: 'items', labelAr: 'العناصر' },
      { id: 'records', labelAr: 'العمليات' },
      { id: 'accounts', labelAr: 'الحسابات' },
      { id: 'debts', labelAr: 'الديون' }
    ],
    entityLabels: {
      item: 'بند',
      itemsPlural: 'البنود',
      client: 'جهة تعامل',
      clientsPlural: 'جهات التعامل',
      record: 'عملية',
      recordsPlural: 'العمليات'
    },
    features: {},
    recommendedCategories: ['doctors', 'pharmacies', 'groceries', 'restaurants']
  },
  shop: {
    id: 'shop',
    labelAr: 'محل تجاري وبقالة ومطعم',
    shortLabelAr: 'محل تجاري',
    descriptionAr: 'إدارة المنتجات والمخزون والباركود والمبيعات والموردين والعملاء والديون والأرباح',
    hasWorkspace: true,
    workspaceTitleAr: 'نظام إدارة المحل والمبيعات',
    businessPlaceholderAr: 'اسم المحل أو المطعم (مثال: سوبر ماركت الأمانة)',
    defaultLedgerCategoryAr: 'مبيعات يومية',
    tabs: [
      { id: 'overview', labelAr: 'لوحة المبيعات' },
      { id: 'items', labelAr: 'المنتجات والمخزون' },
      { id: 'records', labelAr: 'فواتير المبيعات' },
      { id: 'accounts', labelAr: 'الخزينة اليومية' },
      { id: 'debts', labelAr: 'الآجل والديون' },
      { id: 'clients', labelAr: 'عملاء المحل' },
      { id: 'suppliers', labelAr: 'الموردين' },
      { id: 'staff', labelAr: 'الموظفين' },
      { id: 'reports', labelAr: 'تقارير الأرباح' }
    ],
    entityLabels: {
      item: 'منتج',
      itemsPlural: 'المنتجات والمخزون',
      client: 'عميل',
      clientsPlural: 'عملاء المحل',
      record: 'فاتورة مبيعات',
      recordsPlural: 'فواتير المبيعات'
    },
    features: { inventory: true, barcode: true, suppliers: true, staff: true },
    recommendedCategories: ['groceries', 'restaurants', 'delivery']
  },
  pharmacy: {
    id: 'pharmacy',
    labelAr: 'صيدلية',
    shortLabelAr: 'صيدلية',
    descriptionAr: 'إدارة الأدوية والباركود والمخزون وتواريخ الصلاحية والنواقص والشركات الموردة والوصفات',
    hasWorkspace: true,
    workspaceTitleAr: 'نظام إدارة الصيدلية',
    businessPlaceholderAr: 'اسم الصيدلية (مثال: صيدلية الشفاء)',
    defaultLedgerCategoryAr: 'مبيعات الأدوية',
    tabs: [
      { id: 'overview', labelAr: 'لوحة الصيدلية' },
      { id: 'items', labelAr: 'الأدوية والمخزون' },
      { id: 'alerts', labelAr: 'الصلاحية والنواقص' },
      { id: 'records', labelAr: 'صرف الوصفات' },
      { id: 'accounts', labelAr: 'حسابات الصيدلية' },
      { id: 'debts', labelAr: 'الحساب الآجل' },
      { id: 'suppliers', labelAr: 'شركات التوزيع' },
      { id: 'clients', labelAr: 'رواد الصيدلية' },
      { id: 'staff', labelAr: 'الصيادلة والمساعدين' },
      { id: 'reports', labelAr: 'التقارير' }
    ],
    entityLabels: {
      item: 'صنف دوائي',
      itemsPlural: 'الأدوية والأصناف',
      client: 'عميل الصيدلية',
      clientsPlural: 'رواد الصيدلية',
      record: 'روشتة دوائية',
      recordsPlural: 'سجل صرف الوصفات'
    },
    features: { inventory: true, barcode: true, expiry: true, prescriptions: true, suppliers: true, staff: true, medicalPrivacy: true },
    recommendedCategories: ['pharmacies', 'doctors', 'laboratories']
  },
  doctor: {
    id: 'doctor',
    labelAr: 'طبيب وعيادة خاصة',
    shortLabelAr: 'عيادة طبية',
    descriptionAr: 'ملفات المرضى، كارت المتابعة الرقمي، الحجوزات والطابور، الروشتات، وحسابات العيادة بخصوصية طبية تامة',
    hasWorkspace: true,
    workspaceTitleAr: 'نظام إدارة العيادة الطبية',
    businessPlaceholderAr: 'اسم العيادة (مثال: عيادة د. أحمد للباطنة)',
    defaultLedgerCategoryAr: 'إيراد الكشوفات',
    tabs: [
      { id: 'overview', labelAr: 'لوحة العيادة' },
      { id: 'records', labelAr: 'الحجوزات والطابور' },
      { id: 'clients', labelAr: 'ملفات المرضى' },
      { id: 'items', labelAr: 'أنواع الكشوفات' },
      { id: 'accounts', labelAr: 'حسابات العيادة' },
      { id: 'debts', labelAr: 'المستحقات' },
      { id: 'staff', labelAr: 'التمريض والسكرتارية' },
      { id: 'reports', labelAr: 'التقارير الطبية' }
    ],
    entityLabels: {
      item: 'نوع كشف',
      itemsPlural: 'أنواع الكشوفات',
      client: 'مريض',
      clientsPlural: 'ملفات المرضى',
      record: 'حجز كشف',
      recordsPlural: 'الحجوزات والزيارات',
      passCardTitle: 'كارت متابعة المريض',
      checkInLabel: 'تسجيل وصول مريض',
      passCodePrefix: 'PT'
    },
    features: { queue: true, prescriptions: true, staff: true, medicalPrivacy: true, memberPassCard: true },
    recommendedCategories: ['doctors', 'pharmacies', 'laboratories']
  },
  lab: {
    id: 'lab',
    labelAr: 'معمل تحاليل وأشعة',
    shortLabelAr: 'معمل تحاليل',
    descriptionAr: 'تسجيل المرضى، كارت استلام النتائج السري، تتبع مراحل العينات والنتائج، ودليل التحاليل',
    hasWorkspace: true,
    workspaceTitleAr: 'نظام إدارة المعمل الطبي',
    businessPlaceholderAr: 'اسم المعمل (مثال: معمل النيل للتحاليل)',
    defaultLedgerCategoryAr: 'إيراد التحاليل',
    tabs: [
      { id: 'overview', labelAr: 'لوحة المعمل' },
      { id: 'records', labelAr: 'العينات والنتائج' },
      { id: 'items', labelAr: 'دليل التحاليل' },
      { id: 'clients', labelAr: 'سجل المرضى' },
      { id: 'accounts', labelAr: 'حسابات المعمل' },
      { id: 'debts', labelAr: 'المتبقي والمستحقات' },
      { id: 'staff', labelAr: 'الكيميائيين والفنيين' },
      { id: 'reports', labelAr: 'التقارير' }
    ],
    entityLabels: {
      item: 'تحليل طبي',
      itemsPlural: 'دليل التحاليل والأسعار',
      client: 'مريض',
      clientsPlural: 'سجل المرضى',
      record: 'طلب تحليل',
      recordsPlural: 'طلبات التحاليل والعينات',
      passCardTitle: 'كارت التحاليل السري',
      checkInLabel: 'تسجيل حضور للسحب',
      passCodePrefix: 'LB'
    },
    features: { labSamples: true, staff: true, medicalPrivacy: true, memberPassCard: true },
    recommendedCategories: ['laboratories', 'doctors', 'pharmacies']
  },
  teacher: {
    id: 'teacher',
    labelAr: 'مدرس خاص',
    shortLabelAr: 'مدرس خاص',
    descriptionAr: 'إدارة طلابك ومجموعاتك الخاصة، إصدار كارنيه بباسورد لكل طالب، تسجيل الحضور بالكارنيه، الامتحانات والمصروفات',
    hasWorkspace: true,
    workspaceTitleAr: 'نظام المدرس الخاص',
    businessPlaceholderAr: 'اسمك أو مادتك (مثال: أ. محمد — رياضيات)',
    defaultLedgerCategoryAr: 'مصروفات الحصص',
    tabs: [
      { id: 'overview', labelAr: 'لوحة المدرس' },
      { id: 'items', labelAr: 'المجموعات الدراسية' },
      { id: 'clients', labelAr: 'الطلاب والكارنيهات' },
      { id: 'records', labelAr: 'الحضور والامتحانات' },
      { id: 'debts', labelAr: 'المصروفات والأقساط' },
      { id: 'accounts', labelAr: 'حسابات الدروس' },
      { id: 'reports', labelAr: 'تقارير الطلاب' }
    ],
    entityLabels: {
      item: 'مجموعة دراسية',
      itemsPlural: 'المجموعات الدراسية',
      client: 'طالب',
      clientsPlural: 'الطلاب',
      record: 'سجل حصة',
      recordsPlural: 'الحضور والامتحانات',
      passCardTitle: 'كارنيه الطالب الرقمي',
      checkInLabel: 'بوابة حضور الطلاب',
      passCodePrefix: 'ST'
    },
    features: { attendanceAndExams: true, guardians: true, memberPassCard: true },
    recommendedCategories: ['teachers', 'schools', 'stationery']
  },
  edu_center: {
    id: 'edu_center',
    labelAr: 'مركز تعليمي وسنتر تدريبي',
    shortLabelAr: 'مركز تعليمي',
    descriptionAr: 'إدارة القاعات والدورات والمدرسين، إصدار كارنيهات بباسورد للمتدربين، بوابة الحضور، والاشتراكات الشهرية',
    hasWorkspace: true,
    workspaceTitleAr: 'نظام إدارة المركز التعليمي',
    businessPlaceholderAr: 'اسم المركز (مثال: سنتر النخبة التعليمي)',
    defaultLedgerCategoryAr: 'اشتراكات الدورات',
    tabs: [
      { id: 'overview', labelAr: 'لوحة المركز' },
      { id: 'items', labelAr: 'الدورات والقاعات' },
      { id: 'clients', labelAr: 'المتدربين والكارنيهات' },
      { id: 'records', labelAr: 'الحضور والمحاضرات' },
      { id: 'debts', labelAr: 'الاشتراكات والأقساط' },
      { id: 'accounts', labelAr: 'خزينة المركز' },
      { id: 'staff', labelAr: 'المدرسين والإدارة' },
      { id: 'reports', labelAr: 'تقارير المركز' }
    ],
    entityLabels: {
      item: 'دورة تدريبية',
      itemsPlural: 'الدورات والقاعات',
      client: 'متدرب',
      clientsPlural: 'المتدربين',
      record: 'سجل محاضرة',
      recordsPlural: 'الحضور والمحاضرات',
      passCardTitle: 'كارنيه المتدرب الرقمي',
      checkInLabel: 'بوابة حضور المركز',
      passCodePrefix: 'CT'
    },
    features: { attendanceAndExams: true, guardians: true, staff: true, memberPassCard: true },
    recommendedCategories: ['teachers', 'schools', 'stationery']
  },
  stationery: {
    id: 'stationery',
    labelAr: 'مكتبة ومركز طباعة',
    shortLabelAr: 'مكتبة وطباعة',
    descriptionAr: 'الأدوات المكتبية والمذكرات والمخزون، طلبات الطباعة والتصوير، الموردين، والحسابات اليومية',
    hasWorkspace: true,
    workspaceTitleAr: 'نظام إدارة المكتبة والطباعة',
    businessPlaceholderAr: 'اسم المكتبة (مثال: مكتبة القلم)',
    defaultLedgerCategoryAr: 'مبيعات وطباعة',
    tabs: [
      { id: 'overview', labelAr: 'لوحة المكتبة' },
      { id: 'items', labelAr: 'الأصناف والمذكرات' },
      { id: 'records', labelAr: 'طلبات الطباعة' },
      { id: 'accounts', labelAr: 'حسابات المكتبة' },
      { id: 'debts', labelAr: 'الديون والآجل' },
      { id: 'clients', labelAr: 'العملاء' },
      { id: 'suppliers', labelAr: 'الموردين' },
      { id: 'reports', labelAr: 'التقارير' }
    ],
    entityLabels: {
      item: 'صنف مكتبي',
      itemsPlural: 'الأصناف والمذكرات',
      client: 'عميل',
      clientsPlural: 'العملاء',
      record: 'طلب طباعة',
      recordsPlural: 'طلبات الطباعة والمبيعات'
    },
    features: { inventory: true, barcode: true, suppliers: true },
    recommendedCategories: ['stationery', 'teachers', 'schools']
  },
  lawyer: {
    id: 'lawyer',
    labelAr: 'محامي ومكتب قانوني',
    shortLabelAr: 'مكتب محاماة',
    descriptionAr: 'إدارة القضايا والملفات القانونية، جدول الجلسات، الموكلين، الأتعاب والأقساط، والمحامين المساعدين',
    hasWorkspace: true,
    workspaceTitleAr: 'نظام إدارة المكتب القانوني',
    businessPlaceholderAr: 'اسم المكتب (مثال: مكتب المستشار القانوني)',
    defaultLedgerCategoryAr: 'أتعاب قضايا',
    tabs: [
      { id: 'overview', labelAr: 'لوحة المكتب' },
      { id: 'items', labelAr: 'القضايا والملفات' },
      { id: 'records', labelAr: 'جدول الجلسات' },
      { id: 'clients', labelAr: 'الموكلين' },
      { id: 'debts', labelAr: 'الأتعاب والأقساط' },
      { id: 'accounts', labelAr: 'حسابات المكتب' },
      { id: 'staff', labelAr: 'المحامين المساعدين' },
      { id: 'reports', labelAr: 'التقارير' }
    ],
    entityLabels: {
      item: 'قضية قانونية',
      itemsPlural: 'القضايا والملفات',
      client: 'موكل',
      clientsPlural: 'الموكلين',
      record: 'جلسة قضائية',
      recordsPlural: 'جدول الجلسات'
    },
    features: { staff: true, progressTracking: true },
    recommendedCategories: ['lawyers']
  },
  workshop: {
    id: 'workshop',
    labelAr: 'ورشة وحرفي ومركز صيانة',
    shortLabelAr: 'ورشة صيانة',
    descriptionAr: 'أوامر الشغل والصيانة، قطع الغيار والمخزون، العملاء، المقايسات والمدفوعات الجزئية والفنيين',
    hasWorkspace: true,
    workspaceTitleAr: 'نظام إدارة الورشة والصيانة',
    businessPlaceholderAr: 'اسم الورشة أو المركز',
    defaultLedgerCategoryAr: 'إيرادات الصيانة',
    tabs: [
      { id: 'overview', labelAr: 'لوحة الورشة' },
      { id: 'records', labelAr: 'أوامر الصيانة' },
      { id: 'items', labelAr: 'قطع الغيار' },
      { id: 'clients', labelAr: 'عملاء الورشة' },
      { id: 'debts', labelAr: 'المتبقي والآجل' },
      { id: 'accounts', labelAr: 'حسابات الورشة' },
      { id: 'suppliers', labelAr: 'موردي القطع' },
      { id: 'staff', labelAr: 'الفنيين' },
      { id: 'reports', labelAr: 'التقارير' }
    ],
    entityLabels: {
      item: 'قطعة غيار',
      itemsPlural: 'قطع الغيار والمخزون',
      client: 'عميل',
      clientsPlural: 'عملاء الورشة',
      record: 'أمر صيانة',
      recordsPlural: 'أوامر الصيانة'
    },
    features: { inventory: true, suppliers: true, staff: true, progressTracking: true },
    recommendedCategories: ['craftsmen', 'transport']
  },
  transport: {
    id: 'transport',
    labelAr: 'نقل وتوصيل وسائقين',
    shortLabelAr: 'نقل وتوصيل',
    descriptionAr: 'الرحلات وطلبات التوصيل، المركبات وخطوط السير، السائقين، التحصيل، ومصروفات الوقود والصيانة',
    hasWorkspace: true,
    workspaceTitleAr: 'نظام إدارة النقل والتوصيل',
    businessPlaceholderAr: 'اسم خدمة النقل أو التوصيل',
    defaultLedgerCategoryAr: 'إيرادات التوصيل',
    tabs: [
      { id: 'overview', labelAr: 'لوحة التشغيل' },
      { id: 'records', labelAr: 'الرحلات والتوصيلات' },
      { id: 'items', labelAr: 'المركبات والخطوط' },
      { id: 'clients', labelAr: 'العملاء' },
      { id: 'accounts', labelAr: 'الإيرادات والوقود' },
      { id: 'debts', labelAr: 'التحصيل والآجل' },
      { id: 'staff', labelAr: 'السائقين والمناديب' },
      { id: 'reports', labelAr: 'التقارير' }
    ],
    entityLabels: {
      item: 'مركبة',
      itemsPlural: 'المركبات والخطوط',
      client: 'عميل',
      clientsPlural: 'العملاء',
      record: 'رحلة توصيل',
      recordsPlural: 'الرحلات والتوصيلات'
    },
    features: { staff: true },
    recommendedCategories: ['transport', 'delivery']
  },
  contractor: {
    id: 'contractor',
    labelAr: 'مقاولات وتشطيبات وهندسة',
    shortLabelAr: 'مقاولات وهندسة',
    descriptionAr: 'المشاريع ونسب الإنجاز، موردي الخامات، العمال، المستخلصات والدفعات الجزئية والحسابات',
    hasWorkspace: true,
    workspaceTitleAr: 'نظام إدارة المشاريع والمقاولات',
    businessPlaceholderAr: 'اسم المكتب الهندسي أو المقاول',
    defaultLedgerCategoryAr: 'دفعات المشاريع',
    tabs: [
      { id: 'overview', labelAr: 'لوحة المشاريع' },
      { id: 'items', labelAr: 'المشاريع والمواقع' },
      { id: 'records', labelAr: 'المستخلصات والمهام' },
      { id: 'clients', labelAr: 'أصحاب المشاريع' },
      { id: 'suppliers', labelAr: 'موردي الخامات' },
      { id: 'debts', labelAr: 'الدفعات والمتبقي' },
      { id: 'accounts', labelAr: 'حسابات المشاريع' },
      { id: 'reports', labelAr: 'التقارير' }
    ],
    entityLabels: {
      item: 'مشروع',
      itemsPlural: 'المشاريع والمواقع',
      client: 'صاحب مشروع',
      clientsPlural: 'أصحاب المشاريع',
      record: 'مستخلص عمل',
      recordsPlural: 'المستخلصات والمهام'
    },
    features: { suppliers: true, progressTracking: true, staff: true },
    recommendedCategories: ['craftsmen']
  },
  beauty: {
    id: 'beauty',
    labelAr: 'مركز تجميل وحلاقة وعناية',
    shortLabelAr: 'تجميل وعناية',
    descriptionAr: 'الخدمات والباقات، الحجوزات والمواعيد، كارنيهات العضوية بالباسورد، المستلزمات، وحسابات المركز',
    hasWorkspace: true,
    workspaceTitleAr: 'نظام إدارة مركز التجميل والعناية',
    businessPlaceholderAr: 'اسم المركز أو الصالون',
    defaultLedgerCategoryAr: 'إيرادات الجلسات',
    tabs: [
      { id: 'overview', labelAr: 'لوحة المركز' },
      { id: 'records', labelAr: 'الحجوزات والجلسات' },
      { id: 'items', labelAr: 'الباقات والمستلزمات' },
      { id: 'clients', labelAr: 'الأعضاء والكارنيهات' },
      { id: 'accounts', labelAr: 'حسابات المركز' },
      { id: 'debts', labelAr: 'الاشتراكات المتبقية' },
      { id: 'staff', labelAr: 'طاقم العمل' },
      { id: 'reports', labelAr: 'التقارير' }
    ],
    entityLabels: {
      item: 'باقة عناية',
      itemsPlural: 'الباقات والمستلزمات',
      client: 'عضو',
      clientsPlural: 'الأعضاء والعملاء',
      record: 'حجز جلسة',
      recordsPlural: 'الحجوزات والجلسات',
      passCardTitle: 'كارنيه العضوية الرقمي',
      checkInLabel: 'تسجيل حضور جلسة',
      passCodePrefix: 'MB'
    },
    features: { inventory: true, staff: true, memberPassCard: true },
    recommendedCategories: ['craftsmen']
  },
  other: {
    id: 'other',
    labelAr: 'نشاط مهني خاص',
    shortLabelAr: 'نشاط خاص',
    descriptionAr: 'نظام إداري مرن لإدارة خدماتك وعملائك وحساباتك اليومية والديون والتقارير بخصوصية تامة',
    hasWorkspace: true,
    workspaceTitleAr: 'نظام إدارة النشاط الخاص',
    businessPlaceholderAr: 'اسم نشاطك التجاري أو المهني',
    defaultLedgerCategoryAr: 'إيرادات النشاط',
    tabs: [
      { id: 'overview', labelAr: 'لوحة الأداء' },
      { id: 'items', labelAr: 'الخدمات والبنود' },
      { id: 'records', labelAr: 'العمليات والمواعيد' },
      { id: 'clients', labelAr: 'العملاء' },
      { id: 'accounts', labelAr: 'الحسابات اليومية' },
      { id: 'debts', labelAr: 'الديون والمستحقات' },
      { id: 'staff', labelAr: 'فريق العمل' },
      { id: 'reports', labelAr: 'التقارير' }
    ],
    entityLabels: {
      item: 'خدمة',
      itemsPlural: 'الخدمات والبنود',
      client: 'عميل',
      clientsPlural: 'العملاء',
      record: 'عملية',
      recordsPlural: 'العمليات والمواعيد'
    },
    features: { inventory: true, staff: true },
    recommendedCategories: ['doctors', 'pharmacies', 'groceries']
  }
};

// ── Onboarding State ─────────────────────────────────────────────────
export interface OnboardingState {
  completed: boolean;
  role: UserRoleType;
  shopSubType?: ShopSubType;
  customActivityName?: string;
  interests: string[];
  completedAt?: string;
}

// ── ERP Entities (100% Empty on First Use — ZERO Fake Data) ──────────
export interface WorkspaceItem {
  id: string;
  name: string;
  category?: string;
  variantSpec?: string;
  unitLabel?: string;
  batchNo?: string;
  costPrice?: number;
  price?: number;
  stock?: number;
  lowStockThreshold?: number;
  barcode?: string;
  expiryDate?: string;
  supplierName?: string;
  scheduleText?: string;
  normalRange?: string;
  progressPercent?: number;
  notes?: string;
  updatedAt: string;
}

export interface WorkspaceClient {
  id: string;
  name: string;
  phone?: string;
  guardianName?: string;
  guardianPhone?: string;
  fileCode?: string;
  groupOrTag?: string;
  notes?: string;
  // Digital Member / Student / Patient ID Card credentials
  passCode?: string;
  passPin?: string;
  passActive?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PassCheckInResult {
  ok: boolean;
  alreadyCheckedIn?: boolean;
  client?: WorkspaceClient;
  record?: WorkspaceRecord;
  message: string;
}

export type LabSampleStage = 'registered' | 'collected' | 'testing' | 'ready' | 'delivered';
export type AttendanceState = 'present' | 'absent' | 'late';

export interface WorkspaceLineItem {
  itemId?: string;
  name: string;
  qty: number;
  unitPrice: number;
}

export interface WorkspaceRecord {
  id: string;
  kind: 'order' | 'appointment' | 'prescription' | 'lab_test' | 'attendance' | 'exam' | 'homework' | 'work_order' | 'session' | 'trip' | 'extract';
  title: string;
  clientName?: string;
  clientPhone?: string;
  date?: string;
  timeSlot?: string;
  queueNumber?: number;
  amount?: number;
  paidAmount?: number;
  paymentType?: 'cash' | 'transfer' | 'credit';
  orderChannel?: 'instore' | 'delivery' | 'takeaway';
  lineItems?: WorkspaceLineItem[];
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled';
  sampleStage?: LabSampleStage;
  resultSummary?: string;
  attendanceStatus?: AttendanceState;
  score?: number;
  maxScore?: number;
  targetPharmacy?: string;
  details?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PosCheckoutInput {
  lines: PosLineCalculationInput[];
  discount?: number;
  paidAmount?: number;
  paymentMethod: 'cash' | 'transfer' | 'installment';
  orderChannel?: 'instore' | 'delivery' | 'takeaway';
  clientName?: string;
  clientPhone?: string;
  notes?: string;
  recordKind?: 'order' | 'prescription';
}

export interface PosCheckoutResult {
  record: WorkspaceRecord;
  totals: PosTotalsResult;
  createdDebt?: WorkspaceDebt;
}

export interface WorkspaceLedgerEntry {
  id: string;
  type: 'income' | 'expense';
  category: string;
  title: string;
  amount: number;
  paymentMethod: 'cash' | 'transfer' | 'installment';
  date: string;
  relatedParty?: string;
  notes?: string;
  createdAt: string;
}

export interface DebtPaymentEntry {
  id: string;
  amount: number;
  date: string;
  note?: string;
}

export interface WorkspaceDebt {
  id: string;
  direction: 'receivable' | 'payable'; // لنا عند عميل / علينا لمورد
  partyName: string;
  partyPhone?: string;
  title: string;
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  dueDate?: string;
  payments: DebtPaymentEntry[];
  status: 'open' | 'partial' | 'paid';
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceSupplier {
  id: string;
  name: string;
  phone?: string;
  category?: string;
  notes?: string;
  totalPurchased: number;
  createdAt: string;
}

export type StaffPermission = 'inventory' | 'clients' | 'records' | 'accounts' | 'debts' | 'reports';

export interface WorkspaceStaffMember {
  id: string;
  name: string;
  roleTitle: string;
  phone?: string;
  permissions: StaffPermission[];
  isActive: boolean;
  createdAt: string;
}

export interface WorkspaceData {
  ownerId: string;
  activityType: UserRoleType;
  activityLocked: boolean;
  shopSubType?: ShopSubType;
  customActivityName?: string;
  businessName: string;
  setupWelcomeDismissed: boolean;
  items: WorkspaceItem[];
  clients: WorkspaceClient[];
  records: WorkspaceRecord[];
  ledger: WorkspaceLedgerEntry[];
  debts: WorkspaceDebt[];
  suppliers: WorkspaceSupplier[];
  staff: WorkspaceStaffMember[];
  updatedAt: string;
}

export interface WorkspaceSyncOp {
  opId: string;
  ownerId: string;
  entity: 'meta' | 'item' | 'client' | 'record' | 'ledger' | 'debt' | 'supplier' | 'staff';
  action: 'upsert' | 'delete';
  payload: unknown;
  timestamp: string;
}

export type SyncStatus = 'local_only' | 'pending_sync' | 'syncing' | 'synced';

const ONBOARDING_KEY = 'shaha_onboarding_v1';
const GUEST_ID_KEY = 'shaha_guest_owner_id_v1';

function getOrCreateGuestId(): string {
  if (typeof window === 'undefined') return 'guest_local';
  try {
    let id = localStorage.getItem(GUEST_ID_KEY);
    if (!id) {
      id = `guest_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      localStorage.setItem(GUEST_ID_KEY, id);
    }
    return id;
  } catch {
    return 'guest_local';
  }
}

function emptyWorkspace(ownerId: string, activityType: UserRoleType = 'citizen', locked = false): WorkspaceData {
  return {
    ownerId,
    activityType,
    activityLocked: locked,
    businessName: '',
    setupWelcomeDismissed: false,
    items: [],
    clients: [],
    records: [],
    ledger: [],
    debts: [],
    suppliers: [],
    staff: [],
    updatedAt: new Date().toISOString()
  };
}

function hydrateWorkspace(raw: Partial<WorkspaceData> | null, ownerId: string, fallbackRole: UserRoleType): WorkspaceData {
  const base = emptyWorkspace(ownerId, fallbackRole, fallbackRole !== 'citizen');
  if (!raw) return base;
  return {
    ...base,
    ...raw,
    ownerId,
    items: Array.isArray(raw.items) ? raw.items : [],
    clients: Array.isArray(raw.clients) ? raw.clients : [],
    records: Array.isArray(raw.records) ? raw.records : [],
    ledger: Array.isArray(raw.ledger) ? raw.ledger : [],
    debts: Array.isArray(raw.debts) ? raw.debts : [],
    suppliers: Array.isArray(raw.suppliers) ? raw.suppliers : [],
    staff: Array.isArray(raw.staff) ? raw.staff : []
  };
}

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const decrypted = decryptLocalString(raw);
    if (!decrypted) return fallback;
    const parsed = JSON.parse(decrypted) as T;
    // Transparent one-time upgrade of legacy plaintext localStorage to encrypted storage
    if (!raw.startsWith('shaha_enc_v2:')) {
      try {
        localStorage.setItem(key, encryptLocalString(JSON.stringify(parsed)));
      } catch {}
    }
    return parsed;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, val: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, encryptLocalString(JSON.stringify(val)));
  } catch {}
}

interface WorkspaceContextType {
  onboarding: OnboardingState;
  showOnboardingModal: boolean;
  openOnboarding: () => void;
  closeOnboarding: () => void;
  completeOnboarding: (data: Omit<OnboardingState, 'completed' | 'completedAt'>) => void;
  updateInterests: (interests: string[]) => void;

  workspace: WorkspaceData;
  isWorkspaceActivated: boolean;
  activityConfig: ActivityTypeConfig;
  syncStatus: SyncStatus;
  pendingOpsCount: number;
  lastSyncedAt: string | null;

  // One-time activation ONLY if user started as citizen without a locked activity
  activateInitialWorkspaceActivity: (
    activityType: UserRoleType,
    businessName?: string,
    customActivityName?: string,
    shopSubType?: ShopSubType
  ) => void;
  updateWorkspaceMeta: (
    patch: Partial<Pick<WorkspaceData, 'businessName' | 'setupWelcomeDismissed' | 'shopSubType'>>
  ) => void;

  upsertWorkspaceItem: (item: Omit<WorkspaceItem, 'id' | 'updatedAt'> & { id?: string }) => WorkspaceItem;
  adjustItemStock: (itemId: string, delta: number) => void;
  updateItemProgress: (itemId: string, progressPercent: number) => void;
  deleteWorkspaceItem: (id: string) => void;

  upsertWorkspaceClient: (client: Omit<WorkspaceClient, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => WorkspaceClient;
  deleteWorkspaceClient: (id: string) => void;
  regenerateClientPassPin: (clientId: string, customPin?: string) => WorkspaceClient | null;
  toggleClientPassActive: (clientId: string) => void;
  checkInWithPassCard: (codeOrPhone: string, pin: string, note?: string) => PassCheckInResult;

  upsertWorkspaceRecord: (rec: Omit<WorkspaceRecord, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => WorkspaceRecord;
  deleteWorkspaceRecord: (id: string) => void;

  // Specialized Atomic ERP Operations
  checkoutPosSale: (input: PosCheckoutInput) => PosCheckoutResult | null;
  recordBulkAttendance: (
    date: string,
    groupLabel: string,
    entries: { clientName: string; clientPhone?: string; status: AttendanceState }[]
  ) => number;
  recordBulkExamScores: (
    date: string,
    examTitle: string,
    maxScore: number,
    entries: { clientName: string; clientPhone?: string; score: number }[]
  ) => number;
  generateMonthlyTuitionDues: (
    monthLabel: string,
    defaultAmount: number,
    groupFilter?: string,
    dueDate?: string
  ) => number;
  advanceClinicQueue: (recordId: string, nextStatus: 'in_progress' | 'completed' | 'cancelled') => void;
  advanceLabSampleStage: (recordId: string, nextStage: LabSampleStage, resultSummary?: string) => void;

  addLedgerEntry: (entry: Omit<WorkspaceLedgerEntry, 'id' | 'createdAt'>) => WorkspaceLedgerEntry;
  deleteLedgerEntry: (id: string) => void;

  addDebt: (debt: Omit<WorkspaceDebt, 'id' | 'paidAmount' | 'remainingAmount' | 'payments' | 'status' | 'createdAt' | 'updatedAt'> & { initialPaid?: number }) => WorkspaceDebt;
  recordDebtPayment: (debtId: string, amount: number, note?: string) => void;
  deleteDebt: (id: string) => void;

  addSupplier: (sup: Omit<WorkspaceSupplier, 'id' | 'createdAt'>) => WorkspaceSupplier;
  deleteSupplier: (id: string) => void;

  upsertStaffMember: (member: Omit<WorkspaceStaffMember, 'id' | 'createdAt'> & { id?: string }) => WorkspaceStaffMember;
  deleteStaffMember: (id: string) => void;

  syncNow: () => Promise<boolean>;
  exportOwnWorkspaceJson: () => string;
  restoreWorkspaceData: (incoming: Partial<WorkspaceData>, mode: 'merge' | 'replace') => void;
  resetLocalWorkspaceAndOnboarding: () => void;
}

const WorkspaceContext = createContext<WorkspaceContextType | null>(null);

export const WorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser, isOnline } = useDirectory();

  const [guestId] = useState<string>(() => getOrCreateGuestId());
  const ownerId = currentUser?.uid || guestId;
  const prevOwnerRef = useRef<string>(ownerId);

  const [onboarding, setOnboarding] = useState<OnboardingState>(() =>
    readJson<OnboardingState>(ONBOARDING_KEY, {
      completed: false,
      role: 'citizen',
      interests: []
    })
  );

  const [showOnboardingModal, setShowOnboardingModal] = useState<boolean>(() => !onboarding.completed);

  const wsStorageKey = `shaha_workspace_data_v1_${ownerId}`;
  const queueStorageKey = `shaha_workspace_queue_v1_${ownerId}`;

  const [workspace, setWorkspace] = useState<WorkspaceData>(() =>
    hydrateWorkspace(readJson<Partial<WorkspaceData> | null>(wsStorageKey, null), ownerId, onboarding.role)
  );

  const [pendingOps, setPendingOps] = useState<WorkspaceSyncOp[]>(() =>
    readJson<WorkspaceSyncOp[]>(queueStorageKey, [])
  );
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(() =>
    pendingOps.length > 0 ? 'pending_sync' : 'local_only'
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  // Guest -> Authenticated Account migration
  useEffect(() => {
    const prevOwner = prevOwnerRef.current;
    if (prevOwner === ownerId) return;
    prevOwnerRef.current = ownerId;

    const targetKey = `shaha_workspace_data_v1_${ownerId}`;
    const targetQueueKey = `shaha_workspace_queue_v1_${ownerId}`;
    const existingAccountWs = readJson<Partial<WorkspaceData> | null>(targetKey, null);

    if (prevOwner.startsWith('guest_') && currentUser?.uid) {
      const guestWs = readJson<Partial<WorkspaceData> | null>(`shaha_workspace_data_v1_${prevOwner}`, null);
      const guestQueue = readJson<WorkspaceSyncOp[]>(`shaha_workspace_queue_v1_${prevOwner}`, []);
      if (!existingAccountWs && guestWs) {
        const migrated = hydrateWorkspace(guestWs, currentUser.uid, onboarding.role);
        writeJson(targetKey, migrated);
        setWorkspace(migrated);
        if (guestQueue.length > 0) {
          const remapped = guestQueue.map(op => ({ ...op, ownerId: currentUser.uid }));
          writeJson(targetQueueKey, remapped);
          setPendingOps(remapped);
          setSyncStatus('pending_sync');
        }
        return;
      }
    }

    const loaded = hydrateWorkspace(existingAccountWs, ownerId, onboarding.role);
    setWorkspace(loaded);
    const loadedQueue = readJson<WorkspaceSyncOp[]>(targetQueueKey, []);
    setPendingOps(loadedQueue);
    setSyncStatus(loadedQueue.length > 0 ? 'pending_sync' : 'local_only');
  }, [ownerId, currentUser?.uid, onboarding.role]);

  const enqueueOp = useCallback(
    (entity: WorkspaceSyncOp['entity'], action: WorkspaceSyncOp['action'], payload: unknown) => {
      const op: WorkspaceSyncOp = {
        opId: `op_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        ownerId,
        entity,
        action,
        payload,
        timestamp: new Date().toISOString()
      };
      setPendingOps(prev => {
        const payloadId = (payload as { id?: string })?.id;
        const filtered = payloadId
          ? prev.filter(p => !(p.entity === entity && (p.payload as { id?: string })?.id === payloadId))
          : prev;
        const next = [...filtered, op];
        writeJson(queueStorageKey, next);
        return next;
      });
      setSyncStatus(currentUser ? 'pending_sync' : 'local_only');
    },
    [ownerId, queueStorageKey, currentUser]
  );

  const persistWorkspace = useCallback(
    (next: WorkspaceData) => {
      setWorkspace(next);
      writeJson(wsStorageKey, next);
    },
    [wsStorageKey]
  );

  const syncNow = useCallback(async (): Promise<boolean> => {
    if (!isOnline || !currentUser) {
      setSyncStatus(pendingOps.length > 0 && currentUser ? 'pending_sync' : 'local_only');
      return false;
    }
    if (pendingOps.length === 0) return true;

    setSyncStatus('syncing');
    try {
      const idToken = await currentUser.getIdToken();
      const res = await fetch(apiUrl('/api/workspace/sync'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`
        },
        body: JSON.stringify({ workspace, operations: pendingOps })
      });
      if (!res.ok) {
        setSyncStatus('pending_sync');
        return false;
      }
      const data = await res.json();
      if (data?.success) {
        setPendingOps([]);
        writeJson(queueStorageKey, []);
        setSyncStatus('synced');
        setLastSyncedAt(new Date().toISOString());
        return true;
      }
      setSyncStatus('pending_sync');
      return false;
    } catch {
      setSyncStatus('pending_sync');
      return false;
    }
  }, [isOnline, currentUser, pendingOps, workspace, queueStorageKey]);

  useEffect(() => {
    if (isOnline && currentUser && pendingOps.length > 0) {
      const timer = window.setTimeout(() => void syncNow(), 1500);
      return () => window.clearTimeout(timer);
    }
  }, [isOnline, currentUser, pendingOps.length, syncNow]);

  const completeOnboarding = useCallback(
    (data: Omit<OnboardingState, 'completed' | 'completedAt'>) => {
      // If activity was already locked earlier, preserve the locked role
      const resolvedRole = workspace.activityLocked ? workspace.activityType : data.role;
      const resolvedShopSubType =
        resolvedRole === 'shop' ? data.shopSubType || workspace.shopSubType || 'general' : undefined;
      const next: OnboardingState = {
        ...data,
        role: resolvedRole,
        shopSubType: resolvedShopSubType,
        completed: true,
        completedAt: new Date().toISOString()
      };
      setOnboarding(next);
      writeJson(ONBOARDING_KEY, next);
      setShowOnboardingModal(false);

      const roleDefaults = WORKSPACE_ACTIVITY_REGISTRY[resolvedRole]?.recommendedCategories || [];
      data.interests.forEach(catId => recordCategoryInterest(catId, 4));
      roleDefaults.forEach(catId => recordCategoryInterest(catId, 1));

      if (!workspace.activityLocked && resolvedRole !== 'citizen') {
        const updatedWs: WorkspaceData = {
          ...workspace,
          activityType: resolvedRole,
          activityLocked: true,
          shopSubType: resolvedShopSubType,
          customActivityName: data.customActivityName,
          updatedAt: new Date().toISOString()
        };
        persistWorkspace(updatedWs);
        enqueueOp('meta', 'upsert', {
          activityType: resolvedRole,
          activityLocked: true,
          shopSubType: resolvedShopSubType
        });
      }
    },
    [workspace, persistWorkspace, enqueueOp]
  );

  const updateInterests = useCallback((interests: string[]) => {
    setOnboarding(prev => {
      const next: OnboardingState = { ...prev, interests };
      writeJson(ONBOARDING_KEY, next);
      interests.forEach(catId => recordCategoryInterest(catId, 3));
      return next;
    });
  }, []);

  // One-time initial activation ONLY when a citizen activates their workspace for the first time
  const activateInitialWorkspaceActivity = useCallback(
    (activityType: UserRoleType, businessName?: string, customActivityName?: string, shopSubType?: ShopSubType) => {
      if (workspace.activityLocked || activityType === 'citizen') return;
      const now = new Date().toISOString();
      const resolvedShopSubType = activityType === 'shop' ? shopSubType || 'general' : undefined;
      const updatedWs: WorkspaceData = {
        ...workspace,
        activityType,
        activityLocked: true,
        shopSubType: resolvedShopSubType,
        businessName: businessName?.trim() || workspace.businessName,
        customActivityName: customActivityName?.trim() || undefined,
        updatedAt: now
      };
      persistWorkspace(updatedWs);
      setOnboarding(prev => {
        const next: OnboardingState = {
          ...prev,
          role: activityType,
          shopSubType: resolvedShopSubType,
          customActivityName
        };
        writeJson(ONBOARDING_KEY, next);
        return next;
      });
      enqueueOp('meta', 'upsert', {
        activityType,
        activityLocked: true,
        businessName,
        shopSubType: resolvedShopSubType
      });
    },
    [workspace, persistWorkspace, enqueueOp]
  );

  const updateWorkspaceMeta = useCallback(
    (patch: Partial<Pick<WorkspaceData, 'businessName' | 'setupWelcomeDismissed' | 'shopSubType'>>) => {
      const safePatch = { ...patch };
      // Only allow shopSubType updates inside an actual shop workspace (never cross-profession)
      if (workspace.activityType !== 'shop') {
        delete safePatch.shopSubType;
      }
      const next: WorkspaceData = {
        ...workspace,
        ...safePatch,
        updatedAt: new Date().toISOString()
      };
      persistWorkspace(next);
      enqueueOp('meta', 'upsert', safePatch);
    },
    [workspace, persistWorkspace, enqueueOp]
  );

  const upsertWorkspaceItem = useCallback(
    (item: Omit<WorkspaceItem, 'id' | 'updatedAt'> & { id?: string }): WorkspaceItem => {
      const entry: WorkspaceItem = {
        ...item,
        id: item.id || `wsi_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        updatedAt: new Date().toISOString()
      };
      const exists = workspace.items.some(i => i.id === entry.id);
      const nextItems = exists
        ? workspace.items.map(i => (i.id === entry.id ? entry : i))
        : [entry, ...workspace.items];
      persistWorkspace({ ...workspace, items: nextItems, updatedAt: entry.updatedAt });
      enqueueOp('item', 'upsert', entry);
      return entry;
    },
    [workspace, persistWorkspace, enqueueOp]
  );

  const adjustItemStock = useCallback(
    (itemId: string, delta: number) => {
      const target = workspace.items.find(i => i.id === itemId);
      if (!target) return;
      const now = new Date().toISOString();
      const nextStock = Math.max(0, (target.stock ?? 0) + delta);
      const updated: WorkspaceItem = { ...target, stock: nextStock, updatedAt: now };
      persistWorkspace({
        ...workspace,
        items: workspace.items.map(i => (i.id === itemId ? updated : i)),
        updatedAt: now
      });
      enqueueOp('item', 'upsert', updated);
    },
    [workspace, persistWorkspace, enqueueOp]
  );

  const updateItemProgress = useCallback(
    (itemId: string, progressPercent: number) => {
      const target = workspace.items.find(i => i.id === itemId);
      if (!target) return;
      const now = new Date().toISOString();
      const clamped = Math.max(0, Math.min(100, Math.round(progressPercent)));
      const updated: WorkspaceItem = { ...target, progressPercent: clamped, updatedAt: now };
      persistWorkspace({
        ...workspace,
        items: workspace.items.map(i => (i.id === itemId ? updated : i)),
        updatedAt: now
      });
      enqueueOp('item', 'upsert', updated);
    },
    [workspace, persistWorkspace, enqueueOp]
  );

  const deleteWorkspaceItem = useCallback(
    (id: string) => {
      const now = new Date().toISOString();
      persistWorkspace({ ...workspace, items: workspace.items.filter(i => i.id !== id), updatedAt: now });
      enqueueOp('item', 'delete', { id });
    },
    [workspace, persistWorkspace, enqueueOp]
  );

  const upsertWorkspaceClient = useCallback(
    (client: Omit<WorkspaceClient, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): WorkspaceClient => {
      const now = new Date().toISOString();
      const existing = client.id ? workspace.clients.find(c => c.id === client.id) : undefined;
      const cfg = WORKSPACE_ACTIVITY_REGISTRY[workspace.activityType] || WORKSPACE_ACTIVITY_REGISTRY.other;
      const needsPass = Boolean(cfg.features.memberPassCard);

      let passCode = client.passCode || existing?.passCode;
      let passPin = client.passPin || existing?.passPin;
      if (needsPass) {
        if (!passCode) {
          const prefix = cfg.entityLabels.passCodePrefix || 'ID';
          const usedCodes = new Set(workspace.clients.map(c => (c.passCode || '').toUpperCase()));
          let candidate = `${prefix}-${Math.floor(1000 + Math.random() * 9000)}`;
          for (let tries = 0; tries < 20 && usedCodes.has(candidate); tries++) {
            candidate = `${prefix}-${Math.floor(1000 + Math.random() * 9000)}`;
          }
          passCode = candidate;
        }
        if (!passPin) {
          passPin = String(Math.floor(1000 + Math.random() * 9000));
        }
      }

      const entry: WorkspaceClient = {
        ...client,
        id: client.id || `wsc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        passCode,
        passPin,
        passActive: client.passActive ?? existing?.passActive ?? (needsPass ? true : undefined),
        createdAt: existing?.createdAt || now,
        updatedAt: now
      };
      const nextClients = existing
        ? workspace.clients.map(c => (c.id === entry.id ? entry : c))
        : [entry, ...workspace.clients];
      persistWorkspace({ ...workspace, clients: nextClients, updatedAt: now });
      enqueueOp('client', 'upsert', entry);
      return entry;
    },
    [workspace, persistWorkspace, enqueueOp]
  );

  const regenerateClientPassPin = useCallback(
    (clientId: string, customPin?: string): WorkspaceClient | null => {
      const existing = workspace.clients.find(c => c.id === clientId);
      if (!existing) return null;
      const cfg = WORKSPACE_ACTIVITY_REGISTRY[workspace.activityType] || WORKSPACE_ACTIVITY_REGISTRY.other;
      const prefix = cfg.entityLabels.passCodePrefix || 'ID';
      const cleanPin = (customPin || '').replace(/\s+/g, '').slice(0, 12);
      const nextPin = cleanPin.length >= 4 ? cleanPin : String(Math.floor(1000 + Math.random() * 9000));
      const nextCode = existing.passCode || `${prefix}-${Math.floor(1000 + Math.random() * 9000)}`;
      const now = new Date().toISOString();
      const updated: WorkspaceClient = {
        ...existing,
        passCode: nextCode,
        passPin: nextPin,
        passActive: true,
        updatedAt: now
      };
      const nextClients = workspace.clients.map(c => (c.id === clientId ? updated : c));
      persistWorkspace({ ...workspace, clients: nextClients, updatedAt: now });
      enqueueOp('client', 'upsert', updated);
      return updated;
    },
    [workspace, persistWorkspace, enqueueOp]
  );

  const toggleClientPassActive = useCallback(
    (clientId: string) => {
      const existing = workspace.clients.find(c => c.id === clientId);
      if (!existing) return;
      const now = new Date().toISOString();
      const updated: WorkspaceClient = {
        ...existing,
        passActive: existing.passActive === false ? true : false,
        updatedAt: now
      };
      const nextClients = workspace.clients.map(c => (c.id === clientId ? updated : c));
      persistWorkspace({ ...workspace, clients: nextClients, updatedAt: now });
      enqueueOp('client', 'upsert', updated);
    },
    [workspace, persistWorkspace, enqueueOp]
  );

  const checkInWithPassCard = useCallback(
    (codeOrPhone: string, pin: string, note?: string): PassCheckInResult => {
      const cleanIdentifier = codeOrPhone.trim().toUpperCase();
      const cleanPhoneDigits = codeOrPhone.replace(/\D/g, '');
      const cleanPin = pin.trim();
      const cfg = WORKSPACE_ACTIVITY_REGISTRY[workspace.activityType] || WORKSPACE_ACTIVITY_REGISTRY.other;
      const memberWord = cfg.entityLabels.client;

      if (!cleanIdentifier || !cleanPin) {
        return { ok: false, message: 'يرجى إدخال رقم الكارنيه وكلمة المرور.' };
      }

      const matched = workspace.clients.find(c => {
        const codeMatch = (c.passCode || '').trim().toUpperCase() === cleanIdentifier;
        const phoneMatch = cleanPhoneDigits.length >= 8 && (c.phone || '').replace(/\D/g, '') === cleanPhoneDigits;
        return codeMatch || phoneMatch;
      });

      if (!matched) {
        return { ok: false, message: `لم يتم العثور على ${memberWord} بهذا الكود أو الرقم.` };
      }
      if (matched.passActive === false) {
        return { ok: false, message: `تم إيقاف كارنيه ${matched.name} مؤقتًا. يرجى مراجعة الإدارة.` };
      }
      if ((matched.passPin || '').trim() !== cleanPin) {
        return { ok: false, message: 'كلمة المرور (PIN) غير صحيحة. يرجى التأكد وإعادة المحاولة.' };
      }

      const todayStr = new Date().toISOString().slice(0, 10);
      const timeStr = new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });

      // Prevent duplicate check-in for the same person on the same day
      const existingToday = workspace.records.find(
        r =>
          (r.kind === 'attendance' || r.kind === 'appointment') &&
          r.date === todayStr &&
          r.clientName === matched.name &&
          r.attendanceStatus === 'present'
      );
      if (existingToday) {
        return {
          ok: true,
          alreadyCheckedIn: true,
          client: matched,
          record: existingToday,
          message: `تم تسجيل حضور ${matched.name} بالفعل اليوم (${existingToday.timeSlot || timeStr}).`
        };
      }

      const now = new Date().toISOString();
      const isClinicOrLab = workspace.activityType === 'doctor' || workspace.activityType === 'lab';
      const sameDayQueue = isClinicOrLab
        ? workspace.records.filter(r => r.date === todayStr && r.status !== 'cancelled').length + 1
        : undefined;

      const record: WorkspaceRecord = {
        id: `wsr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        kind: isClinicOrLab ? 'appointment' : 'attendance',
        title: isClinicOrLab
          ? `وصول ${memberWord} بالكارنيه (${matched.passCode || ''})`
          : `حضور ${matched.groupOrTag ? `— ${matched.groupOrTag}` : 'بالكارنيه الرقمي'}`,
        clientName: matched.name,
        clientPhone: matched.phone,
        date: todayStr,
        timeSlot: timeStr,
        queueNumber: sameDayQueue,
        status: isClinicOrLab ? 'in_progress' : 'completed',
        attendanceStatus: 'present',
        details: note?.trim() || `تم التحقق بالكارنيه ${matched.passCode || ''}`,
        createdAt: now,
        updatedAt: now
      };

      persistWorkspace({ ...workspace, records: [record, ...workspace.records], updatedAt: now });
      enqueueOp('record', 'upsert', record);

      return {
        ok: true,
        alreadyCheckedIn: false,
        client: matched,
        record,
        message: isClinicOrLab
          ? `تم تسجيل وصول ${matched.name} بنجاح (دور رقم ${sameDayQueue} • ${timeStr}).`
          : `تم تسجيل حضور ${matched.name} بنجاح الساعة ${timeStr}!`
      };
    },
    [workspace, persistWorkspace, enqueueOp]
  );

  const deleteWorkspaceClient = useCallback(
    (id: string) => {
      const now = new Date().toISOString();
      persistWorkspace({ ...workspace, clients: workspace.clients.filter(c => c.id !== id), updatedAt: now });
      enqueueOp('client', 'delete', { id });
    },
    [workspace, persistWorkspace, enqueueOp]
  );

  const upsertWorkspaceRecord = useCallback(
    (rec: Omit<WorkspaceRecord, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): WorkspaceRecord => {
      const now = new Date().toISOString();
      const existing = rec.id ? workspace.records.find(r => r.id === rec.id) : undefined;
      const sameDayQueue =
        rec.kind === 'appointment' && !rec.queueNumber
          ? workspace.records.filter(r => r.kind === 'appointment' && r.date === rec.date && r.status !== 'cancelled').length + 1
          : rec.queueNumber;
      const entry: WorkspaceRecord = {
        ...rec,
        id: rec.id || `wsr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        queueNumber: sameDayQueue,
        createdAt: existing?.createdAt || now,
        updatedAt: now
      };
      const nextRecords = existing
        ? workspace.records.map(r => (r.id === entry.id ? entry : r))
        : [entry, ...workspace.records];
      persistWorkspace({ ...workspace, records: nextRecords, updatedAt: now });
      enqueueOp('record', 'upsert', entry);
      return entry;
    },
    [workspace, persistWorkspace, enqueueOp]
  );

  const deleteWorkspaceRecord = useCallback(
    (id: string) => {
      const now = new Date().toISOString();
      persistWorkspace({ ...workspace, records: workspace.records.filter(r => r.id !== id), updatedAt: now });
      enqueueOp('record', 'delete', { id });
    },
    [workspace, persistWorkspace, enqueueOp]
  );

  const checkoutPosSale = useCallback(
    (input: PosCheckoutInput): PosCheckoutResult | null => {
      const validLines = input.lines.filter(l => l.name.trim() && l.qty > 0);
      if (validLines.length === 0) return null;

      const now = new Date().toISOString();
      const todayStr = now.slice(0, 10);
      const timeStr = new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
      const totals = computePosTotals(validLines, input.discount || 0, input.paidAmount);
      const cfg = WORKSPACE_ACTIVITY_REGISTRY[workspace.activityType] || WORKSPACE_ACTIVITY_REGISTRY.other;

      // 1. Auto-deduct stock for matched inventory items (clamped >= 0)
      const deductedItems: WorkspaceItem[] = [];
      const nextItems = workspace.items.map(it => {
        const matchedQty = validLines
          .filter(l => l.itemId && l.itemId === it.id)
          .reduce((sum, l) => sum + Math.max(0, Number(l.qty) || 0), 0);
        if (matchedQty <= 0 || typeof it.stock !== 'number') return it;
        const updatedItem: WorkspaceItem = {
          ...it,
          stock: Math.max(0, Math.round((it.stock - matchedQty) * 100) / 100),
          updatedAt: now
        };
        deductedItems.push(updatedItem);
        return updatedItem;
      });

      // 2. Create detailed invoice record
      const summaryLine = validLines
        .slice(0, 3)
        .map(l => `${l.name} ×${l.qty}`)
        .join('، ');
      const extraCount = validLines.length > 3 ? ` (+${validLines.length - 3})` : '';
      const invoiceNo = `INV-${Date.now().toString().slice(-5)}`;
      const paymentType: WorkspaceRecord['paymentType'] =
        totals.remainingDebt > 0 ? 'credit' : input.paymentMethod === 'transfer' ? 'transfer' : 'cash';

      const record: WorkspaceRecord = {
        id: `wsr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        kind: input.recordKind || (workspace.activityType === 'pharmacy' ? 'prescription' : 'order'),
        title: `فاتورة ${invoiceNo}: ${summaryLine}${extraCount}`,
        clientName: input.clientName?.trim() || undefined,
        clientPhone: input.clientPhone?.trim() || undefined,
        date: todayStr,
        timeSlot: timeStr,
        amount: totals.netTotal,
        paidAmount: totals.paidAmount,
        paymentType,
        orderChannel: input.orderChannel,
        lineItems: validLines.slice(0, 50).map(l => ({
          itemId: l.itemId,
          name: l.name.trim(),
          qty: Number(l.qty) || 1,
          unitPrice: Number(l.unitPrice) || 0
        })),
        status: 'completed',
        details: [
          totals.discount > 0 ? `خصم: ${totals.discount} ج.م` : '',
          totals.remainingDebt > 0 ? `متبقي آجل: ${totals.remainingDebt} ج.م` : '',
          input.notes?.trim() || ''
        ]
          .filter(Boolean)
          .join(' · ') || undefined,
        createdAt: now,
        updatedAt: now
      };

      // 3. Auto-post paid amount into daily ledger
      const nextLedger = [...workspace.ledger];
      let createdLedger: WorkspaceLedgerEntry | undefined;
      if (totals.paidAmount > 0) {
        createdLedger = {
          id: `wsl_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          type: 'income',
          category: cfg.defaultLedgerCategoryAr || 'مبيعات يومية',
          title: `${record.title}${input.clientName ? ` — ${input.clientName}` : ''}`,
          amount: totals.paidAmount,
          paymentMethod: input.paymentMethod,
          date: todayStr,
          relatedParty: input.clientName?.trim() || undefined,
          notes: totals.discount > 0 ? `خصم مطبق: ${totals.discount} ج.م` : undefined,
          createdAt: now
        };
        nextLedger.unshift(createdLedger);
      }

      // 4. Auto-create receivable debt if remaining balance > 0
      const nextDebts = [...workspace.debts];
      let createdDebt: WorkspaceDebt | undefined;
      if (totals.remainingDebt > 0) {
        createdDebt = {
          id: `wsd_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          direction: 'receivable',
          partyName: input.clientName?.trim() || 'عميل آجل',
          partyPhone: input.clientPhone?.trim() || undefined,
          title: `متبقي ${invoiceNo} (${summaryLine})`,
          totalAmount: totals.netTotal,
          paidAmount: totals.paidAmount,
          remainingAmount: totals.remainingDebt,
          payments:
            totals.paidAmount > 0
              ? [{ id: `pay_${Date.now()}`, amount: totals.paidAmount, date: todayStr, note: 'مدفوع عند الفاتورة' }]
              : [],
          status: totals.paidAmount > 0 ? 'partial' : 'open',
          createdAt: now,
          updatedAt: now
        };
        nextDebts.unshift(createdDebt);
      }

      persistWorkspace({
        ...workspace,
        items: nextItems,
        records: [record, ...workspace.records],
        ledger: nextLedger,
        debts: nextDebts,
        updatedAt: now
      });

      deductedItems.forEach(it => enqueueOp('item', 'upsert', it));
      enqueueOp('record', 'upsert', record);
      if (createdLedger) enqueueOp('ledger', 'upsert', createdLedger);
      if (createdDebt) enqueueOp('debt', 'upsert', createdDebt);

      return { record, totals, createdDebt };
    },
    [workspace, persistWorkspace, enqueueOp]
  );

  const recordBulkAttendance = useCallback(
    (
      date: string,
      groupLabel: string,
      entries: { clientName: string; clientPhone?: string; status: AttendanceState }[]
    ): number => {
      const cleanEntries = entries.filter(e => e.clientName.trim());
      if (cleanEntries.length === 0) return 0;
      const now = new Date().toISOString();
      const timeStr = new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
      const targetDate = date || now.slice(0, 10);

      let nextRecords = [...workspace.records];
      const upserted: WorkspaceRecord[] = [];

      for (const entry of cleanEntries) {
        const cleanName = entry.clientName.trim();
        const existingIdx = nextRecords.findIndex(
          r => r.kind === 'attendance' && r.date === targetDate && (r.clientName || '').trim() === cleanName
        );
        if (existingIdx >= 0) {
          const updated: WorkspaceRecord = {
            ...nextRecords[existingIdx],
            attendanceStatus: entry.status,
            status: 'completed',
            updatedAt: now
          };
          nextRecords[existingIdx] = updated;
          upserted.push(updated);
        } else {
          const created: WorkspaceRecord = {
            id: `wsr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            kind: 'attendance',
            title: groupLabel ? `حضور مجموعة: ${groupLabel}` : 'تحضير الحصة اليومية',
            clientName: cleanName,
            clientPhone: entry.clientPhone?.trim() || undefined,
            date: targetDate,
            timeSlot: timeStr,
            status: 'completed',
            attendanceStatus: entry.status,
            createdAt: now,
            updatedAt: now
          };
          nextRecords = [created, ...nextRecords];
          upserted.push(created);
        }
      }

      persistWorkspace({ ...workspace, records: nextRecords, updatedAt: now });
      upserted.forEach(r => enqueueOp('record', 'upsert', r));
      return upserted.length;
    },
    [workspace, persistWorkspace, enqueueOp]
  );

  const recordBulkExamScores = useCallback(
    (
      date: string,
      examTitle: string,
      maxScore: number,
      entries: { clientName: string; clientPhone?: string; score: number }[]
    ): number => {
      const cleanTitle = examTitle.trim();
      const safeMax = Math.max(1, Number(maxScore) || 100);
      const valid = entries.filter(e => e.clientName.trim() && !Number.isNaN(e.score));
      if (!cleanTitle || valid.length === 0) return 0;

      const now = new Date().toISOString();
      const targetDate = date || now.slice(0, 10);
      const createdList: WorkspaceRecord[] = valid.map(e => ({
        id: `wsr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        kind: 'exam',
        title: cleanTitle,
        clientName: e.clientName.trim(),
        clientPhone: e.clientPhone?.trim() || undefined,
        date: targetDate,
        score: Math.max(0, Math.min(safeMax, Number(e.score))),
        maxScore: safeMax,
        status: 'completed',
        createdAt: now,
        updatedAt: now
      }));

      persistWorkspace({ ...workspace, records: [...createdList, ...workspace.records], updatedAt: now });
      createdList.forEach(r => enqueueOp('record', 'upsert', r));
      return createdList.length;
    },
    [workspace, persistWorkspace, enqueueOp]
  );

  const generateMonthlyTuitionDues = useCallback(
    (monthLabel: string, defaultAmount: number, groupFilter?: string, dueDate?: string): number => {
      const cleanMonth = monthLabel.trim();
      const amount = Math.max(0, Number(defaultAmount) || 0);
      if (!cleanMonth || amount <= 0) return 0;

      const targets = workspace.clients.filter(c => {
        if (!groupFilter || groupFilter === 'all') return true;
        return (c.groupOrTag || '').trim() === groupFilter.trim();
      });

      const now = new Date().toISOString();
      const titleText = `مصروفات ${cleanMonth}`;
      const existingKeys = new Set(
        workspace.debts
          .filter(d => d.direction === 'receivable')
          .map(d => `${d.partyName.trim().toLowerCase()}|${d.title.trim().toLowerCase()}`)
      );

      const added: WorkspaceDebt[] = [];
      for (const student of targets) {
        const key = `${student.name.trim().toLowerCase()}|${titleText.toLowerCase()}`;
        if (existingKeys.has(key)) continue;
        existingKeys.add(key);
        added.push({
          id: `wsd_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          direction: 'receivable',
          partyName: student.name,
          partyPhone: student.guardianPhone || student.phone,
          title: titleText,
          totalAmount: amount,
          paidAmount: 0,
          remainingAmount: amount,
          dueDate: dueDate || undefined,
          payments: [],
          status: 'open',
          createdAt: now,
          updatedAt: now
        });
      }

      if (added.length === 0) return 0;
      persistWorkspace({ ...workspace, debts: [...added, ...workspace.debts], updatedAt: now });
      added.forEach(d => enqueueOp('debt', 'upsert', d));
      return added.length;
    },
    [workspace, persistWorkspace, enqueueOp]
  );

  const advanceClinicQueue = useCallback(
    (recordId: string, nextStatus: 'in_progress' | 'completed' | 'cancelled') => {
      const target = workspace.records.find(r => r.id === recordId);
      if (!target) return;
      const now = new Date().toISOString();
      const touched: WorkspaceRecord[] = [];
      const nextRecords = workspace.records.map(r => {
        if (r.id === recordId) {
          const updated: WorkspaceRecord = { ...r, status: nextStatus, updatedAt: now };
          touched.push(updated);
          return updated;
        }
        // When calling a new patient into consultation, auto-complete any previous active consultation on the same date
        if (
          nextStatus === 'in_progress' &&
          r.kind === 'appointment' &&
          r.date === target.date &&
          r.status === 'in_progress'
        ) {
          const completedPrev: WorkspaceRecord = { ...r, status: 'completed', updatedAt: now };
          touched.push(completedPrev);
          return completedPrev;
        }
        return r;
      });
      persistWorkspace({ ...workspace, records: nextRecords, updatedAt: now });
      touched.forEach(r => enqueueOp('record', 'upsert', r));
    },
    [workspace, persistWorkspace, enqueueOp]
  );

  const advanceLabSampleStage = useCallback(
    (recordId: string, nextStage: LabSampleStage, resultSummary?: string) => {
      const target = workspace.records.find(r => r.id === recordId);
      if (!target) return;
      const now = new Date().toISOString();
      const nextStatus: WorkspaceRecord['status'] =
        nextStage === 'delivered' ? 'completed' : nextStage === 'registered' ? 'pending' : 'in_progress';
      const updated: WorkspaceRecord = {
        ...target,
        sampleStage: nextStage,
        status: nextStatus,
        resultSummary: resultSummary !== undefined ? resultSummary.trim() || undefined : target.resultSummary,
        updatedAt: now
      };
      persistWorkspace({
        ...workspace,
        records: workspace.records.map(r => (r.id === recordId ? updated : r)),
        updatedAt: now
      });
      enqueueOp('record', 'upsert', updated);
    },
    [workspace, persistWorkspace, enqueueOp]
  );

  const addLedgerEntry = useCallback(
    (entry: Omit<WorkspaceLedgerEntry, 'id' | 'createdAt'>): WorkspaceLedgerEntry => {
      const now = new Date().toISOString();
      const full: WorkspaceLedgerEntry = {
        ...entry,
        id: `wsl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        createdAt: now
      };
      persistWorkspace({ ...workspace, ledger: [full, ...workspace.ledger], updatedAt: now });
      enqueueOp('ledger', 'upsert', full);
      return full;
    },
    [workspace, persistWorkspace, enqueueOp]
  );

  const deleteLedgerEntry = useCallback(
    (id: string) => {
      const now = new Date().toISOString();
      persistWorkspace({ ...workspace, ledger: workspace.ledger.filter(l => l.id !== id), updatedAt: now });
      enqueueOp('ledger', 'delete', { id });
    },
    [workspace, persistWorkspace, enqueueOp]
  );

  const addDebt = useCallback(
    (
      debt: Omit<WorkspaceDebt, 'id' | 'paidAmount' | 'remainingAmount' | 'payments' | 'status' | 'createdAt' | 'updatedAt'> & {
        initialPaid?: number;
      }
    ): WorkspaceDebt => {
      const now = new Date().toISOString();
      const total = Math.max(0, Number(debt.totalAmount) || 0);
      const paid = Math.min(total, Math.max(0, Number(debt.initialPaid) || 0));
      const remaining = Math.max(0, Math.round((total - paid) * 100) / 100);
      const payments: DebtPaymentEntry[] =
        paid > 0 ? [{ id: `pay_${Date.now()}`, amount: paid, date: now.slice(0, 10), note: 'دفعة مقدمة' }] : [];
      const status: WorkspaceDebt['status'] = remaining === 0 ? 'paid' : paid > 0 ? 'partial' : 'open';

      const entry: WorkspaceDebt = {
        id: `wsd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        direction: debt.direction,
        partyName: debt.partyName,
        partyPhone: debt.partyPhone,
        title: debt.title,
        totalAmount: total,
        paidAmount: paid,
        remainingAmount: remaining,
        dueDate: debt.dueDate,
        payments,
        status,
        createdAt: now,
        updatedAt: now
      };

      const nextLedger = [...workspace.ledger];
      if (paid > 0) {
        nextLedger.unshift({
          id: `wsl_${Date.now()}_init`,
          type: debt.direction === 'receivable' ? 'income' : 'expense',
          category: debt.direction === 'receivable' ? 'تحصيل دفعة مقدمة' : 'سداد مورد',
          title: `${debt.title} — ${debt.partyName}`,
          amount: paid,
          paymentMethod: 'installment',
          date: now.slice(0, 10),
          relatedParty: debt.partyName,
          createdAt: now
        });
      }

      persistWorkspace({
        ...workspace,
        debts: [entry, ...workspace.debts],
        ledger: nextLedger,
        updatedAt: now
      });
      enqueueOp('debt', 'upsert', entry);
      return entry;
    },
    [workspace, persistWorkspace, enqueueOp]
  );

  const recordDebtPayment = useCallback(
    (debtId: string, amount: number, note?: string) => {
      const target = workspace.debts.find(d => d.id === debtId);
      if (!target || amount <= 0) return;
      const now = new Date().toISOString();
      const applied = Math.min(target.remainingAmount, amount);
      if (applied <= 0) return;

      const payEntry: DebtPaymentEntry = {
        id: `pay_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        amount: applied,
        date: now.slice(0, 10),
        note: note?.trim() || 'دفعة جزئية'
      };
      const newPaid = Math.round((target.paidAmount + applied) * 100) / 100;
      const newRemaining = Math.max(0, Math.round((target.totalAmount - newPaid) * 100) / 100);
      const updatedDebt: WorkspaceDebt = {
        ...target,
        paidAmount: newPaid,
        remainingAmount: newRemaining,
        payments: [payEntry, ...target.payments],
        status: newRemaining === 0 ? 'paid' : 'partial',
        updatedAt: now
      };

      const autoLedger: WorkspaceLedgerEntry = {
        id: `wsl_${Date.now()}_debt`,
        type: target.direction === 'receivable' ? 'income' : 'expense',
        category: target.direction === 'receivable' ? 'تحصيل دين / قسط' : 'سداد دين / مورد',
        title: `دفعة لـ ${target.partyName} (${target.title})`,
        amount: applied,
        paymentMethod: 'installment',
        date: now.slice(0, 10),
        relatedParty: target.partyName,
        notes: payEntry.note,
        createdAt: now
      };

      persistWorkspace({
        ...workspace,
        debts: workspace.debts.map(d => (d.id === debtId ? updatedDebt : d)),
        ledger: [autoLedger, ...workspace.ledger],
        updatedAt: now
      });
      enqueueOp('debt', 'upsert', updatedDebt);
      enqueueOp('ledger', 'upsert', autoLedger);
    },
    [workspace, persistWorkspace, enqueueOp]
  );

  const deleteDebt = useCallback(
    (id: string) => {
      const now = new Date().toISOString();
      persistWorkspace({ ...workspace, debts: workspace.debts.filter(d => d.id !== id), updatedAt: now });
      enqueueOp('debt', 'delete', { id });
    },
    [workspace, persistWorkspace, enqueueOp]
  );

  const addSupplier = useCallback(
    (sup: Omit<WorkspaceSupplier, 'id' | 'createdAt'>): WorkspaceSupplier => {
      const now = new Date().toISOString();
      const entry: WorkspaceSupplier = {
        ...sup,
        id: `wss_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        createdAt: now
      };
      persistWorkspace({ ...workspace, suppliers: [entry, ...workspace.suppliers], updatedAt: now });
      enqueueOp('supplier', 'upsert', entry);
      return entry;
    },
    [workspace, persistWorkspace, enqueueOp]
  );

  const deleteSupplier = useCallback(
    (id: string) => {
      const now = new Date().toISOString();
      persistWorkspace({ ...workspace, suppliers: workspace.suppliers.filter(s => s.id !== id), updatedAt: now });
      enqueueOp('supplier', 'delete', { id });
    },
    [workspace, persistWorkspace, enqueueOp]
  );

  const upsertStaffMember = useCallback(
    (member: Omit<WorkspaceStaffMember, 'id' | 'createdAt'> & { id?: string }): WorkspaceStaffMember => {
      const now = new Date().toISOString();
      const existing = member.id ? workspace.staff.find(s => s.id === member.id) : undefined;
      const entry: WorkspaceStaffMember = {
        ...member,
        id: member.id || `wsm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        createdAt: existing?.createdAt || now
      };
      const nextStaff = existing
        ? workspace.staff.map(s => (s.id === entry.id ? entry : s))
        : [entry, ...workspace.staff];
      persistWorkspace({ ...workspace, staff: nextStaff, updatedAt: now });
      enqueueOp('staff', 'upsert', entry);
      return entry;
    },
    [workspace, persistWorkspace, enqueueOp]
  );

  const deleteStaffMember = useCallback(
    (id: string) => {
      const now = new Date().toISOString();
      persistWorkspace({ ...workspace, staff: workspace.staff.filter(s => s.id !== id), updatedAt: now });
      enqueueOp('staff', 'delete', { id });
    },
    [workspace, persistWorkspace, enqueueOp]
  );

  const exportOwnWorkspaceJson = useCallback(() => {
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        notice: 'نسخة احتياطية خاصة بصاحب مساحة العمل فقط — يمنع مشاركتها بدون إذن',
        workspace
      },
      null,
      2
    );
  }, [workspace]);

  const resetLocalWorkspaceAndOnboarding = useCallback(() => {
    if (typeof window !== 'undefined') {
      try {
        const toRemove: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (
            key &&
            (key === ONBOARDING_KEY ||
              key === GUEST_ID_KEY ||
              key.startsWith('shaha_workspace_data_v1_') ||
              key.startsWith('shaha_workspace_queue_v1_'))
          ) {
            toRemove.push(key);
          }
        }
        toRemove.forEach(k => localStorage.removeItem(k));
      } catch {}
    }
    setOnboarding({ completed: false, role: 'citizen', interests: [] });
    setWorkspace(emptyWorkspace(ownerId, 'citizen', false));
    setPendingOps([]);
    setSyncStatus('local_only');
    setLastSyncedAt(null);
  }, [ownerId]);

  const restoreWorkspaceData = useCallback(
    (incoming: Partial<WorkspaceData>, mode: 'merge' | 'replace') => {
      const now = new Date().toISOString();
      const mergeById = <T extends { id: string }>(existing: T[], added?: T[]): T[] => {
        if (!Array.isArray(added) || added.length === 0) return existing;
        const map = new Map<string, T>();
        existing.forEach(e => map.set(e.id, e));
        added.forEach(a => {
          if (a && a.id) map.set(a.id, a);
        });
        return Array.from(map.values());
      };

      const next: WorkspaceData =
        mode === 'replace'
          ? {
              ...workspace,
              businessName: incoming.businessName || workspace.businessName,
              items: Array.isArray(incoming.items) ? incoming.items : [],
              clients: Array.isArray(incoming.clients) ? incoming.clients : [],
              records: Array.isArray(incoming.records) ? incoming.records : [],
              ledger: Array.isArray(incoming.ledger) ? incoming.ledger : [],
              debts: Array.isArray(incoming.debts) ? incoming.debts : [],
              suppliers: Array.isArray(incoming.suppliers) ? incoming.suppliers : [],
              staff: Array.isArray(incoming.staff) ? incoming.staff : [],
              updatedAt: now
            }
          : {
              ...workspace,
              businessName: workspace.businessName || incoming.businessName || '',
              items: mergeById(workspace.items, incoming.items),
              clients: mergeById(workspace.clients, incoming.clients),
              records: mergeById(workspace.records, incoming.records),
              ledger: mergeById(workspace.ledger, incoming.ledger),
              debts: mergeById(workspace.debts, incoming.debts),
              suppliers: mergeById(workspace.suppliers, incoming.suppliers),
              staff: mergeById(workspace.staff, incoming.staff),
              updatedAt: now
            };

      persistWorkspace(next);
      enqueueOp('meta', 'upsert', {
        businessName: next.businessName,
        restoredAt: now,
        restoreMode: mode
      });
    },
    [workspace, persistWorkspace, enqueueOp]
  );

  const activityConfig =
    WORKSPACE_ACTIVITY_REGISTRY[workspace.activityType] || WORKSPACE_ACTIVITY_REGISTRY.other;
  const isWorkspaceActivated = Boolean(workspace.activityLocked && workspace.activityType !== 'citizen');

  return (
    <WorkspaceContext.Provider
      value={{
        onboarding,
        showOnboardingModal,
        openOnboarding: () => setShowOnboardingModal(true),
        closeOnboarding: () => setShowOnboardingModal(false),
        completeOnboarding,
        updateInterests,
        workspace,
        isWorkspaceActivated,
        activityConfig,
        syncStatus,
        pendingOpsCount: pendingOps.length,
        lastSyncedAt,
        activateInitialWorkspaceActivity,
        updateWorkspaceMeta,
        upsertWorkspaceItem,
        adjustItemStock,
        updateItemProgress,
        deleteWorkspaceItem,
        upsertWorkspaceClient,
        deleteWorkspaceClient,
        regenerateClientPassPin,
        toggleClientPassActive,
        checkInWithPassCard,
        upsertWorkspaceRecord,
        deleteWorkspaceRecord,
        checkoutPosSale,
        recordBulkAttendance,
        recordBulkExamScores,
        generateMonthlyTuitionDues,
        advanceClinicQueue,
        advanceLabSampleStage,
        addLedgerEntry,
        deleteLedgerEntry,
        addDebt,
        recordDebtPayment,
        deleteDebt,
        addSupplier,
        deleteSupplier,
        upsertStaffMember,
        deleteStaffMember,
        syncNow,
        exportOwnWorkspaceJson,
        restoreWorkspaceData,
        resetLocalWorkspaceAndOnboarding
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
};

export function useWorkspace(): WorkspaceContextType {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used within WorkspaceProvider');
  return ctx;
}
