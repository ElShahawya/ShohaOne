// DevMeDoAnDrOiD
import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Lock,
  ShieldCheck,
  AlertCircle,
  KeyRound,
  Eye,
  EyeOff,
  Sun,
  Moon,
  ArrowRight,
  CheckCircle2,
  Loader2,
  UserPlus,
  LogIn,
  Mail,
  User,
  Clock,
  WifiOff,
  Download
} from 'lucide-react';
import { useDirectory } from '../../context/DirectoryContext';
import { useAppInstallState } from '../../hooks/useAppInstallState';
import { BrandMark } from '../common/BrandMark';
import {
  checkAuthLockout,
  evaluatePasswordStrength,
  formatLockoutCountdown,
  isValidEmailAddress
} from '../../utils/authSecurity';

interface AdminLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess: (mustChangePassword?: boolean) => void;
  variant?: 'modal' | 'page';
  initialTab?: AuthTab;
}

export type AuthTab = 'signin' | 'signup' | 'reset';

const GoogleMark: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
    />
  </svg>
);

export const AdminLoginModal: React.FC<AdminLoginModalProps> = ({
  isOpen,
  onClose,
  onLoginSuccess,
  variant = 'modal',
  initialTab = 'signin'
}) => {
  const {
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    sendPasswordReset,
    isOnline,
    isInstallable,
    installApp,
    theme,
    toggleTheme
  } = useDirectory();

  const { isStandalone, isInstalled } = useAppInstallState();

  const [activeTab, setActiveTab] = useState<AuthTab>(initialTab);
  const [userEmail, setUserEmail] = useState('');
  const [userPassword, setUserPassword] = useState('');
  const [userName, setUserName] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [lockSeconds, setLockSeconds] = useState(0);
  const [resetCooldown, setResetCooldown] = useState(0);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setErrorMessage('');
      setSuccessMessage('');
    }
  }, [isOpen, initialTab]);

  // Live Brute-Force lockout countdown ticker
  useEffect(() => {
    if (lockSeconds <= 0) return;
    const t = window.setInterval(() => {
      setLockSeconds((s) => (s <= 1 ? 0 : s - 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [lockSeconds]);

  // Live Password Reset cooldown ticker
  useEffect(() => {
    if (resetCooldown <= 0) return;
    const t = window.setInterval(() => {
      setResetCooldown((s) => (s <= 1 ? 0 : s - 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [resetCooldown]);

  // Escape key close for modal variant
  useEffect(() => {
    if (!isOpen || variant !== 'modal') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isLoading && !isGoogleLoading) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, variant, isLoading, isGoogleLoading, onClose]);

  const strength = useMemo(() => evaluatePasswordStrength(userPassword), [userPassword]);

  if (!isOpen) return null;

  const switchTab = (next: AuthTab) => {
    setActiveTab(next);
    setErrorMessage('');
    setSuccessMessage('');
  };

  const handleGoogleAuth = async () => {
    setErrorMessage('');
    setSuccessMessage('');
    if (!isOnline) {
      setErrorMessage('يرجى الاتصال بالإنترنت لإتمام تسجيل الدخول بحساب جوجل.');
      return;
    }
    setIsGoogleLoading(true);
    try {
      const result = await signInWithGoogle();
      if (result.redirected) return;
      if (result.user) {
        onLoginSuccess(false);
        onClose();
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر تسجيل الدخول بحساب جوجل.');
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    const cleanEmail = userEmail.trim();
    if (!isValidEmailAddress(cleanEmail)) {
      setErrorMessage('يرجى إدخال بريد إلكتروني صحيح.');
      return;
    }
    if (!userPassword) {
      setErrorMessage('يرجى إدخال كلمة المرور.');
      return;
    }

    const preLock = checkAuthLockout(cleanEmail);
    if (!preLock.allowed) {
      setLockSeconds(preLock.remainingSeconds);
      setErrorMessage(`تم تفعيل الحماية مؤقتاً. انتظر ${formatLockoutCountdown(preLock.remainingSeconds)}.`);
      return;
    }

    setIsLoading(true);
    const result = await signInWithEmail(cleanEmail, userPassword);
    setIsLoading(false);

    if (result.success) {
      setUserPassword('');
      setLockSeconds(0);
      onLoginSuccess(false);
      onClose();
    } else {
      if (result.lockedSeconds) setLockSeconds(result.lockedSeconds);
      setErrorMessage(result.error || 'تعذر تسجيل الدخول. تحقق من بياناتك.');
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    const cleanName = userName.trim();
    const cleanEmail = userEmail.trim();

    if (cleanName.length < 2) {
      setErrorMessage('يرجى إدخال اسمك الكامل (حرفين على الأقل).');
      return;
    }
    if (!isValidEmailAddress(cleanEmail)) {
      setErrorMessage('يرجى إدخال بريد إلكتروني صحيح.');
      return;
    }
    if (userPassword.length < 8) {
      setErrorMessage('يجب أن تتكون كلمة المرور من 8 أحرف على الأقل لحماية حسابك.');
      return;
    }
    if (userPassword !== confirmPassword) {
      setErrorMessage('كلمتا المرور غير متطابقتين.');
      return;
    }

    setIsLoading(true);
    const result = await signUpWithEmail(cleanEmail, userPassword, cleanName);
    setIsLoading(false);

    if (result.success) {
      setUserPassword('');
      setConfirmPassword('');
      onLoginSuccess(false);
      onClose();
    } else {
      setErrorMessage(result.error || 'تعذر إنشاء الحساب. حاول مجدداً.');
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    const cleanEmail = userEmail.trim();
    if (!isValidEmailAddress(cleanEmail)) {
      setErrorMessage('يرجى إدخال البريد الإلكتروني المسجل بحسابك.');
      return;
    }

    setIsLoading(true);
    const result = await sendPasswordReset(cleanEmail);
    setIsLoading(false);

    if (result.success) {
      setResetCooldown(result.cooldownSeconds || 60);
      setSuccessMessage(
        'تم إرسال رابط استعادة كلمة المرور إلى بريدك الإلكتروني بنجاح. تحقق من البريد الوارد أو الرسائل غير المرغوب فيها.'
      );
    } else {
      if (result.cooldownSeconds) setResetCooldown(result.cooldownSeconds);
      setErrorMessage(result.error || 'تعذر إرسال رابط الاستعادة.');
    }
  };

  const cardBody = (
    <div
      dir="rtl"
      className={`relative w-full overflow-hidden rounded-[2rem] border border-white/25 dark:border-white/12 bg-white/94 dark:bg-[#071614]/95 backdrop-blur-2xl shadow-[0_28px_80px_-16px_rgba(4,24,20,0.55)] ${
        variant === 'page' ? 'max-w-md mx-auto' : 'max-w-[440px] max-h-[92dvh] overflow-y-auto'
      }`}
    >
      {/* Top Deep Emerald Brand Header */}
      <div
        className="relative px-6 pt-6 pb-5 text-white overflow-hidden"
        style={{
          background: 'linear-gradient(145deg, #062823 0%, #0d4b40 55%, #062823 100%)'
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 86% 14%, rgba(251, 191, 36, 0.22) 0%, transparent 46%), radial-gradient(circle at 12% 92%, rgba(16, 185, 129, 0.25) 0%, transparent 48%)'
          }}
        />

        {/* Top Bar Actions */}
        <div className="relative z-10 flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2.5">
            <BrandMark size="sm" />
            <div>
              <div className="font-display text-sm font-black leading-tight">شها ون</div>
              <div className="text-[10.5px] text-emerald-100/80 font-semibold">شها كلها.. في مكان واحد</div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => toggleTheme()}
              aria-label="تبديل المظهر"
              className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4" />}
            </button>
            {variant === 'modal' && (
              <button
                type="button"
                onClick={onClose}
                disabled={isLoading || isGoogleLoading}
                aria-label="إغلاق"
                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white transition-colors cursor-pointer disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Dynamic Heading */}
        <div className="relative z-10 space-y-1">
          <h2 className="font-display text-xl font-black tracking-tight">
            {activeTab === 'signin'
              ? 'تسجيل الدخول إلى حسابك'
              : activeTab === 'signup'
              ? 'إنشاء حساب جديد في شها ون'
              : 'استعادة كلمة المرور'}
          </h2>
          <p className="text-xs text-emerald-100/85 leading-relaxed">
            {activeTab === 'signin'
              ? 'احفظ مفضلتك وتابع طلباتك وحجوزاتك وإشعاراتك بأمان.'
              : activeTab === 'signup'
              ? 'انضم إلى أهالي شها في ثوانٍ مع حماية كاملة لبياناتك.'
              : 'أدخل بريدك الإلكتروني وسنرسل لك رابطاً آمناً لتعيين كلمة مرور جديدة.'}
          </p>
        </div>

        {/* 2-Tab Mode Switcher (Sign In / Sign Up) */}
        {activeTab !== 'reset' ? (
          <div className="relative z-10 grid grid-cols-2 gap-1.5 mt-4 p-1 rounded-2xl bg-black/25 border border-white/10">
            <button
              type="button"
              onClick={() => switchTab('signin')}
              className={`py-2 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'signin'
                  ? 'bg-white text-emerald-950 shadow-sm'
                  : 'text-emerald-100/80 hover:text-white'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>تسجيل الدخول</span>
            </button>
            <button
              type="button"
              onClick={() => switchTab('signup')}
              className={`py-2 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'signup'
                  ? 'bg-white text-emerald-950 shadow-sm'
                  : 'text-emerald-100/80 hover:text-white'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>حساب جديد</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => switchTab('signin')}
            className="relative z-10 mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/12 hover:bg-white/20 text-xs font-black text-white transition-colors cursor-pointer"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>الرجوع لتسجيل الدخول</span>
          </button>
        )}
      </div>

      {/* Main Auth Body */}
      <div className="p-5 sm:p-6 space-y-4">
        {!isOnline && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 px-3.5 py-2.5 text-xs font-bold text-amber-900 dark:text-amber-200"
          >
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>لا يوجد اتصال بالإنترنت حالياً — يرجى الاتصال لإتمام الدخول.</span>
          </div>
        )}

        {/* Brute-Force Lockout Banner */}
        {lockSeconds > 0 && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl bg-rose-50 dark:bg-rose-950/45 border border-rose-200 dark:border-rose-800/60 px-3.5 py-3 text-xs text-rose-800 dark:text-rose-200"
          >
            <Clock className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
            <div className="space-y-0.5">
              <div className="font-black">حماية الدخول المفعّلة (قفل مؤقت)</div>
              <div className="text-[11px] opacity-90">
                يمكنك المحاولة مجدداً بعد <strong className="tabular-nums">{formatLockoutCountdown(lockSeconds)}</strong> أو استخدام استعادة كلمة المرور.
              </div>
            </div>
          </div>
        )}

        {/* Error Alert */}
        {errorMessage && lockSeconds === 0 && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 px-3.5 py-2.5 text-xs font-bold text-rose-800 dark:text-rose-200"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Success Alert */}
        {successMessage && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 px-3.5 py-3 text-xs font-bold text-emerald-900 dark:text-emerald-200"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
            <span>{successMessage}</span>
          </div>
        )}

        {/* Primary Google One-Tap Button (Sign In & Sign Up) */}
        {activeTab !== 'reset' && (
          <>
            <button
              type="button"
              onClick={() => void handleGoogleAuth()}
              disabled={isGoogleLoading || isLoading || !isOnline}
              className="w-full min-h-[48px] px-4 py-3 rounded-2xl bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs sm:text-sm font-black shadow-xs flex items-center justify-center gap-2.5 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60"
            >
              {isGoogleLoading ? (
                <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
              ) : (
                <GoogleMark className="w-4.5 h-4.5" />
              )}
              <span>المتابعة السريعة بحساب جوجل</span>
            </button>

            <div className="relative flex items-center py-0.5">
              <div className="flex-1 h-px bg-slate-200 dark:bg-slate-800" />
              <span className="px-3 text-[11px] font-bold text-slate-400">أو بالبريد الإلكتروني</span>
              <div className="flex-1 h-px bg-slate-200 dark:bg-slate-800" />
            </div>
          </>
        )}

        {/* ==================== TAB 1: SIGN IN ==================== */}
        {activeTab === 'signin' && (
          <form onSubmit={(e) => void handleSignIn(e)} className="space-y-3.5" noValidate>
            <div className="space-y-1">
              <label className="block text-[11px] font-black text-slate-600 dark:text-slate-300 px-1">
                البريد الإلكتروني
              </label>
              <div className="relative">
                <input
                  type="email"
                  autoComplete="email"
                  dir="ltr"
                  value={userEmail}
                  onChange={(e) => setUserEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full min-h-[46px] pl-4 pr-10 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-600 text-left"
                />
                <Mail className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between px-1">
                <label className="text-[11px] font-black text-slate-600 dark:text-slate-300">
                  كلمة المرور
                </label>
                <button
                  type="button"
                  onClick={() => switchTab('reset')}
                  className="text-[11px] font-black text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  نسيت كلمة المرور؟
                </button>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={userPassword}
                  onChange={(e) => setUserPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full min-h-[46px] pl-11 pr-10 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-600"
                />
                <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                  className="w-9 h-9 flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 absolute left-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading || isGoogleLoading || lockSeconds > 0 || !isOnline}
              className="w-full min-h-[48px] py-3 px-4 rounded-2xl bg-gradient-to-l from-emerald-800 via-emerald-700 to-teal-700 hover:from-emerald-900 hover:to-teal-800 text-white text-xs sm:text-sm font-black shadow-lg shadow-emerald-950/20 flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-55"
            >
              {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
              <span>دخول آمن إلى شها ون</span>
            </button>
          </form>
        )}

        {/* ==================== TAB 2: SIGN UP ==================== */}
        {activeTab === 'signup' && (
          <form onSubmit={(e) => void handleSignUp(e)} className="space-y-3" noValidate>
            <div className="space-y-1">
              <label className="block text-[11px] font-black text-slate-600 dark:text-slate-300 px-1">
                الاسم الكامل
              </label>
              <div className="relative">
                <input
                  type="text"
                  autoComplete="name"
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  placeholder="مثال: أحمد محمود"
                  className="w-full min-h-[46px] pl-4 pr-10 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-600"
                />
                <User className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-black text-slate-600 dark:text-slate-300 px-1">
                البريد الإلكتروني
              </label>
              <div className="relative">
                <input
                  type="email"
                  autoComplete="email"
                  dir="ltr"
                  value={userEmail}
                  onChange={(e) => setUserEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full min-h-[46px] pl-4 pr-10 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-600 text-left"
                />
                <Mail className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-black text-slate-600 dark:text-slate-300 px-1">
                كلمة المرور (8 أحرف على الأقل)
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={userPassword}
                  onChange={(e) => setUserPassword(e.target.value)}
                  placeholder="اختر كلمة مرور قوية"
                  className="w-full min-h-[46px] pl-11 pr-10 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-600"
                />
                <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                  className="w-9 h-9 flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 absolute left-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {/* Live OWASP Password Strength Meter */}
              {userPassword.length > 0 && (
                <div className="space-y-1.5 pt-0.5 px-1">
                  <div className="flex items-center justify-between text-[10.5px] font-bold">
                    <span className="text-slate-500">قوة كلمة المرور</span>
                    <span
                      className={
                        strength.score >= 3
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : strength.score === 2
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }
                    >
                      {strength.labelAr}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {[1, 2, 3, 4].map((step) => (
                      <div
                        key={step}
                        className={`h-1.5 rounded-full transition-colors ${
                          strength.score >= step ? strength.colorClass : 'bg-slate-200 dark:bg-slate-800'
                        }`}
                      />
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-0.5 text-[10px]">
                    {[
                      { ok: strength.checks.minLength, label: '8+ أحرف' },
                      { ok: strength.checks.hasLetter, label: 'حروف' },
                      { ok: strength.checks.hasNumber, label: 'أرقام' },
                      { ok: strength.checks.hasMixedOrSymbol, label: 'رمز أو حرف كبير' }
                    ].map((c) => (
                      <span
                        key={c.label}
                        className={`px-2 py-0.5 rounded-full font-bold ${
                          c.ok
                            ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                        }`}
                      >
                        {c.ok ? '✓ ' : ''}
                        {c.label}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-black text-slate-600 dark:text-slate-300 px-1">
                تأكيد كلمة المرور
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="أعد كتابة كلمة المرور"
                  className="w-full min-h-[46px] pl-4 pr-10 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-600"
                />
                <KeyRound className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading || isGoogleLoading || !isOnline}
              className="w-full min-h-[48px] py-3 px-4 rounded-2xl bg-gradient-to-l from-emerald-800 via-emerald-700 to-teal-700 hover:from-emerald-900 hover:to-teal-800 text-white text-xs sm:text-sm font-black shadow-lg shadow-emerald-950/20 flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-55"
            >
              {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
              <span>إنشاء الحساب وإرسال رابط التوثيق</span>
            </button>
          </form>
        )}

        {/* ==================== TAB 3: PASSWORD RECOVERY ==================== */}
        {activeTab === 'reset' && (
          <form onSubmit={(e) => void handlePasswordReset(e)} className="space-y-3.5" noValidate>
            <div className="space-y-1">
              <label className="block text-[11px] font-black text-slate-600 dark:text-slate-300 px-1">
                البريد الإلكتروني المسجل
              </label>
              <div className="relative">
                <input
                  type="email"
                  autoComplete="email"
                  dir="ltr"
                  value={userEmail}
                  onChange={(e) => setUserEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full min-h-[46px] pl-4 pr-10 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-600 text-left"
                />
                <Mail className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading || resetCooldown > 0 || !isOnline}
              className="w-full min-h-[48px] py-3 px-4 rounded-2xl bg-gradient-to-l from-emerald-800 via-emerald-700 to-teal-700 hover:from-emerald-900 hover:to-teal-800 text-white text-xs sm:text-sm font-black shadow-lg shadow-emerald-950/20 flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-55"
            >
              {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
              <span>
                {resetCooldown > 0
                  ? `إعادة الإرسال بعد ${resetCooldown} ثانية`
                  : 'إرسال رابط استعادة كلمة المرور'}
              </span>
            </button>
          </form>
        )}

        {/* Security Assurance Footer */}
        <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800/80 flex items-center justify-between gap-2 text-[10.5px] text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5 font-bold">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>جلسة محمية بتشفير Firebase ودرع ضد التخمين</span>
          </span>
          {!isStandalone && !isInstalled && isInstallable && (
            <button
              type="button"
              onClick={() => void installApp()}
              className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-black hover:underline shrink-0 cursor-pointer"
            >
              <Download className="w-3 h-3" />
              <span>تثبيت</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );

  if (variant === 'page') {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center p-4 bg-slate-50 dark:bg-slate-950">
        {cardBody}
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="بوابة تسجيل الدخول وحساب شها ون"
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-slate-950/65 backdrop-blur-md animate-reveal-up"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isLoading && !isGoogleLoading) {
          onClose();
        }
      }}
    >
      {cardBody}
    </div>
  );
};

// Copyright (c) 2026 MeDoAnDrOiD. All Rights Reserved.