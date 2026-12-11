// src/lib/nightOwlFocus.ts
// Pure state & persistence engine for "Night Owl" Focus Mode:
// Dims the entire screen except the active knowledge card to reduce eye strain
// during late-night Algerian BAC SVT revision sessions.

import type { AppRubrique } from './curriculumEngine';
import type { FlowStep } from './guidedFlow';

export type NightOwlWarmth = 'oled' | 'amber';

export interface NightOwlState {
  enabled: boolean;
  warmth: NightOwlWarmth;
  /** Blackout curtain opacity (0.86 soft · 0.92 deep · 0.97 pitch black). */
  dimLevel: number;
  /** Optional hour threshold (24h local time) for gentle late-night suggestion. */
  autoSuggestAfterHour: number;
  /** YYYY-MM-DD local date when user dismissed the late-night suggestion. */
  dismissedSuggestionDate: string | null;
}

export const NIGHT_OWL_STORAGE_KEY = 'kunz_night_owl_focus_v1';

export const NIGHT_OWL_DIM_PRESETS = [0.86, 0.92, 0.97] as const;

export const DEFAULT_NIGHT_OWL_STATE: NightOwlState = {
  enabled: false,
  warmth: 'amber',
  dimLevel: 0.92,
  autoSuggestAfterHour: 22,
  dismissedSuggestionDate: null,
};

export function formatLocalDateIso(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Returns true during late-night study hours (default 22:00..04:59 local time).
 */
export function isLateNightHour(hour: number, thresholdHour = 22): boolean {
  const normalized = ((Math.floor(hour) % 24) + 24) % 24;
  return normalized >= thresholdHour || normalized < 5;
}

/**
 * Returns true when we should gently offer Night Owl mode without nagging.
 */
export function shouldShowNightOwlSuggestion(
  state: NightOwlState,
  now = new Date(),
): boolean {
  if (state.enabled) return false;
  if (!isLateNightHour(now.getHours(), state.autoSuggestAfterHour)) return false;
  const today = formatLocalDateIso(now);
  return state.dismissedSuggestionDate !== today;
}

export function toggleNightOwl(state: NightOwlState): NightOwlState {
  return {
    ...state,
    enabled: !state.enabled,
  };
}

export function setNightOwlEnabled(
  state: NightOwlState,
  enabled: boolean,
): NightOwlState {
  return {
    ...state,
    enabled,
  };
}

export function setNightOwlWarmth(
  state: NightOwlState,
  warmth: NightOwlWarmth,
): NightOwlState {
  return {
    ...state,
    warmth,
  };
}

export function toggleNightOwlWarmth(state: NightOwlState): NightOwlState {
  return {
    ...state,
    warmth: state.warmth === 'amber' ? 'oled' : 'amber',
  };
}

/**
 * Cycles blackout curtain intensity cleanly through 86% -> 92% -> 97% -> 86%.
 */
export function cycleNightOwlDimLevel(state: NightOwlState): NightOwlState {
  const idx = NIGHT_OWL_DIM_PRESETS.findIndex(
    (preset) => Math.abs(preset - state.dimLevel) < 0.015,
  );
  const nextPreset =
    NIGHT_OWL_DIM_PRESETS[(idx + 1) % NIGHT_OWL_DIM_PRESETS.length];
  return {
    ...state,
    dimLevel: nextPreset,
  };
}

export function dismissNightOwlSuggestionToday(
  state: NightOwlState,
  now = new Date(),
): NightOwlState {
  return {
    ...state,
    dismissedSuggestionDate: formatLocalDateIso(now),
  };
}

export function formatDimPercentLabelAr(dimLevel: number): string {
  const pct = Math.round(Math.min(0.99, Math.max(0.7, dimLevel)) * 100);
  return `تعتيم ${pct}%`;
}

export function getNightOwlSpotlightLabelAr(
  rubrique: AppRubrique,
  flowStep: FlowStep,
): string {
  if (flowStep === 'level') return 'اختيار المستوى';
  if (flowStep === 'rubrique') return 'مهمة اليوم المركّزة';
  if (flowStep === 'domain') return 'اختيار الوحدة';
  switch (rubrique) {
    case 'lessons':
      return 'بطاقة الدرس النشطة';
    case 'taalam':
      return 'بطاقة التعلّم النشطة';
    case 'manhadjiya':
      return 'بطاقة المنهجية النشطة';
    case 'takadoumi':
      return 'لوحة تقدّمك النشطة';
  }
}

export function loadNightOwlState(): NightOwlState {
  if (typeof window === 'undefined') return { ...DEFAULT_NIGHT_OWL_STATE };
  try {
    const raw = window.localStorage.getItem(NIGHT_OWL_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_NIGHT_OWL_STATE };
    const parsed = JSON.parse(raw) as Partial<NightOwlState>;
    const warmth: NightOwlWarmth = parsed.warmth === 'oled' ? 'oled' : 'amber';
    const dimLevel =
      typeof parsed.dimLevel === 'number' &&
      parsed.dimLevel >= 0.75 &&
      parsed.dimLevel <= 0.98
        ? parsed.dimLevel
        : DEFAULT_NIGHT_OWL_STATE.dimLevel;
    return {
      enabled: Boolean(parsed.enabled),
      warmth,
      dimLevel,
      autoSuggestAfterHour: DEFAULT_NIGHT_OWL_STATE.autoSuggestAfterHour,
      dismissedSuggestionDate:
        typeof parsed.dismissedSuggestionDate === 'string'
          ? parsed.dismissedSuggestionDate
          : null,
    };
  } catch {
    return { ...DEFAULT_NIGHT_OWL_STATE };
  }
}

export function saveNightOwlState(state: NightOwlState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(NIGHT_OWL_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore private-mode / quota storage errors
  }
}
