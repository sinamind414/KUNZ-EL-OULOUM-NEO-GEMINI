// src/lib/dailyNotificationScheduler.ts
// Preferred daily notification time scheduler + Browser & Service Worker Push
// Notifications integration to remind the student when they haven't completed
// their daily 3-minute BAC SVT review yet.

import { todayIsoLocal } from './methodoEngine';

export const DAILY_NOTIFICATION_STORAGE_KEY = 'kunz_daily_notification_pref_v1';
export const ACTIVITY_PACE_STORAGE_KEY = 'kunz_activity_pace_log_v1';
export const DEFAULT_PREFERRED_TIME = '19:30';
export const DAILY_NOTIFICATION_TAG = 'kunz-daily-15min-reminder';
export const DAILY_NOTIFICATION_ICON = '/icons/icon-192.png';
export const ALL_WEEKDAYS: readonly number[] = [0, 1, 2, 3, 4, 5, 6];
export const SCHOOL_WEEKDAYS: readonly number[] = [0, 1, 2, 3, 4]; // Sunday -> Thursday in Algeria

export interface WeekdayOption {
  day: number; // 0 = Sunday .. 6 = Saturday
  shortAr: string;
  fullAr: string;
}

export const WEEKDAY_OPTIONS_AR: readonly WeekdayOption[] = [
  { day: 0, shortAr: 'أحد', fullAr: 'الأحد' },
  { day: 1, shortAr: 'إثنين', fullAr: 'الإثنين' },
  { day: 2, shortAr: 'ثلاثاء', fullAr: 'الثلاثاء' },
  { day: 3, shortAr: 'أربعاء', fullAr: 'الأربعاء' },
  { day: 4, shortAr: 'خميس', fullAr: 'الخميس' },
  { day: 5, shortAr: 'جمعة', fullAr: 'الجمعة' },
  { day: 6, shortAr: 'سبت', fullAr: 'السبت' },
];

export type BrowserNotificationPermission =
  | 'granted'
  | 'denied'
  | 'default'
  | 'unsupported';

export interface DailyNotificationPreference {
  enabled: boolean;
  /** Local 24h time string in "HH:MM" format (e.g. "19:30"). */
  preferredTime: string;
  /** When true, dynamically schedules the reminder based on the student's previous activity pace & habitual study window. */
  smartReminderEnabled?: boolean;
  /** Local ISO date ("YYYY-MM-DD") when the daily reminder was last sent. */
  lastNotifiedDate: string | null;
  /** Active weekdays (0=Sunday .. 6=Saturday). Defaults to all 7 days when omitted. */
  daysOfWeek?: number[];
  /** Play a gentle in-app alert chime alongside the browser notification. */
  soundEnabled?: boolean;
  /** Optional epoch ms timestamp when a temporary snooze expires. */
  snoozeUntilMs?: number | null;
}

export interface ActivityPaceSample {
  timestampMs: number;
  /** Local hour (0..23) when the student studied. */
  hour: number;
  /** Local minute (0..59). */
  minute: number;
  /** Local weekday (0=Sun..6=Sat). */
  weekday: number;
  source?: string;
}

export type SmartPaceProfile =
  | 'insufficient_data'
  | 'high_rhythm'
  | 'building_rhythm'
  | 'recovery_rhythm';

export interface SmartReminderRecommendation {
  recommendedTime: string;
  habitualTimeAr: string;
  habitualWindowAr: string;
  paceProfile: SmartPaceProfile;
  paceLabelAr: string;
  explanationAr: string;
  sampleCount: number;
}

export interface DailyTimePreset {
  time: string;
  labelAr: string;
  hintAr: string;
}

export const DAILY_TIME_PRESETS: readonly DailyTimePreset[] = [
  { time: '07:30', labelAr: '07:30', hintAr: 'صباحاً قبل الثانوية' },
  { time: '17:00', labelAr: '17:00', hintAr: 'بعد العودة مباشرة' },
  { time: '19:30', labelAr: '19:30', hintAr: 'مساءً · موصى به' },
  { time: '21:00', labelAr: '21:00', hintAr: 'ليلاً قبل النوم' },
];

/**
 * Validates and normalizes a time string into strict "HH:MM" (00:00..23:59).
 * Falls back to DEFAULT_PREFERRED_TIME if malformed.
 */
export function normalizePreferredTime(raw: unknown): string {
  if (typeof raw !== 'string') return DEFAULT_PREFERRED_TIME;
  const match = /^(\d{1,2}):(\d{2})$/.exec(raw.trim());
  if (!match) return DEFAULT_PREFERRED_TIME;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return DEFAULT_PREFERRED_TIME;
  }
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

/**
 * Normalizes a list of active weekdays (0..6), sorted & deduplicated.
 * Falls back to all 7 days if empty or invalid.
 */
