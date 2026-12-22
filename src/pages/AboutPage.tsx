import React, { useMemo } from 'react';
import { NativeTopBar } from '../components/common/NativeTopBar';
import { BrandMark } from '../components/common/BrandMark';
import { PlatformCreditsFooter } from '../components/common/PlatformCreditsFooter';
import { useDirectory } from '../context/DirectoryContext';
import { useSiteTexts } from '../hooks/useSiteTexts';
import { navigateTo } from '../utils/navigation';
import {
  ShieldCheck,
  Heart,
  PhoneCall,
  Search,
  PlusCircle,
  Sparkles,
  Target,
  Compass,
  MapPin,
  Mail,
  Briefcase,
  Flag,
  Lock,
  ArrowLeft,
  Droplet
} from 'lucide-react';

interface AboutPageProps {
  onOpenAddService: () => void;
  onOpenReport?: () => void;
  onOpenContactAdmin?: () => void;
}

export const AboutPage: React.FC<AboutPageProps> = ({
  onOpenAddService,
  onOpenReport,
  onOpenContactAdmin
}) => {
  const { categories, listings, villageNews, charities } = useDirectory();
  const siteTexts = useSiteTexts();

  const activeCategoriesCount = useMemo(
    () => categories.filter(c => c.isActive !== false).length,
    [categories]
  );
  const activeListingsCount = useMemo(
    () => listings.filter(l => l.status === 'active').length,
    [listings]
  );

  const handleShare = async () => {
    const shareData = {
      title: 'SHAHA ONE | شها ون',
      text: 'شها كلها.. في مكان واحد — المنصة المجتمعية الرقمية المتكاملة لأهالي قرية شها',
      url: window.location.origin
    };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch {}
    }
    try {
      await navigator.clipboard.writeText(window.location.origin);
    } catch {}
  };

  return (
    <div className="space-y-5 max-w-4xl mx-auto pb-8" dir="rtl">
      {/* 1. Native Full-Screen Top Bar */}
      <NativeTopBar
        title="حول شها ون"
        subtitle="قصة المنصة، رسالتها، وفريق العمل"
        backLabel="الرئيسية"
        backRoute={{ page: 'home' }}
        badgeText="SHAHA ONE"
        onShare={handleShare}
      />

      {/* 2. Luxury Brand Identity Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#062823] via-[#0d3b34] to-slate-950 text-white p-5 sm:p-8 border border-emerald-500/25 shadow-xl space-y-4">
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 85% 20%, rgba(245, 158, 11, 0.22) 0%, transparent 45%), radial-gradient(circle at 12% 90%, rgba(16, 185, 129, 0.25) 0%, transparent 45%)'
          }}
        />
        <div className="relative z-10 flex items-center gap-3.5">
          <BrandMark size="lg" withRing />
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/35 text-amber-200 text-[10px] font-black mb-1">
              <Sparkles className="w-3 h-3" />
              <span>المنصة المجتمعية الرقمية لقرية شها</span>
            </span>
            <h1 className="font-display text-xl sm:text-3xl font-black tracking-tight">
              {siteTexts.siteTitle}
            </h1>
            <p className="text-xs sm:text-sm text-emerald-200 font-bold mt-0.5">
              «شها كلها.. في مكان واحد»
            </p>
          </div>
        </div>

        <p className="relative z-10 text-xs sm:text-sm text-white/85 leading-relaxed max-w-2xl">
          {siteTexts.footerDescription}
        </p>

        {/* Live Platform Snapshot Strip */}
        <div className="relative z-10 grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
          <div className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 p-3 text-center">
            <div className="text-lg font-black text-amber-300 tabular-nums">{activeCategoriesCount}</div>
            <div className="text-[11px] text-white/80 font-bold">قسماً خدمياً</div>
          </div>
          <div className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 p-3 text-center">
            <div className="text-lg font-black text-emerald-300 tabular-nums">{activeListingsCount}</div>
            <div className="text-[11px] text-white/80 font-bold">خدمة وجهات مسجلة</div>
          </div>
          <div className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 p-3 text-center">
            <div className="text-lg font-black text-sky-300 tabular-nums">{villageNews.length + charities.length}</div>
            <div className="text-[11px] text-white/80 font-bold">أخبار ومبادرات</div>
          </div>
          <div className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 p-3 text-center">
            <div className="text-lg font-black text-white">100%</div>
            <div className="text-[11px] text-white/80 font-bold">مجاني بلا عمولات</div>
          </div>
        </div>
      </section>

      {/* 3. Project Story, Idea & Mission */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        <div className="card-luxe p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/70 flex items-center justify-center">
              <Compass className="w-5 h-5" />
            </div>
            <h2 className="font-display text-base font-black text-slate-900 dark:text-white">
              قصة المشروع وفكرته
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            بدأت فكرة <strong>شها ون</strong> من حاجة يومية حقيقية يعيشها كل بيت في قرية شها: صعوبة الوصول السريع لرقم طبيب أو صيدلية أو حرفي أو محل أو رقم طوارئ وسط منشورات متفرقة على مجموعات التواصل الاجتماعي. ومن هنا تحوّلت الفكرة إلى منصة رقمية واحدة مترابطة تجمع حياة القرية اليومية في تطبيق واحد سريع وموثوق.
          </p>
        </div>

        <div className="card-luxe p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
            <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/70 flex items-center justify-center">
              <Target className="w-5 h-5" />
            </div>
            <h2 className="font-display text-base font-black text-slate-900 dark:text-white">
              رسالتنا وأهداف المنصة
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            تقديم تجربة رقمية تليق بأهالي قرية شها، تربط المواطن بمقدمي الخدمات والأنشطة التجارية والطبية والتعليمية والخيرية مباشرة، مع أدوات إدارة مهنية حديثة لأصحاب الأنشطة، وبخصوصية كاملة ودون أي عمولات أو بوابات دفع داخل المنصة.
          </p>
        </div>
      </section>

      {/* 4. Core Pillars (4 Compact Cards) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="card-luxe p-4 flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-blue-50 dark:bg-blue-950 text-blue-600 flex items-center justify-center shrink-0">
            <Search className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display text-sm font-black text-slate-900 dark:text-white">
              وصول ذكي وسريع لكل الخدمات
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mt-0.5">
              بحث عربي ذكي بالمترادفات يغطي 15 قسماً أساسياً، السوق، العقارات، الوظائف، والأخبار.
            </p>
          </div>
        </div>

        <div className="card-luxe p-4 flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950 text-emerald-600 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display text-sm font-black text-slate-900 dark:text-white">
              توثيق وإشراف إداري محلي
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mt-0.5">
              مراجعة دورية للبيانات والتفريق الواضح بين ملكية الصفحة وبين توثيقها الرسمي من الإدارة.
            </p>
          </div>
        </div>

        <div className="card-luxe p-4 flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-rose-50 dark:bg-rose-950 text-rose-600 flex items-center justify-center shrink-0">
            <Heart className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display text-sm font-black text-slate-900 dark:text-white">
              تكافل مجتمعي وبنك دم محمي
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mt-0.5">
              حماية أرقام المتبرعين افتراضياً وتنظيم المبادرات الخيرية وجدول طوارئ مستشفيات المنصورة.
            </p>
          </div>
        </div>

        <div className="card-luxe p-4 flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-amber-50 dark:bg-amber-950 text-amber-600 flex items-center justify-center shrink-0">
            <Briefcase className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display text-sm font-black text-slate-900 dark:text-white">
              مساحات عمل مهنية معزولة
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mt-0.5">
              أنظمة إدارة مستقلة لأكثر من 12 مهنة ونشاطاً تعمل حتى دون إنترنت مع نسخ احتياطي موثق.
            </p>
          </div>
        </div>
      </section>

      {/* 5. Behind SHAHA ONE — Developer & Project Idea Founder Cards (Exact Same Cards) */}
      <PlatformCreditsFooter />

      {/* 6. About Shaha Village & Platform Secondary Info (Moved from Footer) */}
      <section className="card-luxe p-5 sm:p-6 space-y-4">
        <div className="space-y-1.5">
          <h2 className="font-display text-base sm:text-lg font-black text-slate-900 dark:text-white">
            {siteTexts.aboutVillageTitle}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {siteTexts.aboutVillageText}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div className="flex items-start gap-2 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60">
            <MapPin className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span className="text-slate-700 dark:text-slate-200 font-semibold">{siteTexts.footerAboutLocation}</span>
          </div>
          <div className="flex items-start gap-2 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60">
            <PhoneCall className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
            <span className="text-slate-700 dark:text-slate-200 font-semibold">{siteTexts.footerAboutEmergency}</span>
          </div>
          <div className="flex items-start gap-2 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60">
            <Mail className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
            <span className="text-slate-700 dark:text-slate-200 font-semibold break-all">{siteTexts.footerAboutEmail}</span>
          </div>
        </div>

        <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-800/40 text-xs text-emerald-900 dark:text-emerald-200">
          <Lock className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
          <span>
            <strong>التزام الخصوصية والشفافية:</strong> شها ون وسيلة ربط مجتمعية مجانية بين المواطن ومقدم الخدمة فقط؛ لا توجد عمولات على الطلبات ولا دفع إلكتروني داخل المنصة، وتظل بيانات المحفظة ومساحات العمل والمحادثات خاصة بأصحابها.
          </span>
        </div>
      </section>

      {/* 7. Quick Contact, Emergency & Contribution Actions */}
      <section className="rounded-3xl bg-gradient-to-l from-emerald-800 via-teal-800 to-slate-900 text-white p-5 sm:p-6 shadow-lg space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base sm:text-xl font-black">
              شارك في بناء وتحديث دليل قريتك
            </h2>
            <p className="text-xs text-emerald-100/90 mt-1">
              سجّل نشاطك مجاناً، أو تواصل مع الإدارة، أو انتقل مباشرة لخدمات الطوارئ وبنك الدم.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAddService}
            className="px-5 py-3 rounded-2xl bg-white text-emerald-900 font-black text-xs hover:bg-emerald-50 active:scale-95 transition-all shadow-md shrink-0 inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            <span>أضف رقمك أو خدمتك مجاناً</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-white/15">
          {onOpenContactAdmin && (
            <button
              type="button"
              onClick={onOpenContactAdmin}
              className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>مراسلة الإدارة سراً</span>
            </button>
          )}
          {onOpenReport && (
            <button
              type="button"
              onClick={onOpenReport}
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Flag className="w-3.5 h-3.5" />
              <span>الإبلاغ عن رقم خاطئ</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => navigateTo({ page: 'emergency' })}
            className="px-3.5 py-2 rounded-xl bg-red-600/90 hover:bg-red-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <PhoneCall className="w-3.5 h-3.5" />
            <span>دليل الطوارئ</span>
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => navigateTo({ page: 'blood' })}
            className="px-3.5 py-2 rounded-xl bg-rose-600/90 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Droplet className="w-3.5 h-3.5" />
            <span>بنك الدم</span>
          </button>
        </div>
      </section>
    </div>
  );
};
