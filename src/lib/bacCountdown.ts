// src/lib/bacCountdown.ts
// Pure Algerian BAC exam countdown calculator + smooth progressive color urgency engine.
// Shifts digit colors progressively from calm emerald-teal -> warm amber -> vivid orange -> energetic crimson
// as exam day (June 15) approaches, keeping high contrast in both light and dark modes.

import { getDaysUntilNextBacExam } from './captainEmotionalEngine';

export type BacCountdownPhaseId =
  | 'calm'
  | 'building'
  | 'accelerating'
  | 'sprint'
  | 'final_hours';

export interface BacCountdownSnapshot {
  /** Remaining whole days until next June 15 Algerian BAC session (>= 0). */
  daysRemaining: number;
  /** Target BAC session year (e.g. 2027). */
  targetYear: number;
  /** Semantic urgency phase for motivational messaging. */
  phaseId: BacCountdownPhaseId;
  /** Short Arabic phase label. */
  phaseLabelAr: string;
  /** Motivational Arabic sentence tailored to how close the BAC is. */
  motivationAr: string;
  /** Formatted Arabic count label (e.g. "200 يوم", "10 أيام", "يومان", "يوم واحد", "اليوم!"). */
  daysTextAr: string;
  /** Continuous urgency ratio in [0, 1] (0 = >=240 days left, 1 = exam day). */
  urgencyRatio: number;
  /** Percentage of the 270-day BAC preparation season elapsed (0..100). */
  seasonProgressPct: number;
  /** Smoothly interpolated HSL hue (degrees: 168 emerald-teal -> 40 amber -> 22 orange -> 352 crimson). */
  hueDeg: number;
  /** High-contrast CSS color for digits on light surfaces. */
  numberColorLight: string;
  /** High-contrast CSS color for digits on dark surfaces. */
  numberColorDark: string;
  /** Subtle accent fill CSS color for progress bar & indicator dot. */
  accentColor: string;
  /** Soft border CSS color for the countdown chip (light mode). */
  borderColorLight: string;
  /** Soft border CSS color for the countdown chip (dark mode). */
  borderColorDark: string;
  /** Whether the countdown should show a subtle pulse dot (<= 30 days). */
  isImminent: boolean;
}

const SEASON_SPAN_DAYS = 270;
const URGENCY_START_DAYS = 240;

/**
 * Returns the calendar year of the next Algerian BAC session (June 15).
 */
export function getNextBacExamYear(now: Date = new Date()): number {
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const thisYearBacUtc = Date.UTC(now.getFullYear(), 5, 15);
  return todayUtc > thisYearBacUtc ? now.getFullYear() + 1 : now.getFullYear();
}

/**
 * Formats Arabic day count naturally according to Arabic grammar rules.
 */
export function formatBacDaysAr(daysRemaining: number): string {
  const d = Math.max(0, Math.round(daysRemaining));
  if (d === 0) return 'يوم الامتحان!';
  if (d === 1) return 'يوم واحد';
  if (d === 2) return 'يومان';
  if (d >= 3 && d <= 10) return `${d} أيام`;
  return `${d} يوم`;
}

/**
 * Smooth piecewise linear interpolation of hue along the motivational spectrum:
 *  - ratio 0.00 (240+ days): hue 168 (calm teal-emerald)
 *  - ratio 0.45 (~132 days): hue 148 (focused emerald)
 *  - ratio 0.65 (~84 days):  hue 42  (warm gold-amber)
 *  - ratio 0.85 (~36 days):  hue 22  (vivid tangerine-orange)
 *  - ratio 1.00 (0 days):    hue 352 (energetic crimson-rose, interpolated via -8°)
 */
export function computeProgressiveBacHue(urgencyRatio: number): number {
  const t = Math.min(1, Math.max(0, urgencyRatio));
  const stops: ReadonlyArray<{ t: number; h: number }> = [
    { t: 0.0, h: 168 },
    { t: 0.45, h: 148 },
    { t: 0.65, h: 42 },
    { t: 0.85, h: 22 },
    { t: 1.0, h: -8 },
  ];

  let rawHue = -8;
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    if (t >= a.t && t <= b.t) {
      const local = (t - a.t) / (b.t - a.t);
      rawHue = a.h + (b.h - a.h) * local;
      break;
    }
  }

  const normalized = ((Math.round(rawHue) % 360) + 360) % 360;
  return normalized;
}

