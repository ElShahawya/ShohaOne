// DevMeDoAnDrOiD
import React, { useState, useEffect, useCallback } from 'react';

interface SplashScreenProps {
  onComplete?: () => void;
  minDurationMs?: number;
}

const SPLASH_SESSION_KEY = 'shaha_native_splash_v4';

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
  minDurationMs = 420
}) => {
  const [phase, setPhase] = useState<'in' | 'out' | 'done'>('in');

  const dismissNow = useCallback(() => {
    setPhase((prev) => (prev === 'in' ? 'out' : prev));
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem(SPLASH_SESSION_KEY, '1');
    } catch {}

    const dismissTimer = window.setTimeout(() => {
      setPhase('out');
    }, minDurationMs);

    const completeTimer = window.setTimeout(() => {
      setPhase('done');
      onComplete?.();
    }, minDurationMs + 220);

    return () => {
      window.clearTimeout(dismissTimer);
      window.clearTimeout(completeTimer);
    };
  }, [minDurationMs, onComplete]);

  if (phase === 'done') return null;

  return (
    <div
      dir="rtl"
      role="status"
      aria-label="جاري فتح شها ون"
      onClick={dismissNow}
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden select-none px-6 transition-all duration-200 ease-out cursor-pointer ${
        phase === 'out' ? 'opacity-0 scale-[1.02] pointer-events-none' : 'opacity-100 scale-100'
      }`}
      style={{
        background:
          'radial-gradient(circle at 50% 34%, #0f4c42 0%, #062823 55%, #041614 100%)'
      }}
    >
      {/* Subtle ambient gold + emerald aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 75% 22%, rgba(251, 191, 36, 0.14) 0%, transparent 42%), radial-gradient(circle at 25% 78%, rgba(16, 185, 129, 0.18) 0%, transparent 48%)'
        }}
      />

      {/* Minimal Native App Launch Centerpiece */}
      <div className="relative z-10 flex flex-col items-center text-center gap-5">
        <div className="relative">
          <div className="w-22 h-22 sm:w-24 sm:h-24 rounded-[26px] p-[2px] bg-gradient-to-br from-emerald-300/70 via-white/25 to-amber-300/60 shadow-[0_20px_50px_-10px_rgba(0,0,0,0.65)]">
            <div className="w-full h-full rounded-[24px] bg-[#062823]/90 backdrop-blur-xl flex items-center justify-center p-3.5 border border-white/10">
              <img
                src="./brand-icon.svg"
                alt="شعار شها ون"
                width={68}
                height={68}
                decoding="sync"
                fetchPriority="high"
                className="w-full h-full object-contain"
              />
            </div>
          </div>
        </div>

        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-black tracking-tight text-white">
            شها ون
          </h1>
          <p className="text-xs sm:text-sm font-semibold text-emerald-100/80">
            شها كلها.. في مكان واحد
          </p>
        </div>

        {/* Ultra-slim fast loading bar */}
        <div className="w-32 h-1 rounded-full bg-white/12 overflow-hidden mt-1">
          <div
            className="h-full w-full origin-right rounded-full bg-gradient-to-l from-amber-300 via-emerald-300 to-teal-300 animate-pulse"
          />
        </div>
      </div>

      {/* Subtle village footer caption */}
      <div className="absolute bottom-8 inset-x-0 flex justify-center z-10">
        <span className="text-[11px] font-bold text-emerald-200/60 tracking-wide">
          قرية شها • المنصورة
        </span>
      </div>
    </div>
  );
};

// Copyright (c) 2026 MeDoAnDrOiD. All Rights Reserved.