export function normalizeDaysOfWeek(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [...ALL_WEEKDAYS];
  const unique = new Set<number>();
  for (const val of raw) {
    if (typeof val === 'number' && Number.isInteger(val) && val >= 0 && val <= 6) {
      unique.add(val);
    }
  }
  if (unique.size === 0) return [...ALL_WEEKDAYS];
  return Array.from(unique).sort((a, b) => a - b);
}

/**
 * Checks whether a given Date falls on a scheduled reminder weekday.
 */
export function isDayScheduled(
  daysOfWeek: number[] | undefined,
  date: Date = new Date(),
): boolean {
  const active = normalizeDaysOfWeek(daysOfWeek);
  return active.includes(date.getDay());
}

/**
 * Converts a valid "HH:MM" string to minutes since midnight (0..1439).
 */
export function parseTimeToMinutes(hhmm: string): number {
  const normalized = normalizePreferredTime(hhmm);
  const [h, m] = normalized.split(':').map(Number);
  return h * 60 + m;
}

/**
 * Returns default daily notification preferences.
 */
export function createDefaultNotificationPref(): DailyNotificationPreference {
  return {
    enabled: false,
    preferredTime: DEFAULT_PREFERRED_TIME,
    smartReminderEnabled: false,
    lastNotifiedDate: null,
    daysOfWeek: [...ALL_WEEKDAYS],
    soundEnabled: true,
    snoozeUntilMs: null,
  };
}

/**
 * Loads saved preferred notification settings from localStorage safely.
 */
export function loadDailyNotificationPref(): DailyNotificationPreference {
  const fallback = createDefaultNotificationPref();
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(DAILY_NOTIFICATION_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<DailyNotificationPreference>;
    return {
      enabled: Boolean(parsed.enabled),
      preferredTime: normalizePreferredTime(parsed.preferredTime),
      smartReminderEnabled: Boolean(parsed.smartReminderEnabled),
      lastNotifiedDate:
        typeof parsed.lastNotifiedDate === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(parsed.lastNotifiedDate)
          ? parsed.lastNotifiedDate
          : null,
      daysOfWeek: normalizeDaysOfWeek(parsed.daysOfWeek),
      soundEnabled: parsed.soundEnabled !== false,
      snoozeUntilMs:
        typeof parsed.snoozeUntilMs === 'number' &&
        Number.isFinite(parsed.snoozeUntilMs) &&
        parsed.snoozeUntilMs > 0
          ? parsed.snoozeUntilMs
          : null,
    };
  } catch {
    return fallback;
  }
}

/**
 * Persists daily notification settings safely to localStorage.
 */
export function saveDailyNotificationPref(
  pref: DailyNotificationPreference,
): DailyNotificationPreference {
  const clean: DailyNotificationPreference = {
    enabled: Boolean(pref.enabled),
    preferredTime: normalizePreferredTime(pref.preferredTime),
    smartReminderEnabled: Boolean(pref.smartReminderEnabled),
    lastNotifiedDate:
      typeof pref.lastNotifiedDate === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(pref.lastNotifiedDate)
        ? pref.lastNotifiedDate
        : null,
    daysOfWeek: normalizeDaysOfWeek(pref.daysOfWeek),
    soundEnabled: pref.soundEnabled !== false,
    snoozeUntilMs:
      typeof pref.snoozeUntilMs === 'number' &&
      Number.isFinite(pref.snoozeUntilMs) &&
      pref.snoozeUntilMs > 0
        ? pref.snoozeUntilMs
        : null,
  };
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(
        DAILY_NOTIFICATION_STORAGE_KEY,
        JSON.stringify(clean),
      );
    }
  } catch {
    // Ignore storage quota or private mode restrictions
  }
  return clean;
}

/**
 * Loads recent student study activity timestamps used by the Smart Reminder engine.
 * Supports both compact 10-digit `timestampSec` (persisted format) and legacy `timestampMs`.
 */
export function loadActivityPaceSamples(): ActivityPaceSample[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(ACTIVITY_PACE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const normalized: ActivityPaceSample[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const rawSec = (item as { timestampSec?: unknown }).timestampSec;
      const rawMs = (item as { timestampMs?: unknown }).timestampMs;
      const timestampMs =
        typeof rawSec === 'number' && Number.isFinite(rawSec)
          ? Math.round(rawSec) * 1000
          : typeof rawMs === 'number' && Number.isFinite(rawMs)
            ? rawMs
            : null;
      const hour = (item as { hour?: unknown }).hour;
      const minute = (item as { minute?: unknown }).minute;
      const weekday = (item as { weekday?: unknown }).weekday;
      const source = (item as { source?: unknown }).source;
      if (
        timestampMs !== null &&
        typeof hour === 'number' &&
        hour >= 0 &&
        hour <= 23 &&
        typeof minute === 'number' &&
        minute >= 0 &&
        minute <= 59 &&
        typeof weekday === 'number' &&
        weekday >= 0 &&
        weekday <= 6
      ) {
        normalized.push({
          timestampMs,
          hour,
          minute,
          weekday,
          source: typeof source === 'string' ? source : undefined,
        });
      }
    }
    return normalized.slice(-30);
  } catch {
    return [];
  }
}

