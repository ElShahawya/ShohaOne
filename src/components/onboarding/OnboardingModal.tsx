import React, { useState, useMemo } from 'react';
import {
  Sparkles,
  ArrowLeft,
  ArrowRight,
  Check,
  User,
  Store,
  Pill,
  Stethoscope,
  FlaskConical,
  GraduationCap,
  BookOpen,
  Scale,
  Wrench,
  Truck,
  HardHat,
  Scissors,
  Briefcase,
  ShieldCheck,
  HeartPulse,
  Newspaper,
  ShoppingBag,
  LogIn,
  Search,
  Lock,
  X
} from 'lucide-react';
import { useDirectory } from '../../context/DirectoryContext';
import {
  useWorkspace,
  UserRoleType,
  WORKSPACE_ACTIVITY_REGISTRY
} from '../../context/WorkspaceContext';
import { SHOP_SPECIALTY_LIST, type ShopSubType } from '../../utils/workspaceSpecialties';
import { matchesQuery } from '../../utils/search';
import { BrandMark } from '../common/BrandMark';

interface OnboardingModalProps {
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const ROLE_ICONS: Record<UserRoleType, React.FC<{ className?: string }>> = {
  citizen: User,
  shop: Store,
  pharmacy: Pill,
  doctor: Stethoscope,
  lab: FlaskConical,
  teacher: GraduationCap,
  edu_center: BookOpen,
  stationery: BookOpen,
  lawyer: Scale,
  workshop: Wrench,
  transport: Truck,
  contractor: HardHat,
  beauty: Scissors,
  other: Briefcase
};

const INTEREST_OPTIONS: { id: string; label: string }[] = [
  { id: 'doctors', label: 'الأطباء والعيادات' },
  { id: 'pharmacies', label: 'الصيدليات والأدوية' },
  { id: 'laboratories', label: 'المعامل والأشعة' },
  { id: 'groceries', label: 'البقالة والمحلات' },
  { id: 'restaurants', label: 'المطاعم والكافيهات' },
  { id: 'teachers', label: 'المدرسين والدروس' },
  { id: 'schools', label: 'المدارس والحضانات' },
  { id: 'stationery', label: 'المكتبات والطباعة' },
  { id: 'lawyers', label: 'المحامين والقانون' },
  { id: 'craftsmen', label: 'الورش والحرفيين' },
  { id: 'transport', label: 'السائقين والمواصلات' },
  { id: 'delivery', label: 'توصيل الطلبات' },
  { id: 'blood_bank', label: 'بنك الدم والتبرع' },
  { id: 'charity', label: 'المبادرات الخيرية' },
  { id: 'news', label: 'أخبار شها اليومية' },
  { id: 'marketplace', label: 'السوق والبيع والاستبدال' },
  { id: 'realestate', label: 'العقارات (بيع وإيجار)' },
  { id: 'jobs', label: 'الوظائف وفرص العمل' }
];

export const OnboardingModal: React.FC<OnboardingModalProps> = ({ onShowToast }) => {
  const { currentUser, signInWithGoogle } = useDirectory();
  const { onboarding, workspace, showOnboardingModal, completeOnboarding, closeOnboarding } = useWorkspace();

  const [step, setStep] = useState<number>(0);
  const [role, setRole] = useState<UserRoleType>(workspace.activityLocked ? workspace.activityType : onboarding.role || 'citizen');
  const [shopSubType, setShopSubType] = useState<ShopSubType>(workspace.shopSubType || onboarding.shopSubType || 'grocery');
  const [roleSearch, setRoleSearch] = useState('');
  const [customActivityName, setCustomActivityName] = useState(onboarding.customActivityName || '');
  const [interests, setInterests] = useState<string[]>(onboarding.interests || []);
  const [authLoading, setAuthLoading] = useState(false);

  const filteredRoles = useMemo(() => {
    const all = Object.keys(WORKSPACE_ACTIVITY_REGISTRY) as UserRoleType[];
    if (!roleSearch.trim()) return all;
    return all.filter(k => {
      const cfg = WORKSPACE_ACTIVITY_REGISTRY[k];
      return matchesQuery(cfg.labelAr, roleSearch) || matchesQuery(cfg.descriptionAr, roleSearch);
    });
  }, [roleSearch]);

  if (!showOnboardingModal) return null;

  const toggleInterest = (id: string) => {
    setInterests(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  };

  const finishAsGuestOrSignedIn = () => {
    const resolvedRole = workspace.activityLocked ? workspace.activityType : role;
    completeOnboarding({
      role: resolvedRole,
      shopSubType: resolvedRole === 'shop' ? shopSubType : undefined,
      customActivityName: resolvedRole === 'other' ? customActivityName.trim() || undefined : undefined,
      interests
    });
    onShowToast?.('تم تجهيز شها ون حسب اختياراتك بنجاح!', 'success');
  };

  const handleGoogleLoginAndFinish = async () => {
    setAuthLoading(true);
    try {
      const resolvedRole = workspace.activityLocked ? workspace.activityType : role;
      completeOnboarding({
        role: resolvedRole,
        shopSubType: resolvedRole === 'shop' ? shopSubType : undefined,
        customActivityName: resolvedRole === 'other' ? customActivityName.trim() || undefined : undefined,
        interests
      });
      await signInWithGoogle();
      onShowToast?.('أهلاً بك في شها ون! تم ربط اختياراتك بحسابك.', 'success');
    } catch {
      onShowToast?.('تم حفظ اختياراتك محلياً ويمكنك تسجيل الدخول في أي وقت لاحقاً.', 'info');
    } finally {
      setAuthLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 backdrop-blur-md animate-fade-in"
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label="جولة البداية الذكية في شها ون"
    >
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-[2rem] border border-emerald-500/25 shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]">
        {/* Top Progress Header */}
        <div className="px-5 pt-4 pb-3 flex items-center justify-between border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-1.5">
            {[0, 1, 2, 3].map(idx => (
              <span
                key={idx}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  idx === step
                    ? 'w-7 bg-emerald-600'
                    : idx < step
                      ? 'w-3 bg-emerald-400/70'
                      : 'w-2.5 bg-slate-200 dark:bg-slate-700'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              if (onboarding.completed) closeOnboarding();
              else finishAsGuestOrSignedIn();
            }}
            className="text-xs font-bold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white inline-flex items-center gap-1 cursor-pointer"
          >
            <span>تخطي</span>
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step Content */}
        <div className="p-5 sm:p-7 overflow-y-auto flex-1 space-y-5">
          {/* STEP 0: Welcome */}
          {step === 0 && (
            <div className="text-center space-y-4">
              <div className="flex justify-center">
                <BrandMark size="lg" withRing />
              </div>
              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-xs font-black">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  <span>شها كلها.. في مكان واحد</span>
                </span>
                <h2 className="font-display text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
                  أهلاً بك في SHAHA ONE
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-md mx-auto">
                  المنصة المجتمعية الرقمية المتكاملة لأهالي قرية شها، ومعها أنظمة إدارية ومهنية مستقلة لكل نشاط ومهنة.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-right pt-2">
                {[
                  { icon: HeartPulse, title: 'أطباء وصيدليات ومعامل وطوارئ', desc: 'حجوزات وجدول مستشفيات المنصورة وبنك الدم' },
                  { icon: ShoppingBag, title: 'محلات وسوق وعقارات ووظائف', desc: 'طلبات بدون عمولات، بيع واستبدال، وفرص عمل' },
                  { icon: Newspaper, title: 'أخبار ومجتمع شها', desc: 'مواقيت الصلاة، اسأل القرية، وتنويهات فورية' },
                  { icon: ShieldCheck, title: '12+ نظام إدارة مهني معزول', desc: 'حسابات، ديون، مخزون، عملاء، موظفين وتقارير بدون إنترنت' }
                ].map(feat => (
                  <div
                    key={feat.title}
                    className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 space-y-1"
                  >
                    <feat.icon className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                    <div className="text-xs font-black text-slate-900 dark:text-white">{feat.title}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">{feat.desc}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* STEP 1: Specialized Activity Selection (Initial Setup ONLY — locked once chosen) */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="space-y-1">
                <h2 className="font-display text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                  {workspace.activityLocked ? 'نظام نشاطك المهني المعتمد' : 'اختر طبيعة استخدامك أو مهنتك'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {workspace.activityLocked
                    ? 'تم تفعيل مساحة عملك المتخصصة بناءً على اختيارك الأولي ولا يمكن تبديلها من الإعدادات العادية.'
                    : 'يُحدد نوع النشاط هنا أثناء الإعداد الأولي فقط، ليُبنى لك نظام إداري متخصص يناسب مهنتك بالكامل.'}
                </p>
              </div>

              {workspace.activityLocked ? (
                <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800 flex items-center gap-3">
                  <span className="w-11 h-11 rounded-2xl bg-emerald-700 text-white flex items-center justify-center shrink-0">
                    <Lock className="w-5 h-5" />
                  </span>
                  <div>
                    <div className="text-sm font-black text-slate-900 dark:text-white">
                      {WORKSPACE_ACTIVITY_REGISTRY[workspace.activityType]?.labelAr}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                      {WORKSPACE_ACTIVITY_REGISTRY[workspace.activityType]?.descriptionAr}
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={roleSearch}
                      onChange={e => setRoleSearch(e.target.value)}
                      placeholder="ابحث عن مهنتك (محل، صيدلية، معمل، طبيب، مدرس، محامي، ورشة، مقاول...)"
                      className="w-full pr-10 pl-3 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[42vh] overflow-y-auto pl-1">
                    {filteredRoles.map(key => {
                      const cfg = WORKSPACE_ACTIVITY_REGISTRY[key];
                      const Icon = ROLE_ICONS[key];
                      const selected = role === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setRole(key)}
                          className={`p-3 rounded-2xl border text-right flex items-start gap-2.5 transition-all cursor-pointer ${
                            selected
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-600 ring-2 ring-emerald-500/20'
                              : 'bg-slate-50/70 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                          }`}
                        >
                          <span
                            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                              selected
                                ? 'bg-emerald-700 text-white'
                                : 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 border border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-black text-slate-900 dark:text-white flex items-center justify-between gap-1">
                              <span className="truncate">{cfg.labelAr}</span>
                              {selected && <Check className="w-4 h-4 text-emerald-600 shrink-0" />}
                            </div>
                            <p className="text-[10.5px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5 line-clamp-2">
                              {cfg.descriptionAr}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {role === 'shop' && (
                    <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/35 border border-emerald-200/80 dark:border-emerald-800/60 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-emerald-900 dark:text-emerald-200">
                          اختر نوع المحل لتخصيص نظامك تلقائياً:
                        </span>
                        <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                          مقاسات / صلاحية / ضمان / مطعم
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {SHOP_SPECIALTY_LIST.map(sp => {
                          const active = shopSubType === sp.id;
                          return (
                            <button
                              key={sp.id}
                              type="button"
                              onClick={() => setShopSubType(sp.id)}
                              className={`p-2.5 rounded-xl border text-right transition-all cursor-pointer ${
                                active
                                  ? 'bg-emerald-700 text-white border-emerald-700 shadow-sm'
                                  : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                              }`}
                            >
                              <div className="text-[11px] font-black flex items-center justify-between gap-1">
                                <span className="truncate">{sp.shortLabelAr}</span>
                                {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                              </div>
                              <p
                                className={`text-[10px] mt-0.5 line-clamp-1 ${
                                  active ? 'text-emerald-100' : 'text-slate-500 dark:text-slate-400'
                                }`}
                              >
                                {sp.variantLabelAr}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {role === 'other' && (
                    <input
                      type="text"
                      value={customActivityName}
                      onChange={e => setCustomActivityName(e.target.value)}
                      placeholder="اكتب اسم مهنتك أو نشاطك (مثلاً: استوديو تصوير، مكتب شحن، مغسلة...)"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold focus:outline-none focus:border-emerald-500"
                    />
                  )}
                </>
              )}
            </div>
          )}

          {/* STEP 2: Interests */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="space-y-1">
                <h2 className="font-display text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                  ما الأقسام التي تهمك أكثر؟
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  سنبرز هذه الأقسام في صفحتك الرئيسية دون إخفاء أي قسم آخر، ويمكنك تعديلها في أي وقت.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {INTEREST_OPTIONS.map(opt => {
                  const active = interests.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => toggleInterest(opt.id)}
                      className={`px-3.5 py-2 rounded-2xl text-xs font-bold border transition-all inline-flex items-center gap-1.5 cursor-pointer active:scale-95 ${
                        active
                          ? 'bg-emerald-700 text-white border-emerald-700 shadow-sm'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                      }`}
                    >
                      {active && <Check className="w-3.5 h-3.5" />}
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 3: Sign In or Guest */}
          {step === 3 && (
            <div className="space-y-4 text-center">
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 flex items-center justify-center mx-auto border border-emerald-200 dark:border-emerald-800">
                <ShieldCheck className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h2 className="font-display text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                  {currentUser ? 'أنت جاهز للانطلاق!' : 'كيف تفضل الدخول الآن؟'}
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  {currentUser
                    ? `مرحباً ${currentUser.displayName || ''} — تم تجهيز تجربتك بنجاح.`
                    : 'يمكنك التصفح فوراً كزائر دون تسجيل، وعند تسجيل الدخول لاحقاً ستُحفظ اختياراتك ومساحة عملك وتُنقل تلقائياً لحسابك.'}
                </p>
              </div>

              <div className="space-y-2.5 pt-2 max-w-sm mx-auto">
                {!currentUser && (
                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={handleGoogleLoginAndFinish}
                    className="w-full py-3 px-4 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-black inline-flex items-center justify-center gap-2 shadow-lg shadow-emerald-900/20 cursor-pointer active:scale-95 transition-all"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>{authLoading ? 'جارٍ تسجيل الدخول...' : 'تسجيل الدخول / إنشاء حساب بجوجل'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={finishAsGuestOrSignedIn}
                  className={`w-full py-3 px-4 rounded-2xl text-xs sm:text-sm font-black cursor-pointer active:scale-95 transition-all ${
                    currentUser
                      ? 'bg-emerald-700 hover:bg-emerald-800 text-white shadow-lg'
                      : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {currentUser ? 'ابدأ استخدام شها ون الآن' : 'الدخول كزائر والمتابعة الآن'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Navigation Footer */}
        <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-900/80">
          {step > 0 ? (
            <button
              type="button"
              onClick={() => setStep(s => Math.max(0, s - 1))}
              className="px-4 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
              <span>السابق</span>
            </button>
          ) : (
            <span className="text-[11px] font-bold text-slate-400">خطوة {step + 1} من 4</span>
          )}

          {step < 3 && (
            <button
              type="button"
              onClick={() => setStep(s => Math.min(3, s + 1))}
              className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black inline-flex items-center gap-1.5 shadow-sm cursor-pointer active:scale-95 transition-all"
            >
              <span>{step === 0 ? 'ابدأ التخصيص' : 'التالي'}</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
