// src/lib/guidedFlow.ts
// Pure state machine and level-filtering logic for the 4-Screen Mechanical Guided Flow:
// Screen 1: Level Selection -> Screen 2: Rubrique Selection -> Screen 3: Domain/Axis Selection -> Screen 4: Focused Exercise/Lesson.

import type { AppRubrique, UnitId } from './curriculumEngine';
import type { DomainId, ProgramChapterId } from '../data/nationalProgramData';

export type StudentLevelId = '3as_se' | '3as_math';

export type FlowStep = 'level' | 'rubrique' | 'domain' | 'workspace';

/**
 * Dedicated drill-down sub-screens inside `flowStep === 'domain'` so clicking
 * a Domain (المجال) or Chapter (الوحدة) ALWAYS opens a fresh screen instead of
 * revealing content below on the same page.
 * - lessons: domains -> chapters -> (workspace)
 * - taalam:  domains -> chapters -> modes -> (workspace)
 */
export type DomainDrillStep = 'domains' | 'chapters' | 'modes';

export interface GuidedNavLocation {
  flowStep: FlowStep;
  domainDrillStep: DomainDrillStep;
}

export type ManhadjiyaStep = 'understand' | 'apply' | 'evaluate' | 'lab';

export const MANHADJIYA_STEPS: readonly {
  id: ManhadjiyaStep;
  num: 1 | 2 | 3 | 4;
  labelAr: string;
  shortDescAr: string;
}[] = [
  {
    id: 'understand',
    num: 1,
    labelAr: 'فهم',
    shortDescAr: 'تفكيك التعليمة وفهم المطلوب',
  },
  {
    id: 'apply',
    num: 2,
    labelAr: 'تطبيق',
    shortDescAr: 'تدريب عملي فوري على الوثائق',
  },
  {
    id: 'evaluate',
    num: 3,
    labelAr: 'تقييم',
    shortDescAr: 'فحص الإجابة بالمصحّح والرادار',
  },
  {
    id: 'lab',
    num: 4,
    labelAr: 'المختبر',
    shortDescAr: 'مختبر المنهجية للمهارات الـ 4 مرتبط بمسار 21 يوماً',
  },
] as const;

export function getNextManhadjiyaStep(
  step: ManhadjiyaStep,
): ManhadjiyaStep | null {
  if (step === 'understand') return 'apply';
  if (step === 'apply') return 'evaluate';
  if (step === 'evaluate') return 'lab';
  return null;
}

export function getPreviousManhadjiyaStep(
  step: ManhadjiyaStep,
): ManhadjiyaStep | null {
  if (step === 'lab') return 'evaluate';
  if (step === 'evaluate') return 'apply';
  if (step === 'apply') return 'understand';
  return null;
}

export function getManhadjiyaStepLabelAr(step: ManhadjiyaStep): string {
  return (
    MANHADJIYA_STEPS.find((s) => s.id === step)?.labelAr ?? 'فهم'
  );
}

export interface SwipeGestureInput {
  deltaX: number;
  deltaY: number;
  durationMs: number;
  thresholdPx?: number;
  maxDurationMs?: number;
}

/**
 * Resolves a horizontal swipe gesture in RTL Arabic flow:
 * - Swiping rightward (deltaX > 0) pulls the next step from the left into view (فهم -> تطبيق -> تقييم).
 * - Swiping leftward (deltaX < 0) pulls the previous step from the right into view (تقييم -> تطبيق -> فهم).
 * Returns null if the gesture is too short, mostly vertical, too slow, or at a boundary.
 */
export function resolveManhadjiyaSwipe(
  currentStep: ManhadjiyaStep,
  gesture: SwipeGestureInput,
): ManhadjiyaStep | null {
  const thresholdPx = gesture.thresholdPx ?? 56;
  const maxDurationMs = gesture.maxDurationMs ?? 900;
  const absX = Math.abs(gesture.deltaX);
  const absY = Math.abs(gesture.deltaY);

  if (absX < thresholdPx) return null;
  if (absX <= absY * 1.25) return null;
  if (gesture.durationMs > maxDurationMs && absX < thresholdPx * 1.8) {
    return null;
  }

  return gesture.deltaX > 0
    ? getNextManhadjiyaStep(currentStep)
    : getPreviousManhadjiyaStep(currentStep);
}

export interface StudentLevelConfig {
  id: StudentLevelId;
  titleAr: string;
  shortAr: string;
  subtitleAr: string;
  metaAr: string;
  allowedDomains: DomainId[];
  allowedUnits: UnitId[];
  recommendedRubrique: AppRubrique;
  defaultChapterId: ProgramChapterId;
}

export const LEVEL_STORAGE_KEY = 'kunz_guided_student_level_v1';