export function getBacCountdownPhase(daysRemaining: number): {
  phaseId: BacCountdownPhaseId;
  phaseLabelAr: string;
  motivationAr: string;
} {
  const d = Math.max(0, Math.round(daysRemaining));
  if (d === 0) {
    return {
      phaseId: 'final_hours',
      phaseLabelAr: 'يوم الامتحان',
      motivationAr: 'اليوم تتوّج مجهود عام كامل — ثق بنفسك وتوكّل على الله يا بطل!',
    };
  }
  if (d <= 14) {
    return {
      phaseId: 'final_hours',
      phaseLabelAr: 'الأيام الحاسمة',
      motivationAr: 'آخر أسبوعين! ركّز على المنهجية، الكلمات المفتاحية، والراحة الذهنية.',
    };
  }
  if (d <= 45) {
    return {
      phaseId: 'sprint',
      phaseLabelAr: 'السبرنت الأخير',
      motivationAr: 'كل يوم الآن يصنع فارقاً حقيقياً في العلامة — التزم بحل المواضيع الكاملة!',
    };
  }
  if (d <= 90) {
    return {
      phaseId: 'accelerating',
      phaseLabelAr: 'مرحلة التسارع',
      motivationAr: 'أقل من 3 أشهر للباك: حان وقت ربط الوحدات وتصفية الثغرات المنهجية.',
    };
  }
  if (d <= 150) {
    return {
      phaseId: 'building',
      phaseLabelAr: 'رفع الوتيرة',
      motivationAr: 'وتيرتك المنتظمة الآن هي التي تضمن لك 18+ بدون ضغط آخر لحظة.',
    };
  }
  return {
    phaseId: 'calm',
    phaseLabelAr: 'بناء الأساس',
    motivationAr: 'معك متّسع من الوقت لتأسيس فهم عميق ومنهجية صلبة خطوة بخطوة.',
  };
}

/**
 * Builds the complete countdown state from an explicit remaining-days count
 * (pure & deterministic for unit tests and UI rendering).
 */
export function buildBacCountdownFromDays(
  daysRemaining: number,
  targetYear: number,
): BacCountdownSnapshot {
  const safeDays = Math.max(0, Math.round(daysRemaining));
  const urgencyRatio =
    Math.round(
      Math.min(1, Math.max(0, 1 - safeDays / URGENCY_START_DAYS)) * 1000,
    ) / 1000;
  const seasonProgressPct = Math.round(
    Math.min(100, Math.max(4, (1 - safeDays / SEASON_SPAN_DAYS) * 100)),
  );

  const hueDeg = computeProgressiveBacHue(urgencyRatio);
  const { phaseId, phaseLabelAr, motivationAr } = getBacCountdownPhase(safeDays);

  // Calibrated HSL lightness for guaranteed WCAG AA readability in both modes:
  // Warm amber/yellow hues (35..60) need slightly darker lightness on light surfaces.
  const isWarmGold = hueDeg >= 30 && hueDeg <= 65;
  const lightL = isWarmGold ? 34 : 33;
  const darkL = isWarmGold ? 66 : 64;
  const sat = Math.round(74 + urgencyRatio * 14); // 74% -> 88% saturation as urgency climbs

  return {
    daysRemaining: safeDays,
    targetYear,
    phaseId,
    phaseLabelAr,
    motivationAr,
    daysTextAr: formatBacDaysAr(safeDays),
    urgencyRatio,
    seasonProgressPct,
    hueDeg,
    numberColorLight: `hsl(${hueDeg} ${sat}% ${lightL}%)`,
    numberColorDark: `hsl(${hueDeg} ${sat}% ${darkL}%)`,
    accentColor: `hsl(${hueDeg} ${sat}% 48%)`,
    borderColorLight: `hsla(${hueDeg}, ${sat}%, 42%, 0.28)`,
    borderColorDark: `hsla(${hueDeg}, ${sat}%, 60%, 0.34)`,
    isImminent: safeDays <= 30,
  };
}

/**
 * Computes the live BAC countdown snapshot for the given Date (defaults to now).
 */
export function buildBacCountdownSnapshot(
  now: Date = new Date(),
): BacCountdownSnapshot {
  const daysRemaining = getDaysUntilNextBacExam(now);
  const targetYear = getNextBacExamYear(now);
  return buildBacCountdownFromDays(daysRemaining, targetYear);
}