/**
 * Serializes activity pace samples using 10-digit `timestampSec` so persisted
 * records remain compact and never resemble 13-19 digit payment numbers.
 */
export function serializeActivityPaceSamples(
  samples: readonly ActivityPaceSample[],
): string {
  return JSON.stringify(
    samples.slice(-30).map((s) => ({
      timestampSec: Math.floor(s.timestampMs / 1000),
      hour: s.hour,
      minute: s.minute,
      weekday: s.weekday,
      ...(s.source ? { source: s.source } : {}),
    })),
  );
}

/**
 * Records a new activity timestamp (deduplicated within 30 minutes) so the Smart
 * Reminder learns the student's real habitual revision window over time.
 */
export function recordActivityPaceSample(
  date: Date = new Date(),
  source = 'session',
): ActivityPaceSample[] {
  const existing = loadActivityPaceSamples();
  const ts = date.getTime();
  const last = existing[existing.length - 1];
  if (last && Math.abs(ts - last.timestampMs) < 30 * 60_000) {
    return existing;
  }
  const nextSample: ActivityPaceSample = {
    timestampMs: ts,
    hour: date.getHours(),
    minute: date.getMinutes(),
    weekday: date.getDay(),
    source,
  };
  const updated = [...existing, nextSample].slice(-30);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(
        ACTIVITY_PACE_STORAGE_KEY,
        serializeActivityPaceSamples(updated),
      );
    }
  } catch {
    // Ignore storage quota errors
  }
  return updated;
}