export const STUDENT_LEVELS: readonly StudentLevelConfig[] = [
  {
    id: '3as_se',
    titleAr: '3 ثانوي · علوم تجريبية',
    shortAr: 'علوم تجريبية',
    subtitleAr:
      'المنهاج الوطني الكامل للبكالوريا (البروتينات، التحولات الطاقوية، التكتونية) · موضوع من 3 تمارين (4 سا 30 د).',
    metaAr: '3 مجالات · 11 وحدة · 3 تمارين (5 + 7 + 8 ن)',
    allowedDomains: ['d1', 'd2', 'd3'],
    allowedUnits: ['u1', 'u2', 'u3', 'u4', 'u5', 'u6'],
    recommendedRubrique: 'manhadjiya',
    defaultChapterId: 'u1',
  },
  {
    id: '3as_math',
    titleAr: '3 ثانوي · شعبة رياضيات',
    shortAr: 'شعبة رياضيات',
    subtitleAr:
      'البرنامج الرسمي المخفّف (التخصص الوظيفي للبروتينات والمناعة فقط، بدون اتصال عصبي ولا طاقة ولا جيولوجيا) · تمرينان (2 سا 30 د).',
    metaAr: 'المجال 1 · 4 وحدات رسمية · تمرينان (8 + 12 ن)',
    allowedDomains: ['d1'],
    allowedUnits: ['u1', 'u2', 'u3', 'u4'],
    recommendedRubrique: 'manhadjiya',
    defaultChapterId: 'u1',
  },
] as const;

export function getLevelConfig(levelId: StudentLevelId): StudentLevelConfig {
  return (
    STUDENT_LEVELS.find((lvl) => lvl.id === levelId) ?? STUDENT_LEVELS[0]
  );
}

export function isValidLevelId(value: unknown): value is StudentLevelId {
  return value === '3as_se' || value === '3as_math';
}

export function getAllowedDomainsForLevel(levelId: StudentLevelId): DomainId[] {
  return [...getLevelConfig(levelId).allowedDomains];
}

export function getAllowedUnitsForLevel(levelId: StudentLevelId): UnitId[] {
  return [...getLevelConfig(levelId).allowedUnits];
}

export function isDomainAllowedForLevel(
  levelId: StudentLevelId,
  domainId: DomainId,
): boolean {
  return getLevelConfig(levelId).allowedDomains.includes(domainId);
}

export function isUnitAllowedForLevel(
  levelId: StudentLevelId,
  unitId: UnitId,
): boolean {
  return getLevelConfig(levelId).allowedUnits.includes(unitId);
}

export function getStepNumber(step: FlowStep): 1 | 2 | 3 | 4 {
  switch (step) {
    case 'level':
      return 1;
    case 'rubrique':
      return 2;
    case 'domain':
      return 3;
    case 'workspace':
      return 4;
  }
}

export function rubriqueNeedsDomainStep(rubrique: AppRubrique): boolean {
  return rubrique === 'lessons' || rubrique === 'taalam';
}

export function getNextStepAfterRubrique(rubrique: AppRubrique): FlowStep {
  return rubriqueNeedsDomainStep(rubrique) ? 'domain' : 'workspace';
}

export function getPreviousStep(
  currentStep: FlowStep,
  rubrique: AppRubrique,
): FlowStep {
  if (currentStep === 'workspace') {
    return rubriqueNeedsDomainStep(rubrique) ? 'domain' : 'rubrique';
  }
  if (currentStep === 'domain') {
    return 'rubrique';
  }
  return 'level';
}

export function getInitialDomainDrillStep(
  _rubrique: AppRubrique,
): DomainDrillStep {
  return 'domains';
}

export function getPreviousGuidedLocation(
  location: GuidedNavLocation,
  rubrique: AppRubrique,
): GuidedNavLocation {
  if (location.flowStep === 'workspace') {
    if (rubrique === 'taalam') {
      return { flowStep: 'domain', domainDrillStep: 'modes' };
    }
    if (rubrique === 'lessons') {
      return { flowStep: 'domain', domainDrillStep: 'chapters' };
    }
    return { flowStep: 'rubrique', domainDrillStep: 'domains' };
  }
  if (location.flowStep === 'domain') {
    if (location.domainDrillStep === 'modes') {
      return { flowStep: 'domain', domainDrillStep: 'chapters' };
    }
    if (location.domainDrillStep === 'chapters') {
      return { flowStep: 'domain', domainDrillStep: 'domains' };
    }
    return { flowStep: 'rubrique', domainDrillStep: 'domains' };
  }
  return { flowStep: 'level', domainDrillStep: 'domains' };
}

export function getDrillStepLabelAr(drillStep: DomainDrillStep): string {
  switch (drillStep) {
    case 'domains':
      return 'المجالات';
    case 'chapters':
      return 'الوحدات';
    case 'modes':
      return 'التمارين';
  }
}

export function getRubriqueTitleAr(rubrique: AppRubrique): string {
  switch (rubrique) {
    case 'manhadjiya':
      return 'المنهجية';
    case 'lessons':
      return 'الدروس';
    case 'taalam':
      return 'تدرّب';
    case 'takadoumi':
      return 'تقدّمي';
  }
}

export function resolveInitialFlowState(
  savedLevel: StudentLevelId | null,
  search: string = '',
): { level: StudentLevelId; step: FlowStep } {
  const params = new URLSearchParams(search);
  const autostart = params.get('autostart') === '1';
  const level = savedLevel ?? '3as_se';
  // Returning students (savedLevel !== null) or ?autostart=1 go straight to the main hub.
  // Only first-time visitors with no saved stream see the one-time stream picker.
  if (autostart || savedLevel !== null) {
    return { level, step: 'rubrique' };
  }
  return { level, step: 'level' };
}

export function loadSavedStudentLevel(): StudentLevelId | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LEVEL_STORAGE_KEY);
    if (raw === 'bac_intensive') return '3as_se';
    return isValidLevelId(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function saveStudentLevel(levelId: StudentLevelId): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LEVEL_STORAGE_KEY, levelId);
  } catch {
    // Ignore storage quota / private mode errors
  }
}
