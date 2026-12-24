/**
 * SHAHA ONE — Senior-Friendly & High-Clarity Accessibility Mode
 * Persists user preference locally and toggles `html[data-senior-mode="true"]`
 * for larger Arabic typography, stronger contrast, and 48px+ touch targets.
 */

const SENIOR_MODE_KEY = 'shaha_senior_mode_v1';

export function getSeniorMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(SENIOR_MODE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function applySeniorMode(enabled: boolean): void {
  if (typeof document === 'undefined') return;
  if (enabled) {
    document.documentElement.setAttribute('data-senior-mode', 'true');
  } else {
    document.documentElement.removeAttribute('data-senior-mode');
  }
}

export function setSeniorMode(enabled: boolean): boolean {
  try {
    localStorage.setItem(SENIOR_MODE_KEY, enabled ? 'true' : 'false');
  } catch {}
  applySeniorMode(enabled);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('shaha_senior_mode_change', { detail: { enabled } }));
  }
  return enabled;
}

export function initSeniorMode(): void {
  applySeniorMode(getSeniorMode());
}