function formatMinutesToHhmm(totalMinutes: number): string {
  const wrapped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function classifyHabitualWindowAr(minutesOfDay: number): string {
  const wrapped = ((minutesOfDay % 1440) + 1440) % 1440;
  if (wrapped < 12 * 60) return 'الفترة الصباحية';
  if (wrapped < 16 * 60 + 30) return 'فترة الظهيرة';
  if (wrapped < 19 * 60) return 'فترة العودة من الثانوية';
  if (wrapped < 21 * 60 + 30) return 'الفترة المسائية';
  return 'فترة السهرة الليلية';
}

/**
 * Pure adaptive Smart Reminder engine:
 * Analyzes the student's previous study timestamps + streak/activity rhythm to compute
 * an optimal reminder time (15 min before their habitual study peak, clamped to 06:30..22:30
 * and rounded to the nearest 15 minutes).
 */
export function computeSmartReminderRecommendation(params: {
  samples: readonly ActivityPaceSample[];
  streakDays?: number;
  completedDaysCount?: number;
  fallbackTime?: string;
}): SmartReminderRecommendation {
  const streakDays = Math.max(0, params.streakDays ?? 0);
  const completedDaysCount = Math.max(0, params.completedDaysCount ?? 0);
  const samples = params.samples;

  // Cold-start fallback based on Algerian 3AS lycée rhythm when no activity history exists yet
  if (samples.length === 0) {
    const defaultSmartTime = streakDays >= 3 ? '17:00' : normalizePreferredTime(params.fallbackTime ?? '17:00');
    return {
      recommendedTime: defaultSmartTime,
      habitualTimeAr: defaultSmartTime,
      habitualWindowAr: classifyHabitualWindowAr(parseTimeToMinutes(defaultSmartTime)),
      paceProfile: 'insufficient_data',
      paceLabelAr: 'تكيّف تلقائي (جاهز للتعلّم من نشاطك)',
      explanationAr: `لم تُسجَّل جلسات كافية بعد — يبدأ التذكير الذكي بتوقيت العودة من الثانوية (${defaultSmartTime}) ويتعدّل تلقائياً فور إكمالك أولى جلسات تحدّي الـ 15 دقيقة.`,
      sampleCount: 0,
    };
  }

  // Circular mean of study times (handles late-night / midnight wrap cleanly)
  let sumSin = 0;
  let sumCos = 0;
  samples.forEach((sample, idx) => {
    // Weight more recent sessions slightly higher so schedule adapts smoothly to exam periods
    const weight = 1 + (idx / Math.max(1, samples.length)) * 0.6;
    const mins = sample.hour * 60 + sample.minute;
    const rad = (mins / 1440) * 2 * Math.PI;
    sumSin += Math.sin(rad) * weight;
    sumCos += Math.cos(rad) * weight;
  });

  let avgAngle = Math.atan2(sumSin, sumCos);
  if (avgAngle < 0) avgAngle += 2 * Math.PI;
  const avgMinutesRaw = (avgAngle / (2 * Math.PI)) * 1440;
  const habitualRounded = Math.round(avgMinutesRaw / 15) * 15;

  // Lead time before habitual peak depends on pace consistency:
  // - high rhythm (streak >= 5 or >= 6 sessions): crisp 15-min nudge right before their peak
  // - building rhythm: 20-min nudge rounded to 15-min grid (15 min)
  // - recovery rhythm (streak === 0 & completedDaysCount > 0): gentle 30-min earlier nudge so they don't miss the window
  let paceProfile: SmartPaceProfile = 'building_rhythm';
  let paceLabelAr = 'وتيرة قيد التثبيت';
  let leadMinutes = 15;

  if (streakDays >= 5 || (streakDays >= 3 && samples.length >= 4)) {
    paceProfile = 'high_rhythm';
    paceLabelAr = 'وتيرة منتظمة وقوية';
    leadMinutes = 15;
  } else if (streakDays === 0 && (completedDaysCount > 0 || samples.length >= 2)) {
    paceProfile = 'recovery_rhythm';
    paceLabelAr = 'وتيرة استرجاع هادئ';
    leadMinutes = 30;
  }

  // Clamp recommended time into realistic Algerian student waking hours (06:30 .. 22:30)
  const rawTarget = habitualRounded - leadMinutes;
  const clampedTarget = Math.max(6 * 60 + 30, Math.min(22 * 60 + 30, rawTarget));
  const recommendedTime = formatMinutesToHhmm(Math.round(clampedTarget / 15) * 15);
  const habitualTimeAr = formatMinutesToHhmm(habitualRounded);
  const habitualWindowAr = classifyHabitualWindowAr(habitualRounded);

  const sessionsLabel =
    samples.length === 1
      ? 'جلسة واحدة سابقة'
      : samples.length === 2
        ? 'جلستين سابقتين'
        : samples.length <= 10
          ? `${samples.length} جلسات سابقة`
          : `${samples.length} جلسة سابقة`;

  const explanationAr =
    paceProfile === 'recovery_rhythm'
      ? `استناداً إلى ${sessionsLabel} (${habitualWindowAr} حول ${habitualTimeAr})، يضبط التذكير الذكي إشعار تحدّي الـ 15 دقيقة أبكر بـ 30 د (${recommendedTime}) لمساعدتك على استرجاع سلسلتك دون ضغط.`
      : `استناداً إلى ${sessionsLabel}، ذروة نشاطك المعتادة في ${habitualWindowAr} حول ${habitualTimeAr} — يُرسل إشعار تحدّي الـ 15 دقيقة على ${recommendedTime} (قبل 15 د من وقتك المعتاد).`;

  return {
    recommendedTime,
    habitualTimeAr,
    habitualWindowAr,
    paceProfile,
    paceLabelAr,
    explanationAr,
    sampleCount: samples.length,
  };
}

/**
 * Resolves the effective daily reminder time ("HH:MM"), using the adaptive Smart
 * Reminder time when enabled, or the student's manual preferred time otherwise.
 */
export function getEffectiveNotificationTime(
  pref: DailyNotificationPreference,
  recommendation?: SmartReminderRecommendation | null,
): string {
  if (pref.smartReminderEnabled && recommendation?.recommendedTime) {
    return normalizePreferredTime(recommendation.recommendedTime);
  }
  return normalizePreferredTime(pref.preferredTime);
}

/**
 * Creates a snoozed preference that re-triggers after `minutes` minutes.
 */
export function snoozeDailyNotification(
  pref: DailyNotificationPreference,
  minutes = 15,
  nowMs: number = Date.now(),
): DailyNotificationPreference {
  const safeMinutes = Math.max(1, Math.min(180, Math.round(minutes)));
  return {
    ...pref,
    enabled: true,
    snoozeUntilMs: nowMs + safeMinutes * 60_000,
  };
}

/**
 * Checks whether the student has already completed today's 3-minute review.
 */
export function hasCompletedDaily3MinReview(
  lastActiveDate: string | null,
  todayIso: string = todayIsoLocal(),
): boolean {
  return Boolean(lastActiveDate && lastActiveDate === todayIso);
}

/**
 * Pure scheduler predicate: returns true if a daily reminder should fire now.
 * Fires at most once per calendar day (or once after an explicit snooze), only
 * when enabled, on scheduled weekdays, after the user's preferred time, and
 * ONLY if today's 3-minute review has NOT been done yet.
 */
export function shouldTriggerDailyNotification(params: {
  pref: DailyNotificationPreference;
  lastActiveDate: string | null;
  now?: Date;
  effectiveTimeOverride?: string;
}): boolean {
  const { pref, lastActiveDate } = params;
  if (!pref.enabled) return false;

  const now = params.now ?? new Date();
  const todayIso = todayIsoLocal(now);

  // Student already completed today's 15-minute challenge — no need to disturb!
  if (hasCompletedDaily3MinReview(lastActiveDate, todayIso)) {
    return false;
  }

  // Handle explicit user snooze (fires once when snooze expires)
  if (typeof pref.snoozeUntilMs === 'number' && Number.isFinite(pref.snoozeUntilMs)) {
    return now.getTime() >= pref.snoozeUntilMs;
  }

  // Only fire on scheduled weekdays
  if (!isDayScheduled(pref.daysOfWeek, now)) {
    return false;
  }

  // Already notified today
  if (pref.lastNotifiedDate === todayIso) {
    return false;
  }

  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const targetMinutes = parseTimeToMinutes(
    params.effectiveTimeOverride ?? pref.preferredTime,
  );
  return nowMinutes >= targetMinutes;
}

/**
 * Computes milliseconds remaining until the next preferred notification time.
 * Respects optional `daysOfWeek` and `snoozeUntilMs` when provided.
 */
export function getMsUntilNextPreferredTime(
  preferredTime: string,
  now: Date = new Date(),
  daysOfWeek?: number[],
  snoozeUntilMs?: number | null,
): number {
  if (
    typeof snoozeUntilMs === 'number' &&
    Number.isFinite(snoozeUntilMs) &&
    snoozeUntilMs > now.getTime()
  ) {
    return Math.max(1000, snoozeUntilMs - now.getTime());
  }

  const normalized = normalizePreferredTime(preferredTime);
  const [hours, minutes] = normalized.split(':').map(Number);
  const activeDays = normalizeDaysOfWeek(daysOfWeek);

  for (let offset = 0; offset <= 7; offset++) {
    const candidate = new Date(now.getTime());
    candidate.setDate(candidate.getDate() + offset);
    candidate.setHours(hours, minutes, 0, 0);
    if (
      candidate.getTime() > now.getTime() &&
      activeDays.includes(candidate.getDay())
    ) {
      return Math.max(1000, candidate.getTime() - now.getTime());
    }
  }

  const fallback = new Date(now.getTime());
  fallback.setDate(fallback.getDate() + 1);
  fallback.setHours(hours, minutes, 0, 0);
  return Math.max(1000, fallback.getTime() - now.getTime());
}

/**
 * Formats a concise Arabic status line describing when the next daily reminder
 * will trigger relative to the student's current progress today.
 */
export function formatNextReminderStatusAr(params: {
  preferredTime: string;
  completedToday: boolean;
  daysOfWeek?: number[];
  snoozeUntilMs?: number | null;
  now?: Date;
}): string {
  const time = normalizePreferredTime(params.preferredTime);
  const now = params.now ?? new Date();

  if (params.completedToday) {
    return `أنجزت تحدّي الـ 15 دقيقة اليوم! التذكير القادم غداً على الساعة ${time}`;
  }

  if (
    typeof params.snoozeUntilMs === 'number' &&
    Number.isFinite(params.snoozeUntilMs) &&
    params.snoozeUntilMs > now.getTime()
  ) {
    const minsLeft = Math.max(1, Math.ceil((params.snoozeUntilMs - now.getTime()) / 60_000));
    return `تم تأجيل التذكير مؤقتاً — سيصلك بعد ${minsLeft} دقيقة`;
  }

  if (!isDayScheduled(params.daysOfWeek, now)) {
    const nextMs = getMsUntilNextPreferredTime(time, now, params.daysOfWeek);
    const nextDate = new Date(now.getTime() + nextMs);
    const dayLabel =
      WEEKDAY_OPTIONS_AR.find((d) => d.day === nextDate.getDay())?.fullAr ?? 'اليوم القادم';
    return `اليوم خارج أيام التذكير — الموعد القادم يوم ${dayLabel} على الساعة ${time}`;
  }

  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const targetMinutes = parseTimeToMinutes(time);
  const diffMinutes = targetMinutes - nowMinutes;

  if (diffMinutes <= 0) {
    return `حان وقت التذكير اليومي (${time}) — لم تكمل تحدّي الـ 15 دقيقة اليوم بعد`;
  }

  const hrs = Math.floor(diffMinutes / 60);
  const mins = diffMinutes % 60;
  if (hrs === 0) {
    return `التذكير القادم اليوم على ${time} (بعد ${mins} دقيقة)`;
  }
  if (mins === 0) {
    return `التذكير القادم اليوم على ${time} (بعد ${hrs} ساعة)`;
  }
  return `التذكير القادم اليوم على ${time} (بعد ${hrs} سا و ${mins} د)`;
}

export type SmartReminderStateKind =
  | 'disabled'
  | 'completed_today'
  | 'snoozed'
  | 'not_scheduled_today'
  | 'upcoming'
  | 'overdue';

export type OverdueUrgency = 'due_now' | 'late' | 'very_late';

export interface SmartReminderHomeStatus {
  state: SmartReminderStateKind;
  preferredTime: string;
  isOverdue: boolean;
  overdueMinutes: number;
  minutesUntilNext: number;
  urgency?: OverdueUrgency;
  delayBadgeAr?: string;
  headlineAr: string;
  subtextAr: string;
}

/**
 * Formats an overdue duration in minutes into concise, natural Arabic.
 */
export function formatOverdueDurationAr(overdueMinutes: number): string {
  const safe = Math.max(0, Math.floor(overdueMinutes));
  if (safe < 1) return 'حان الموعد الآن';
  if (safe < 60) {
    if (safe === 1) return 'دقيقة واحدة';
    if (safe === 2) return 'دقيقتين';
    if (safe <= 10) return `${safe} دقائق`;
    return `${safe} دقيقة`;
  }
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  const hoursPart =
    hours === 1
      ? 'ساعة'
      : hours === 2
        ? 'ساعتين'
        : hours <= 10
          ? `${hours} ساعات`
          : `${hours} ساعة`;
  if (mins === 0) return hoursPart;
  const minsPart = mins <= 10 ? `${mins} د` : `${mins} د`;
  return `${hoursPart} و ${minsPart}`;
}

/**
 * Pure evaluator for the Home screen Smart Reminder bar and Overdue Alert banner.
 * Determines whether the student is on time, upcoming, snoozed, done for today,
 * or late past their preferred daily revision time.
 */
export function evaluateSmartReminderStatus(params: {
  pref: DailyNotificationPreference;
  lastActiveDate: string | null;
  streakDays?: number;
  now?: Date;
  effectiveTimeOverride?: string;
}): SmartReminderHomeStatus {
  const { pref, lastActiveDate, streakDays = 0 } = params;
  const now = params.now ?? new Date();
  const time = normalizePreferredTime(
    params.effectiveTimeOverride ?? pref.preferredTime,
  );
  const todayIso = todayIsoLocal(now);

  if (!pref.enabled) {
    return {
      state: 'disabled',
      preferredTime: time,
      isOverdue: false,
      overdueMinutes: 0,
      minutesUntilNext: 0,
      headlineAr: 'تنبيهات تحدّي الـ 15 دقيقة',
      subtextAr: 'اختر وقتك المفضل أو فعّل التذكير الذكي حسب وتيرة نشاطك',
    };
  }

  if (hasCompletedDaily3MinReview(lastActiveDate, todayIso)) {
    return {
      state: 'completed_today',
      preferredTime: time,
      isOverdue: false,
      overdueMinutes: 0,
      minutesUntilNext: Math.ceil(
        getMsUntilNextPreferredTime(time, now, pref.daysOfWeek) / 60_000,
      ),
      headlineAr: 'أنجزت تحدّي الـ 15 دقيقة اليوم!',
      subtextAr: pref.smartReminderEnabled
        ? `التذكير الذكي القادم على الساعة ${time} (حسب وتيرة نشاطك)`
        : `تذكيرك القادم على الساعة ${time}`,
    };
  }

  if (
    typeof pref.snoozeUntilMs === 'number' &&
    Number.isFinite(pref.snoozeUntilMs) &&
    pref.snoozeUntilMs > now.getTime()
  ) {
    const minsLeft = Math.max(
      1,
      Math.ceil((pref.snoozeUntilMs - now.getTime()) / 60_000),
    );
    return {
      state: 'snoozed',
      preferredTime: time,
      isOverdue: false,
      overdueMinutes: 0,
      minutesUntilNext: minsLeft,
      headlineAr: `التذكير مؤجّل مؤقتاً (${time})`,
      subtextAr: `سننبّهك مجدداً بعد ${minsLeft} دقيقة`,
    };
  }

  if (!isDayScheduled(pref.daysOfWeek, now)) {
    const nextMs = getMsUntilNextPreferredTime(time, now, pref.daysOfWeek);
    const nextDate = new Date(now.getTime() + nextMs);
    const dayLabel =
      WEEKDAY_OPTIONS_AR.find((d) => d.day === nextDate.getDay())?.fullAr ??
      'اليوم القادم';
    return {
      state: 'not_scheduled_today',
      preferredTime: time,
      isOverdue: false,
      overdueMinutes: 0,
      minutesUntilNext: Math.ceil(nextMs / 60_000),
      headlineAr: 'اليوم خارج جدول التذكير',
      subtextAr: `موعدك القادم يوم ${dayLabel} على الساعة ${time}`,
    };
  }

  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const targetMinutes = parseTimeToMinutes(time);
  const diffMinutes = targetMinutes - nowMinutes;

  if (diffMinutes > 0) {
    const hrs = Math.floor(diffMinutes / 60);
    const mins = diffMinutes % 60;
    const waitText =
      hrs === 0
        ? `بعد ${mins} دقيقة`
        : mins === 0
          ? `بعد ${hrs} ساعة`
          : `بعد ${hrs} سا و ${mins} د`;
    return {
      state: 'upcoming',
      preferredTime: time,
      isOverdue: false,
      overdueMinutes: 0,
      minutesUntilNext: diffMinutes,
      headlineAr: `موعد تحدّي الـ 15 دقيقة: ${time}`,
      subtextAr: pref.smartReminderEnabled
        ? `تذكير ذكي (حسب وتيرتك) · يبدأ ${waitText}`
        : `التنبيه اليومي مفعّل · يبدأ ${waitText}`,
    };
  }

  const overdueMinutes = Math.max(0, -diffMinutes);
  const urgency: OverdueUrgency =
    overdueMinutes < 15
      ? 'due_now'
      : overdueMinutes < 120
        ? 'late'
        : 'very_late';

  const durationText = formatOverdueDurationAr(overdueMinutes);
  const delayBadgeAr =
    overdueMinutes < 1 ? 'حان الموعد الآن' : `متأخر بـ ${durationText}`;

  const headlineAr =
    overdueMinutes < 5
      ? `حان موعد تحدّي الـ 15 دقيقة (${time})!`
      : `تأخرت عن موعد تحدّي الـ 15 دقيقة (${time}) بـ ${durationText}`;

  const subtextAr =
    streakDays > 0
      ? `لم تنجز تحدّي اليوم بعد — 15 دقيقة نشطة الآن تحمي سلسلتك (${streakDays} يوم متواصل).`
      : 'لا بأس بالتأخر — جلسة تحدّي الـ 15 دقيقة الآن تعيدك فوراً لمسار الباك.';

  return {
    state: 'overdue',
    preferredTime: time,
    isOverdue: true,
    overdueMinutes,
    minutesUntilNext: 0,
    urgency,
    delayBadgeAr,
    headlineAr,
    subtextAr,
  };
}

/**
 * Builds the title and Arabic body for the Browser Notification reminding the
 * student to complete their daily 15-minute BAC SVT active challenge.
 */
export function buildDailyReviewNotificationContent(params: {
  currentDay: number;
  dayTitleAr: string;
  streakDays: number;
  isTest?: boolean;
  isSmartMode?: boolean;
}): { title: string; body: string; tag: string; icon: string } {
  const safeDay = Math.max(1, Math.min(100, params.currentDay));
  if (params.isTest) {
    return {
      title: 'كوتش سينا · إشعار تجريبي لتحدّي الـ 15 دقيقة',
      body: params.isSmartMode
        ? `ممتاز! التذكير الذكي مفعّل ويعمل حسب وتيرة نشاطك السابقة لتحدّي اليوم ${safeDay} (${params.dayTitleAr}).`
        : `ممتاز! إشعارات المتصفح تعمل بنجاح. سننبّهك يومياً لتحدّي الـ 15 دقيقة — اليوم ${safeDay} (${params.dayTitleAr}).`,
      tag: `${DAILY_NOTIFICATION_TAG}-test`,
      icon: DAILY_NOTIFICATION_ICON,
    };
  }

  const streakSuffix =
    params.streakDays > 0
      ? ` حافظ على سلسلتك (${params.streakDays} يوم متواصل)!`
      : ' ابدأ سلسلتك نحو العلامة الكاملة في البكالوريا!';

  return {
    title: params.isSmartMode
      ? 'كوتش سينا · تذكير ذكي لتحدّي الـ 15 دقيقة!'
      : 'كوتش سينا · حان وقت تحدّي الـ 15 دقيقة!',
    body: `لم تكمل تحدّي الـ 15 دقيقة اليوم بعد — اليوم ${safeDay}: «${params.dayTitleAr}» في انتظارك.${streakSuffix}`,
    tag: DAILY_NOTIFICATION_TAG,
    icon: DAILY_NOTIFICATION_ICON,
  };
}

/**
 * Safely reads the current Browser Notifications API permission state.
 */
export function getBrowserNotificationPermission(): BrowserNotificationPermission {
  if (typeof window === 'undefined' || typeof window.Notification === 'undefined') {
    return 'unsupported';
  }
  const perm = window.Notification.permission;
  if (perm === 'granted' || perm === 'denied' || perm === 'default') {
    return perm;
  }
  return 'unsupported';
}

/**
 * Detects whether an active Service Worker is available for Push / OS notifications
 * (required on Android Chrome & installed PWAs where `new Notification()` throws).
 */
export function supportsServiceWorkerNotifications(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    'serviceWorker' in navigator &&
    typeof window !== 'undefined' &&
    typeof window.Notification !== 'undefined'
  );
}

