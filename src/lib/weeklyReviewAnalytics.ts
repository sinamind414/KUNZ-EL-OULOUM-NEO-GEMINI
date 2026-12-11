// src/lib/weeklyReviewAnalytics.ts
// Pure 7-day review analytics engine for TakadoumiView.
// Aggregates real student review activity across the last 7 local calendar days:
// completed/reviewed lesson units (lessonSm2Store + completed_lessons + extraReviewedChapters)
// vs. active review days (radar_history, flashcard SM-2 reviews, lesson SM-2 reviews, last_active_date).

import type { CurriculumProgress } from './curriculumEngine';
import type { LessonSm2Store } from './lessonSm2Schedule';
import { todayIsoLocal, type UserMethodoState } from './methodoEngine';
import type { ProgramChapterId } from '../data/nationalProgramData';

export interface DailyReviewPoint {
  dateIso: string;
  /** Arabic weekday label (e.g. "الأحد", "الإثنين", or "اليوم" for the current day). */
  dayLabelAr: string;
  /** Compact DD/MM numeric label. */
  shortDateLabel: string;
  /** True if the student had at least one real review action on this calendar day. */
  isActiveDay: boolean;
  /** Number of distinct units completed/reviewed on this specific day. */
  unitsOnDay: number;
  /** Cumulative count of distinct completed units up through this day in the 7-day window. */
  completedUnits: number;
  /** Cumulative count of active days up through this day in the 7-day window (0..7). */
  activeDays: number;
  /** Total review interactions recorded on this day (lessons + flashcards + methodology drills). */
  sessionsCount: number;
}

export interface WeeklyReviewSummary {
  activeDaysCount: number;
  completedUnitsIn7Days: number;
  totalCompletedUnits: number;
  consistencyPct: number;
  avgUnitsPerActiveDay: number;
  insightAr: string;
}

export interface WeeklyReviewAnalytics {
  days: DailyReviewPoint[];
  summary: WeeklyReviewSummary;
  maxAxisValue: number;
}

const ARABIC_WEEKDAYS = [
  'الأحد',
  'الإثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
  'السبت',
] as const;

function toLocalIsoFromTimestamp(ts: number): string | null {
  if (!Number.isFinite(ts) || ts <= 0) return null;
  return todayIsoLocal(new Date(ts));
}

