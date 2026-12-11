// src/lib/methodoPerformanceAnalytics.ts
// Pure analytics engine for "لوحة أداء المنهجية" (Methodology Performance Dashboard):
// Measures average daily exercise completion speed against the ideal 3-minute (180s) BAC benchmark.

import type { RadarHistoryEntry } from './methodoEngine';
import { formatShortArabicDate } from './radarStats';

/** Ideal target duration per daily methodology drill: 3 minutes = 180 seconds. */
export const IDEAL_EXERCISE_DURATION_SEC = 180;
/** Optimal pacing window around the 3-minute benchmark (2:00 to 3:20). */
export const OPTIMAL_PACE_MIN_SEC = 120;
export const OPTIMAL_PACE_MAX_SEC = 200;
/** Gauge ceiling (6:00 = 360s) so 3:00 (180s) lands exactly at 50% of the visual meter. */
export const PACE_GAUGE_MAX_SEC = 360;

export type PaceStatus = 'no_data' | 'fast' | 'optimal' | 'slow';

export interface TimedExercisePoint {
  id: string;
  labelAr: string;
  shortLabelAr: string;
  dateIso: string;
  shortDateAr: string;
  kind: 'day' | 'targeted';
  dayNumber?: number;
  durationSec: number;
  /** Rounded minutes (e.g. 2.75) for clean Recharts Y-axis display */
  durationMin: number;
  deltaFromIdealSec: number;
  status: Exclude<PaceStatus, 'no_data'>;
  withinIdealLimit: boolean;
}

export interface PaceCoachingSummary {
  status: PaceStatus;
  badgeAr: string;
  headlineAr: string;
  adviceAr: string;
  tone: 'emerald' | 'amber' | 'rose' | 'neutral';
}

export interface MethodoPerformanceAnalytics {
  idealDurationSec: number;
  idealDurationLabelAr: string;
  totalTimedCount: number;
  dailyTimedCount: number;
  targetedTimedCount: number;
  averageDurationSec: number | null;
  fastestDurationSec: number | null;
  slowestDurationSec: number | null;
  deltaFromIdealSec: number | null;
  withinIdealCount: number;
  withinIdealPercent: number;
  /** 0..100 position on the linear pacing meter (50% == exactly 3:00) */
  gaugePercent: number;
  /** Up to last 8 timed exercises ordered chronologically for charting */
  recentSessions: TimedExercisePoint[];
  /** Chart upper bound in minutes (always >= 4 min so the 3-min ideal line is clearly visible) */
  chartMaxMinutes: number;
  coaching: PaceCoachingSummary;
}

export const IDEAL_THREE_MIN_BREAKDOWN: ReadonlyArray<{
  id: string;
  stepAr: string;
  seconds: number;
  labelAr: string;
  detailAr: string;
}> = [
  {
    id: 'hunt',
    stepAr: '1. اصطد',
    seconds: 40,
    labelAr: '40 ثانية',
    detailAr: 'قراءة السياق وتحديد الفعل الأدائي والمشكل العلمي',
  },
  {
    id: 'exploit',
    stepAr: '2. استغل',
    seconds: 80,
    labelAr: '80 ثانية',
    detailAr: 'استخراج المعطيات والقيم من الوثيقة ومقارنتها بالشاهد',
  },
  {
    id: 'link',
    stepAr: '3. اربط',
    seconds: 60,
    labelAr: '60 ثانية',
    detailAr: 'التركيب بالروابط المنطقية والمصادقة على الفرضية',
  },
];

/** Formats seconds into concise Arabic duration text (e.g. 165 -> "2د 45ث", 48 -> "48ث"). */
export function formatDurationArabic(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  if (mins === 0) {
    return `${secs}ث`;
  }
  const paddedSecs = String(secs).padStart(2, '0');
  return `${mins}د ${paddedSecs}ث`;
}