/**
 * Safely prompts the user for Browser Notifications API permission.
 */
export async function requestBrowserNotificationPermission(): Promise<BrowserNotificationPermission> {
  if (typeof window === 'undefined' || typeof window.Notification === 'undefined') {
    return 'unsupported';
  }
  try {
    const result = await window.Notification.requestPermission();
    if (result === 'granted' || result === 'denied' || result === 'default') {
      return result;
    }
    return 'unsupported';
  } catch {
    return getBrowserNotificationPermission();
  }
}

export interface NotificationDispatchResult {
  sent: boolean;
  reason: 'sent' | 'unsupported' | 'denied' | 'default' | 'error';
  channel?: 'service_worker' | 'window' | 'none';
}

/**
 * Synchronous Window Notification dispatcher (kept for compatibility and desktop fallback).
 */
export function dispatchDailyReviewNotification(params: {
  title: string;
  body: string;
  tag?: string;
  icon?: string;
  onClick?: () => void;
  NotificationCtor?: typeof Notification;
}): NotificationDispatchResult {
  const Ctor =
    params.NotificationCtor ??
    (typeof window !== 'undefined' ? window.Notification : undefined);

  if (typeof Ctor === 'undefined') {
    return { sent: false, reason: 'unsupported', channel: 'none' };
  }
  if (Ctor.permission !== 'granted') {
    const reason = Ctor.permission === 'denied' ? 'denied' : 'default';
    return { sent: false, reason, channel: 'none' };
  }

  try {
    const notif = new Ctor(params.title, {
      body: params.body,
      icon: params.icon ?? DAILY_NOTIFICATION_ICON,
      tag: params.tag ?? DAILY_NOTIFICATION_TAG,
      dir: 'rtl',
      lang: 'ar',
    });
    notif.onclick = () => {
      if (typeof window !== 'undefined' && typeof window.focus === 'function') {
        window.focus();
      }
      notif.close();
      params.onClick?.();
    };
    return { sent: true, reason: 'sent', channel: 'window' };
  } catch {
    return { sent: false, reason: 'error', channel: 'none' };
  }
}