function formatDayMonth(date: Date): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}`;
}

/**
 * Builds the exact 7-day review analytics series (today - 6 days .. today)
 * comparing completed/reviewed units against active study days.
 */
export function buildLast7DaysReviewAnalytics(params: {
  methodoState: UserMethodoState;
  curriculumProgress: CurriculumProgress;
  lessonSm2Store?: LessonSm2Store;
  extraReviewedChapters?: ProgramChapterId[];
  now?: Date;
}): WeeklyReviewAnalytics {
  const {
    methodoState,
    curriculumProgress,
    lessonSm2Store = {},
    extraReviewedChapters = [],
  } = params;

  const anchor = params.now ? new Date(params.now.getTime()) : new Date();
  anchor.setHours(12, 0, 0, 0);

  // Build ordered 7-day calendar window (oldest -> today)
  const windowDates: Date[] = [];
  const windowIsoSet = new Set<string>();
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(anchor.getTime());
    d.setDate(anchor.getDate() - offset);
    windowDates.push(d);
    windowIsoSet.add(todayIsoLocal(d));
  }
  const todayIso = todayIsoLocal(anchor);

  // Per-day buckets
  const activeDaySet = new Set<string>();
  const unitsByDay = new Map<string, Set<string>>();
  const sessionsByDay = new Map<string, number>();

  const ensureDaySet = (iso: string): Set<string> => {
    let s = unitsByDay.get(iso);
    if (!s) {
      s = new Set<string>();
      unitsByDay.set(iso, s);
    }
    return s;
  };
  const bumpSession = (iso: string, amount = 1) => {
    sessionsByDay.set(iso, (sessionsByDay.get(iso) ?? 0) + amount);
  };

  // 1. Lesson SM-2 records (exact timestamps per completed/reviewed unit u1..u11)
  const unitsWithTimestamp = new Set<string>();
  for (const [chapterId, rec] of Object.entries(lessonSm2Store)) {
    if (!rec || !Number.isFinite(rec.last_reviewed_at)) continue;
    unitsWithTimestamp.add(chapterId);
    const iso = toLocalIsoFromTimestamp(rec.last_reviewed_at);
    if (iso && windowIsoSet.has(iso)) {
      activeDaySet.add(iso);
      ensureDaySet(iso).add(chapterId);
      bumpSession(iso, 1);
    }
  }

  // 2. Flashcard SM-2 reviews (exact timestamps)
  for (const rec of Object.values(curriculumProgress.flashcard_reviews ?? {})) {
    if (!rec || !Number.isFinite(rec.last_reviewed_at)) continue;
    const iso = toLocalIsoFromTimestamp(rec.last_reviewed_at);
    if (iso && windowIsoSet.has(iso)) {
      activeDaySet.add(iso);
      bumpSession(iso, 1);
    }
  }

  // 3. Methodology radar history sessions (exclude initial baseline entry)
  for (const entry of methodoState.radar_history ?? []) {
    if (entry.kind === 'baseline') continue;
    const iso =
      entry.date && /^\d{4}-\d{2}-\d{2}$/.test(entry.date) ? entry.date : null;
    if (iso && windowIsoSet.has(iso)) {
      activeDaySet.add(iso);
      bumpSession(iso, 1);
    }
  }

  // 4. Active streak days anchored at methodoState.last_active_date
  if (methodoState.last_active_date) {
    const streakSpan = Math.max(1, Math.min(7, methodoState.streak_days || 1));
    const parts = methodoState.last_active_date.split('-').map(Number);
    if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
      const lastDate = new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0, 0);
      for (let i = 0; i < streakSpan; i++) {
        const d = new Date(lastDate.getTime());
        d.setDate(lastDate.getDate() - i);
        const iso = todayIsoLocal(d);
        if (windowIsoSet.has(iso)) {
          activeDaySet.add(iso);
          if ((sessionsByDay.get(iso) ?? 0) === 0) {
            bumpSession(iso, 1);
          }
        }
      }
    }
  }

  // 5. Fallback for completed lessons without SM-2 timestamps (attribute to last_active_date if inside 7d window)
  const allCompletedUnits = new Set<string>([
    ...(curriculumProgress.completed_lessons ?? []),
    ...extraReviewedChapters,
  ]);
  const fallbackIso =
    methodoState.last_active_date && windowIsoSet.has(methodoState.last_active_date)
      ? methodoState.last_active_date
      : null;

  if (fallbackIso) {
    for (const unitId of allCompletedUnits) {
      if (!unitsWithTimestamp.has(unitId)) {
        activeDaySet.add(fallbackIso);
        ensureDaySet(fallbackIso).add(unitId);
      }
    }
  }

  // Build cumulative 7-day series
  const seenUnitsInWindow = new Set<string>();
  let runningActiveDays = 0;

  const days: DailyReviewPoint[] = windowDates.map((d) => {
    const iso = todayIsoLocal(d);
    const isActiveDay = activeDaySet.has(iso);
    if (isActiveDay) runningActiveDays += 1;

    const dayUnits = unitsByDay.get(iso);
    let newlyCompletedOnDay = 0;
    if (dayUnits) {
      for (const u of dayUnits) {
        if (!seenUnitsInWindow.has(u)) {
          seenUnitsInWindow.add(u);
          newlyCompletedOnDay += 1;
        }
      }
    }

    return {
      dateIso: iso,
      dayLabelAr: iso === todayIso ? 'اليوم' : ARABIC_WEEKDAYS[d.getDay()],
      shortDateLabel: formatDayMonth(d),
      isActiveDay,
      unitsOnDay: newlyCompletedOnDay,
      completedUnits: seenUnitsInWindow.size,
      activeDays: runningActiveDays,
      sessionsCount: sessionsByDay.get(iso) ?? 0,
    };
  });

  const activeDaysCount = runningActiveDays;
  const completedUnitsIn7Days = seenUnitsInWindow.size;
  const totalCompletedUnits = allCompletedUnits.size;
  const consistencyPct = Math.round((activeDaysCount / 7) * 100);
  const avgUnitsPerActiveDay =
    activeDaysCount > 0
      ? Number((completedUnitsIn7Days / activeDaysCount).toFixed(1))
      : 0;

  let insightAr: string;
  if (activeDaysCount === 0 && completedUnitsIn7Days === 0) {
    insightAr =
      'لم تسجّل مراجعات خلال آخر 7 أيام بعد — ابدأ بأول وحدة أو جلسة 15 دقيقة اليوم ليظهر تقدمك الأسبوعي هنا.';
  } else if (activeDaysCount >= 5 && completedUnitsIn7Days >= 2) {
    insightAr = `وتيرة ممتازة للبكالوريا! كنت نشطاً ${activeDaysCount} من 7 أيام وأكملت ${completedUnitsIn7Days} وحدات خلال الأسبوع.`;
  } else if (activeDaysCount >= 3 && completedUnitsIn7Days === 0) {
    insightAr = `انتظام جيد (${activeDaysCount} أيام نشطة)، لكنك لم تؤشّر أي وحدة كمكتملة هذا الأسبوع — راجع وحدة في «الدروس» وأشّرها كمراجعة!`;
  } else if (completedUnitsIn7Days > 0 && activeDaysCount <= 2) {
    insightAr = `أنجزت ${completedUnitsIn7Days} وحدة في ${activeDaysCount} يوم نشط — وزّع مراجعتك على 15 دقيقة يومياً لتقوية التثبيت المتباعد.`;
  } else {
    insightAr = `سجّلت ${activeDaysCount} أيام نشطة و${completedUnitsIn7Days} وحدات مكتملة خلال آخر 7 أيام — واصل الاستمرارية اليومية!`;
  }

  const maxAxisValue = Math.max(
    4,
    activeDaysCount,
    completedUnitsIn7Days,
  );

  return {
    days,
    summary: {
      activeDaysCount,
      completedUnitsIn7Days,
      totalCompletedUnits,
      consistencyPct,
      avgUnitsPerActiveDay,
      insightAr,
    },
    maxAxisValue,
  };
}