/** Formats seconds as digital stopwatch mm:ss (e.g. 180 -> "03:00"). */
export function formatDurationClock(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/** Classifies a single or average duration relative to the ideal 3-minute (180s) BAC target. */
export function classifyPaceStatus(durationSec: number | null): PaceStatus {
  if (durationSec === null || !Number.isFinite(durationSec) || durationSec <= 0) {
    return 'no_data';
  }
  if (durationSec < OPTIMAL_PACE_MIN_SEC) return 'fast';
  if (durationSec <= OPTIMAL_PACE_MAX_SEC) return 'optimal';
  return 'slow';
}

/** Returns an Arabic human-readable delta string compared to the 3-minute benchmark. */
export function formatDeltaFromIdealAr(deltaSec: number | null): string {
  if (deltaSec === null || !Number.isFinite(deltaSec)) {
    return 'المعدل المثالي: 3د 00ث';
  }
  const rounded = Math.round(deltaSec);
  if (Math.abs(rounded) <= 5) {
    return 'مطابق تماماً للمعدل المثالي (3د)';
  }
  const formatted = formatDurationArabic(Math.abs(rounded));
  if (rounded < 0) {
    return `أسرع بـ ${formatted} من المثالي`;
  }
  return `أبطأ بـ ${formatted} عن المثالي`;
}

export function buildPaceCoaching(
  status: PaceStatus,
  averageSec: number | null,
  withinIdealPercent: number,
): PaceCoachingSummary {
  if (status === 'no_data' || averageSec === null) {
    return {
      status: 'no_data',
      badgeAr: 'بانتظار أول تمرين موقّت',
      headlineAr: 'اضبط وتيرة إنجازك نحو المعيار الذهبي: 3 دقائق لكل تمرين يومي',
      adviceAr:
        'أتمم أول تمرين منهجي يومي ليبدأ التطبيق بحساب متوسط سرعتك الحقيقية ومقارنتها مباشرة بمعدل الـ 3 دقائق المثالي للبكالوريا.',
      tone: 'neutral',
    };
  }

  if (status === 'optimal') {
    return {
      status: 'optimal',
      badgeAr: 'وتيرة مثالية للبكالوريا',
      headlineAr: `إيقاعك متوازن جداً (${formatDurationArabic(averageSec)}) — تماماً ضمن معيار الـ 3 دقائق`,
      adviceAr:
        withinIdealPercent >= 70
          ? 'تحكم ممتاز في الوقت: تمنح الوثيقة حقها في القراءة والتحليل دون إهدار دقائق ثمينة. حافظ على هذا النسق في تمارين المسعى العلمي.'
          : 'متوسطك ممتاز حول 3 دقائق؛ حاول الحفاظ على استقرار نفس الوتيرة في جميع التمارين لتفادي التذبذب يوم الامتحان.',
      tone: 'emerald',
    };
  }

  if (status === 'fast') {
    return {
      status: 'fast',
      badgeAr: 'سريع جداً · انتبه للفخاخ',
      headlineAr: `تُنهي التمرين في ${formatDurationArabic(averageSec)} — أسرع من المطلوب`,
      adviceAr:
        'السرعة الزائدة (أقل من دقيقتين) قد تُفقدك نصف النقطة بسبب تجاهل كلمة مفتاحية في التعليمة أو نسيان الاستنتاج. خذ 30 ثانية إضافية لمراجعة الروابط المنطقية قبل التأكيد.',
      tone: 'amber',
    };
  }

  return {
    status: 'slow',
    badgeAr: 'وتيرة بطيئة · درّب السرعة',
    headlineAr: `متوسطك ${formatDurationArabic(averageSec)} — يتجاوز هدف الـ 3 دقائق`,
    adviceAr:
      'ابدأ دائماً بتحديد الفعل الأدائي خلال أول 40 ثانية ثم استخرج معلومة واحدة من كل شكل لتقليص زمن التردد والاقتراب تدريجياً من حاجز 3 دقائق.',
    tone: 'rose',
  };
}

/**
 * Computes methodology execution speed analytics from the student's `radar_history`.
 * Evaluates all timed exercises (`duration_sec > 0`) against the ideal 3-minute (180s) pace.
 */
export function buildMethodoPerformanceAnalytics(
  radarHistory: readonly RadarHistoryEntry[],
): MethodoPerformanceAnalytics {
  const timedEntries = radarHistory.filter(
    (entry): entry is RadarHistoryEntry & { kind: 'day' | 'targeted'; duration_sec: number } =>
      entry.kind !== 'baseline' &&
      typeof entry.duration_sec === 'number' &&
      Number.isFinite(entry.duration_sec) &&
      entry.duration_sec > 0,
  );

  if (timedEntries.length === 0) {
    return {
      idealDurationSec: IDEAL_EXERCISE_DURATION_SEC,
      idealDurationLabelAr: formatDurationArabic(IDEAL_EXERCISE_DURATION_SEC),
      totalTimedCount: 0,
      dailyTimedCount: 0,
      targetedTimedCount: 0,
      averageDurationSec: null,
      fastestDurationSec: null,
      slowestDurationSec: null,
      deltaFromIdealSec: null,
      withinIdealCount: 0,
      withinIdealPercent: 0,
      gaugePercent: 50,
      recentSessions: [],
      chartMaxMinutes: 4.5,
      coaching: buildPaceCoaching('no_data', null, 0),
    };
  }

  // Prioritize daily roadmap exercises for the headline average if available;
  // otherwise use all timed methodology drills so every timed effort counts.
  const dailyEntries = timedEntries.filter((e) => e.kind === 'day');
  const targetedEntries = timedEntries.filter((e) => e.kind === 'targeted');
  const primaryPool = dailyEntries.length > 0 ? dailyEntries : timedEntries;

  const durations = primaryPool.map((e) => Math.round(e.duration_sec));
  const sumSec = durations.reduce((acc, s) => acc + s, 0);
  const averageDurationSec = Math.round(sumSec / durations.length);
  const fastestDurationSec = Math.min(...durations);
  const slowestDurationSec = Math.max(...durations);
  const deltaFromIdealSec = averageDurationSec - IDEAL_EXERCISE_DURATION_SEC;

  const withinIdealCount = durations.filter(
    (s) => s >= OPTIMAL_PACE_MIN_SEC && s <= OPTIMAL_PACE_MAX_SEC,
  ).length;
  const withinIdealPercent = Math.round((withinIdealCount / durations.length) * 100);

  const gaugePercent = Math.max(
    4,
    Math.min(98, Math.round((averageDurationSec / PACE_GAUGE_MAX_SEC) * 100)),
  );

  const recentRaw = timedEntries.slice(-8);
  const recentSessions: TimedExercisePoint[] = recentRaw.map((entry, idx) => {
    const durationSec = Math.round(entry.duration_sec);
    const pointStatus = classifyPaceStatus(durationSec) as Exclude<PaceStatus, 'no_data'>;
    const shortLabelAr =
      entry.kind === 'day' && typeof entry.day_number === 'number'
        ? `ي${entry.day_number}`
        : `ت${idx + 1}`;
    return {
      id: entry.id,
      labelAr: entry.label_ar,
      shortLabelAr,
      dateIso: entry.date,
      shortDateAr: formatShortArabicDate(entry.date),
      kind: entry.kind,
      dayNumber: entry.day_number,
      durationSec,
      durationMin: Number((durationSec / 60).toFixed(2)),
      deltaFromIdealSec: durationSec - IDEAL_EXERCISE_DURATION_SEC,
      status: pointStatus,
      withinIdealLimit:
        durationSec >= OPTIMAL_PACE_MIN_SEC && durationSec <= OPTIMAL_PACE_MAX_SEC,
    };
  });

  const maxSessionMin = Math.max(
    ...recentSessions.map((s) => s.durationMin),
    IDEAL_EXERCISE_DURATION_SEC / 60,
  );
  const chartMaxMinutes = Math.max(4.5, Math.ceil((maxSessionMin + 0.6) * 2) / 2);

  const status = classifyPaceStatus(averageDurationSec);

  return {
    idealDurationSec: IDEAL_EXERCISE_DURATION_SEC,
    idealDurationLabelAr: formatDurationArabic(IDEAL_EXERCISE_DURATION_SEC),
    totalTimedCount: timedEntries.length,
    dailyTimedCount: dailyEntries.length,
    targetedTimedCount: targetedEntries.length,
    averageDurationSec,
    fastestDurationSec,
    slowestDurationSec,
    deltaFromIdealSec,
    withinIdealCount,
    withinIdealPercent,
    gaugePercent,
    recentSessions,
    chartMaxMinutes,
    coaching: buildPaceCoaching(status, averageDurationSec, withinIdealPercent),
  };
}