/**
 * Asynchronous Push / OS Notification dispatcher:
 * 1) Prefers `ServiceWorkerRegistration.showNotification(...)` so notifications
 *    work natively on Android Chrome, iOS Home-Screen PWA, and Desktop browsers.
 * 2) Falls back cleanly to `new Notification(...)` when no SW registration is active.
 */
export async function dispatchDailyReviewNotificationAsync(params: {
  title: string;
  body: string;
  tag?: string;
  icon?: string;
  url?: string;
  onClick?: () => void;
  NotificationCtor?: typeof Notification;
  serviceWorkerRegistration?: Pick<ServiceWorkerRegistration, 'showNotification'> | null;
}): Promise<NotificationDispatchResult> {
  const Ctor =
    params.NotificationCtor ??
    (typeof window !== 'undefined' ? window.Notification : undefined);

  if (typeof Ctor === 'undefined') {
    return { sent: false, reason: 'unsupported', channel: 'none' };
  }
  if (Ctor.permission !== 'granted') {
    const reason = Ctor.permission === 'denied' ? 'denied' : 'default';
    return { sent: false, reason, channel: 'none' };
  }

  // 1. Try Service Worker showNotification first (works on mobile Android & installed PWAs)
  let swReg = params.serviceWorkerRegistration ?? null;
  if (
    !swReg &&
    typeof navigator !== 'undefined' &&
    'serviceWorker' in navigator
  ) {
    try {
      const existing = await navigator.serviceWorker.getRegistration();
      if (existing && typeof existing.showNotification === 'function') {
        swReg = existing;
      }
    } catch {
      swReg = null;
    }
  }

  if (swReg && typeof swReg.showNotification === 'function') {
    try {
      await swReg.showNotification(params.title, {
        body: params.body,
        icon: params.icon ?? DAILY_NOTIFICATION_ICON,
        badge: DAILY_NOTIFICATION_ICON,
        tag: params.tag ?? DAILY_NOTIFICATION_TAG,
        dir: 'rtl',
        lang: 'ar',
        data: { url: params.url ?? '/?dailyReview=1' },
      });
      return { sent: true, reason: 'sent', channel: 'service_worker' };
    } catch {
      // Fall through to Window Notification constructor
    }
  }

  // 2. Fallback to standard Window Notification API
  return dispatchDailyReviewNotification({
    title: params.title,
    body: params.body,
    tag: params.tag,
    icon: params.icon,
    onClick: params.onClick,
    NotificationCtor: Ctor,
  });
}
