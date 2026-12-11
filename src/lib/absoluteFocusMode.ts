// src/lib/absoluteFocusMode.ts
// Pure state, persistence, and contextual labeling engine for
// "وضع التركيز المطلق" (Absolute Focus Mode):
// Hides all non-essential chrome (navigation bars, breadcrumbs, floating widgets,
// external links, secondary switchers) leaving ONLY the active study card.

import type { AppRubrique } from './curriculumEngine';
import type { FlowStep } from './guidedFlow';

export const ABSOLUTE_FOCUS_STORAGE_KEY = 'kunz_absolute_focus_v1';

export interface AbsoluteFocusState {
  enabled: boolean;
}

export const DEFAULT_ABSOLUTE_FOCUS_STATE: AbsoluteFocusState = {
  enabled: false,
};

export function toggleAbsoluteFocus(state: AbsoluteFocusState): AbsoluteFocusState {
  return { enabled: !state.enabled };
}

export function setAbsoluteFocus(
  _state: AbsoluteFocusState,
  enabled: boolean,
): AbsoluteFocusState {
  return { enabled: Boolean(enabled) };
}

export function getAbsoluteFocusLabelAr(
  rubrique: AppRubrique,
  flowStep: FlowStep,
): string {
  if (flowStep === 'level') return 'اختيار الشعبة والمستوى';
  if (flowStep === 'rubrique') return 'بطاقة مهمة اليوم';
  if (flowStep === 'domain') return 'اختيار الوحدة الدراسية';
  switch (rubrique) {
    case 'lessons':
      return 'بطاقة الدرس النشطة';
    case 'taalam':
      return 'بطاقة التعلّم النشطة';
    case 'manhadjiya':
      return 'بطاقة المنهجية النشطة';
    case 'takadoumi':
      return 'لوحة التقدّم المركّزة';
  }
}

export function loadAbsoluteFocusState(): AbsoluteFocusState {
  if (typeof window === 'undefined') return { ...DEFAULT_ABSOLUTE_FOCUS_STATE };
  try {
    const raw = window.localStorage.getItem(ABSOLUTE_FOCUS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_ABSOLUTE_FOCUS_STATE };
    const parsed = JSON.parse(raw) as Partial<AbsoluteFocusState>;
    return { enabled: Boolean(parsed.enabled) };
  } catch {
    return { ...DEFAULT_ABSOLUTE_FOCUS_STATE };
  }
}

export function saveAbsoluteFocusState(state: AbsoluteFocusState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ABSOLUTE_FOCUS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}
