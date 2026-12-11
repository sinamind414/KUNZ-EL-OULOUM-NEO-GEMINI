// src/lib/inactivityReminder.ts
// LocalStorage-backed 24-hour inactivity notification service for Capitaine Kunz's
// 3-minute daily BAC SVT methodology challenge.

export const INACTIVITY_STORAGE_KEY = 'kunz_inactivity_reminder_v1';
export const INACTIVITY_THRESHOLD_MS = 24 * 60 * 60 * 1000; // 24 hours
export const REMINDER_COOLDOWN_MS = 12 * 60 * 60 * 1000; // 12 hours after dismiss

export interface InactivityReminderState {
  last_activity_at: number;
  last_reminded_at: number | null;
}

/**
 * Pure check: returns true when the student has been inactive for >= 24 hours
 * and has not already been reminded within the cooldown window.
 */
export function isInactiveFor24Hours(
  state: InactivityReminderState | null,
  nowMs: number,
  thresholdMs: number = INACTIVITY_THRESHOLD_MS,
  cooldownMs: number = REMINDER_COOLDOWN_MS,
): boolean {
  if (!state || !Number.isFinite(state.last_activity_at)) {
    return false;
  }
  const elapsed = nowMs - state.last_activity_at;
  if (elapsed < thresholdMs) {
    return false;
  }
  if (
    state.last_reminded_at !== null &&
    Number.isFinite(state.last_reminded_at) &&
    nowMs - state.last_reminded_at < cooldownMs
  ) {
    return false;
  }
  return true;
}

/**
 * Computes whole hours elapsed since last recorded activity.
 */
export function getHoursInactive(lastActivityAt: number, nowMs: number): number {
  if (!Number.isFinite(lastActivityAt)) return 0;
  return Math.max(0, Math.floor((nowMs - lastActivityAt) / (60 * 60 * 1000)));
}

/**
 * Builds a warm, motivating Algerian Darija reminder inviting the student back
 * for their 3-minute daily Capitaine Kunz challenge.
 */
export function buildInactivityReminderMessage(
  hoursInactive: number,
  currentDay: number,
  dayTitleAr: string,
): string {
  const safeDay = Math.max(1, Math.min(100, currentDay));
  if (hoursInactive >= 48) {
    return `توحّشناك يا بطل! فاتت ${hoursInactive} ساعة بلا تدريب — 3 دقايق برك مع كوتش سينا في تحدّي اليوم ${safeDay} (${dayTitleAr}) ترجّعلك السلسلة للباك!`;
  }
  return `وينك يا بطل؟ فاتت أكثر من 24 ساعة — 3 دقايق برك مع كوتش سينا في تحدّي اليوم ${safeDay} (${dayTitleAr}) وتحافظ على فورمتك للباك!`;
}

/**
 * Loads the persisted inactivity tracker from localStorage safely.
 */
export function loadInactivityState(): InactivityReminderState | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(INACTIVITY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<InactivityReminderState>;
    if (typeof parsed.last_activity_at !== 'number' || !Number.isFinite(parsed.last_activity_at)) {
      return null;
    }
    return {
      last_activity_at: parsed.last_activity_at,
      last_reminded_at:
        typeof parsed.last_reminded_at === 'number' && Number.isFinite(parsed.last_reminded_at)
          ? parsed.last_reminded_at
          : null,
    };
  } catch {
    return null;
  }
}

/**
 * Persists the inactivity state safely to localStorage.
 */
export function saveInactivityState(state: InactivityReminderState): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(INACTIVITY_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

/**
 * Records fresh student activity and clears any pending reminder cooldown.
 */
export function recordUserActivity(nowMs: number = Date.now()): InactivityReminderState {
  const next: InactivityReminderState = {
    last_activity_at: nowMs,
    last_reminded_at: null,
  };
  saveInactivityState(next);
  return next;
}

/**
 * Marks that the 24-hour reminder was shown/dismissed so it respects the cooldown window.
 */
export function markReminderShown(nowMs: number = Date.now()): InactivityReminderState {
  const prev = loadInactivityState();
  const next: InactivityReminderState = {
    last_activity_at: prev?.last_activity_at ?? nowMs,
    last_reminded_at: nowMs,
  };
  saveInactivityState(next);
  return next;
}
