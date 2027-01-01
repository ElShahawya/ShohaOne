import React from 'react';
import {
  FileText,
  Briefcase,
  CheckCircle2,
  Award,
  Sparkles,
  Truck,
  ShieldCheck,
  Clock,
  Layers,
  ChevronLeft
} from 'lucide-react';
import { Listing, Category } from '../../types';

interface ProfileOverviewSectionProps {
  listing: Listing;
  category?: Category;
}

export const ProfileOverviewSection: React.FC<ProfileOverviewSectionProps> = ({
  listing,
  category
}) => {
  return (
    <div className="space-y-4" dir="rtl">
      {/* 1. About / Description Card */}
      <div className="p-5 sm:p-6 rounded-3xl bg-white/95 dark:bg-slate-900/95 border border-slate-200/80 dark:border-slate-800/90 shadow-xs space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
          <FileText className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
          <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
            نبذة تعريفية وتفاصيل النشاط
          </h3>
        </div>

        {listing.description ? (
          <p className="text-sm sm:text-[15px] text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line font-medium">
            {listing.description}
          </p>
        ) : (
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60 text-xs text-slate-500 space-y-1">
            <p className="font-bold text-slate-700 dark:text-slate-300">
              {listing.name} مسجّل ضمن دليل خدمات {category?.nameAr || 'قرية شها'}.
            </p>
            <p>
              يقدم خدماته لأهالي قرية شها والمناطق المجاورة بمركز المنصورة. يمكنك التواصل عبر القنوات المرفقة للاستفسار.
            </p>
          </div>
        )}

        {/* Highlight Tags */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 pt-1">
          {listing.experienceYears && (
            <div className="p-3.5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-900/40 flex items-center gap-3">
              <Award className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
              <div>
                <span className="text-[11px] font-bold text-amber-800 dark:text-amber-300 block">سنوات الخبرة</span>
                <span className="text-xs font-black text-slate-900 dark:text-white">
                  أكثر من {listing.experienceYears} سنوات
                </span>
              </div>
            </div>
          )}

          {listing.deliveryAvailable && (
            <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/35 border border-emerald-200/60 dark:border-emerald-900/40 flex items-center gap-3">
              <Truck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <div>
                <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300 block">خدمة التوصيل</span>
                <span className="text-xs font-black text-slate-900 dark:text-white">
                  توصيل داخل قرية شها
                </span>
              </div>
            </div>
          )}

          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 flex items-center gap-3">
            <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div>
              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400 block">حالة التوثيق</span>
              <span className="text-xs font-black text-slate-900 dark:text-white">
                {listing.isVerified ? 'موثّق ومعتمد من الإدارة' : 'نشاط مدرج بدليل شها ون'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Services / Offerings Card */}
      {listing.servicesProvided && listing.servicesProvided.length > 0 && (
        <div className="p-5 sm:p-6 rounded-3xl bg-white/95 dark:bg-slate-900/95 border border-slate-200/80 dark:border-slate-800/90 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Briefcase className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                الخدمات والتخصصات المتوفرة
              </h3>
            </div>
            <span className="text-xs font-bold text-slate-400">
              {listing.servicesProvided.length} خدمات
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {listing.servicesProvided.map((service, index) => (
              <div
                key={index}
                className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800"
              >
                <div className="w-7 h-7 rounded-xl bg-emerald-100 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <span className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200">
                  {service}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
