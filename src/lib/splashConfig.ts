// src/lib/splashConfig.ts
// Pure deterministic configuration, timing math, visibility rules, and Light/Dark theme palettes
// for the Kunz El Ouloum BAC SVT Algérie splash screen.

export type SplashTheme = 'light' | 'dark';

export const SPLASH_LOGO_SRC = '/assets/coach-sina/app-icon.png';

export const SPLASH_STORAGE_KEY = 'kunz_splash_seen_v1';

/** Total splash progression duration in milliseconds before smooth fade-out (strictly < 3s total). */
export const SPLASH_DURATION_MS = 1800;

/** Smooth exit transition duration in milliseconds. */
export const SPLASH_EXIT_MS = 200;

export const SPLASH_SLOGANS_AR: readonly string[] = [
  'المنهجية العلمية بوضوح... من الفهم إلى العلامة الكاملة',
  'اصطد المعلومة · استغل الوثيقة · اربط نحو 20/20',
  'مراجعة مرحلية ذكية لوحدات المنهاج الوطني · بكالوريا الجزائر',
];

export interface SplashFrameState {
  percent: number;
  stepLabel: string;
  slogan: string;
  sloganIndex: number;
  isDone: boolean;
}

export interface SplashBootOptions {
  search?: string;
  sessionSeen?: boolean;
}

/**
 * Determines whether the splash screen should display on initial app boot.
 * - `?splash=1` forces display (useful for previewing or replay verification)
 * - `?autostart=1` or `?nosplash=1` immediately bypasses splash for fast/automated entry
 * - Otherwise displays once per browser session (`sessionSeen === false`)
 */
export function shouldShowSplashOnBoot({
  search = '',
  sessionSeen = false,
}: SplashBootOptions): boolean {
  const params = new URLSearchParams(search);
  if (params.get('splash') === '1') {
    return true;
  }
  if (params.get('autostart') === '1' || params.get('nosplash') === '1') {
    return false;
  }
  return !sessionSeen;
}

/**
 * Maps elapsed milliseconds to eased progress (0..100), live Arabic stage label, and slogan.
 */
export function computeSplashFrame(
  elapsedMs: number,
  durationMs: number = SPLASH_DURATION_MS,
): SplashFrameState {
  const safeDuration = Math.max(1, durationMs);
  const clamped = Math.max(0, Math.min(safeDuration, elapsedMs));
  const t = clamped / safeDuration;
  // Ease-in-out quadratic for calm initial start, brisk middle load, smooth finish
  const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  const percent = Math.min(100, Math.round(eased * 100));

  let stepLabel = 'تهيئة وحدات المنهاج الوطني (3 مجالات · 11 وحدة)...';
  if (percent >= 100) {
    stepLabel = 'جاهز للانطلاق نحو التفوّق في البكالوريا!';
  } else if (percent >= 70) {
    stepLabel = 'تحضير بطاقات SM-2 وبنك التمارين...';
  } else if (percent >= 34) {
    stepLabel = 'تجهيز مسار المنهجية (اصطد ← استغل ← اربط)...';
  }

  let sloganIndex = 0;
  if (percent >= 68) {
    sloganIndex = 2;
  } else if (percent >= 34) {
    sloganIndex = 1;
  }

  return {
    percent,
    stepLabel,
    slogan: SPLASH_SLOGANS_AR[sloganIndex] ?? SPLASH_SLOGANS_AR[0],
    sloganIndex,
    isDone: clamped >= safeDuration,
  };
}

export interface SplashCanvasPalette {
  bgTop: string;
  bgBottom: string;
  dnaStrandA: string;
  dnaStrandB: string;
  dnaRung: string;
  dnaNodeA: string;
  dnaNodeB: string;
  compassRingOuter: string;
  compassRingInner: string;
  compassTick: string;
  compassAccent: string;
  particleTeal: string;
  particleGold: string;
}

/**
 * Returns theme-harmonized canvas colors synchronized with the app's
 * Light (`#FAFAF9`, teal-700, amber-600) and Dark (`#020617`, teal-400, amber-400) tokens.
 */
export function getSplashCanvasPalette(theme: SplashTheme): SplashCanvasPalette {
  if (theme === 'dark') {
    return {
      bgTop: '#020617',
      bgBottom: '#0F172A',
      dnaStrandA: 'rgba(45, 212, 191, 0.32)',
      dnaStrandB: 'rgba(251, 191, 36, 0.28)',
      dnaRung: 'rgba(45, 212, 191, 0.16)',
      dnaNodeA: 'rgba(45, 212, 191, 0.65)',
      dnaNodeB: 'rgba(251, 191, 36, 0.55)',
      compassRingOuter: 'rgba(45, 212, 191, 0.16)',
      compassRingInner: 'rgba(251, 191, 36, 0.18)',
      compassTick: 'rgba(45, 212, 191, 0.28)',
      compassAccent: 'rgba(251, 191, 36, 0.44)',
      particleTeal: 'rgba(45, 212, 191, 0.36)',
      particleGold: 'rgba(251, 191, 36, 0.32)',
    };
  }

  return {
    bgTop: '#FAFAF9',
    bgBottom: '#F5F5F4',
    dnaStrandA: 'rgba(15, 118, 110, 0.24)',
    dnaStrandB: 'rgba(217, 119, 6, 0.22)',
    dnaRung: 'rgba(15, 118, 110, 0.13)',
    dnaNodeA: 'rgba(13, 148, 136, 0.45)',
    dnaNodeB: 'rgba(217, 119, 6, 0.42)',
    compassRingOuter: 'rgba(15, 118, 110, 0.13)',
    compassRingInner: 'rgba(217, 119, 6, 0.16)',
    compassTick: 'rgba(15, 118, 110, 0.22)',
    compassAccent: 'rgba(217, 119, 6, 0.36)',
    particleTeal: 'rgba(13, 148, 136, 0.26)',
    particleGold: 'rgba(217, 119, 6, 0.24)',
  };
}

export function hasSeenSplashInSession(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(SPLASH_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markSplashSeenInSession(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(SPLASH_STORAGE_KEY, '1');
  } catch {
    // Ignore storage quota or private-mode errors
  }
}
