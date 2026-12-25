// DevMeDoAnDrOiD
import React, { useState, useEffect, useCallback } from 'react';

interface SplashScreenProps {
  onComplete?: () => void;
  minDurationMs?: number;
}

const SPLASH_SESSION_KEY = 'shaha_native_splash_v5';

export function shouldShowSplashScreen(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (sessionStorage.getItem(SPLASH_SESSION_KEY) === '1') {
      return false;
    }

    const navEntries = performance.getEntriesByType('navigation');
    if (navEntries && navEntries.length > 0) {
      const nav = navEntries[0] as PerformanceNavigationTiming;
      if (nav.type === 'reload' || nav.type === 'back_forward') {
        sessionStorage.setItem(SPLASH_SESSION_KEY, '1');
        return false;
      }
    }

    sessionStorage.setItem(SPLASH_SESSION_KEY, '1');
    return true;
  } catch {
    return false;
  }
}

export const SplashScreen: React.FC<SplashScreenProps> = ({
  onComplete,
  minDurationMs = 1350
}) => {
  const [phase, setPhase] = useState<'in' | 'out' | 'done'>('in');
  const isStandalonePwa =
    typeof window !== 'undefined' &&
    Boolean(
      window.matchMedia?.('(display-mode: standalone)').matches ||
        (window.navigator as { standalone?: boolean }).standalone
    );
  const effectiveDurationMs = isStandalonePwa ? Math.min(minDurationMs, 1150) : minDurationMs;
  const exitDurationMs = 360;

  const dismissNow = useCallback(() => {
    setPhase((prev) => {
      if (prev !== 'in') return prev;
      window.setTimeout(() => {
        setPhase('done');
        onComplete?.();
      }, exitDurationMs);
      return 'out';
    });
  }, [onComplete]);

  useEffect(() => {
    try {
      sessionStorage.setItem(SPLASH_SESSION_KEY, '1');
    } catch {}

    const dismissTimer = window.setTimeout(() => {
      setPhase('out');
    }, effectiveDurationMs);

    const completeTimer = window.setTimeout(() => {
      setPhase('done');
      onComplete?.();
    }, effectiveDurationMs + exitDurationMs);

    return () => {
      window.clearTimeout(dismissTimer);
      window.clearTimeout(completeTimer);
    };
  }, [effectiveDurationMs, onComplete]);

  if (phase === 'done') return null;

  return (
    <div
      dir="rtl"
      role="status"
      aria-label="جاري فتح شها ون"
      onClick={dismissNow}
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden select-none px-6 transition-all duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer will-change-transform ${
        phase === 'out'
          ? 'opacity-0 scale-[1.045] pointer-events-none'
          : 'opacity-100 scale-100'
      }`}
      style={{
        background:
          'radial-gradient(circle at 50% 34%, #105549 0%, #062823 52%, #031311 100%)'
      }}
    >
      {/* Floating Liquid Glass ambient orbs */}
      <div
        aria-hidden="true"
        className="splash-orb pointer-events-none absolute -top-16 -right-12 w-64 h-64 rounded-full blur-3xl opacity-35"
        style={{
          background: 'radial-gradient(circle, rgba(251, 191, 36, 0.45) 0%, transparent 70%)'
        }}
      />
      <div
        aria-hidden="true"
        className="splash-orb pointer-events-none absolute -bottom-20 -left-12 w-72 h-72 rounded-full blur-3xl opacity-35"
        style={{
          background: 'radial-gradient(circle, rgba(16, 185, 129, 0.55) 0%, transparent 70%)',
          animationDelay: '0.6s'
        }}
      />

      {/* Signature Animated Centerpiece */}
      <div className="relative z-10 flex flex-col items-center text-center gap-5">
        <div className="relative flex items-center justify-center">
          {/* Expanding concentric emerald/gold halo rings */}
          <span
            aria-hidden="true"
            className="splash-ring-1 pointer-events-none absolute w-24 h-24 sm:w-28 sm:h-28 rounded-[30px] border border-emerald-300/45"
          />
          <span
            aria-hidden="true"
            className="splash-ring-2 pointer-events-none absolute w-24 h-24 sm:w-28 sm:h-28 rounded-[30px] border border-amber-300/35"
          />

          {/* Liquid Glass Squircle Emblem with specular sheen sweep */}
          <div className="splash-logo-in relative w-24 h-24 sm:w-26 sm:h-26 rounded-[28px] p-[2px] bg-gradient-to-br from-emerald-300/80 via-white/30 to-amber-300/70 shadow-[0_24px_56px_-10px_rgba(0,0,0,0.68),0_0_32px_rgba(16,185,129,0.28)]">
            <div className="relative w-full h-full rounded-[26px] bg-[#062823]/92 backdrop-blur-xl flex items-center justify-center p-4 border border-white/15 overflow-hidden">
              <img
                src="./brand-icon.svg"
                alt="شعار شها ون"
                width={72}
                height={72}
                decoding="sync"
                fetchPriority="high"
                className="relative z-10 w-full h-full object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.35)]"
              />
              {/* Diagonal Liquid Glass specular light sweep */}
              <div
                aria-hidden="true"
                className="splash-sheen pointer-events-none absolute inset-y-[-40%] w-10 bg-gradient-to-r from-transparent via-white/45 to-transparent blur-[2px] z-20"
              />
            </div>
          </div>
        </div>

        {/* Staggered Arabic brand reveal */}
        <div className="flex flex-col items-center gap-1.5">
          <h1 className="splash-text-1 font-display text-3xl sm:text-4xl font-black tracking-tight text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.35)]">
            شها ون
          </h1>
          <div
            aria-hidden="true"
            className="splash-line w-14 h-[2px] rounded-full bg-gradient-to-r from-transparent via-amber-300/85 to-transparent origin-center"
          />
          <p className="splash-text-2 text-xs sm:text-sm font-semibold text-emerald-100/85">
            شها كلها.. في مكان واحد
          </p>
        </div>

        {/* Fluid emerald-gold progress ribbon synced to exact splash duration */}
        <div className="w-36 h-1.5 rounded-full bg-white/12 overflow-hidden p-[1px] border border-white/10 mt-1">
          <div
            className="h-full w-full origin-right rounded-full bg-gradient-to-l from-amber-300 via-emerald-300 to-teal-300"
            style={{
              animation: `shahaSplashBar ${effectiveDurationMs}ms cubic-bezier(0.22, 1, 0.36, 1) forwards`
            }}
          />
        </div>
      </div>

      {/* Subtle village caption */}
      <div className="splash-text-2 absolute bottom-8 inset-x-0 flex justify-center z-10">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.06] border border-white/10 text-[11px] font-bold text-emerald-100/75 tracking-wide backdrop-blur-md">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-300" />
          <span>قرية شها • المنصورة</span>
        </span>
      </div>
    </div>
  );
};

// Copyright (c) 2026 MeDoAnDrOiD. All Rights Reserved.
