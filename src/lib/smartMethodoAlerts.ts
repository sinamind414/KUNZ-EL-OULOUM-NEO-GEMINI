// src/lib/smartMethodoAlerts.ts
// Pure logic & persistence for "التنبيه الذكي" (Smart Methodology Alerts):
// Tracks repeated mistakes on specific BAC SVT action verbs (e.g. 'فسّر', 'حلّل', 'قارن')
// and recommends reviewing the targeted methodology card when errors repeat.

import { CHECKLIST_MAP, type ChecklistId } from './methodoEngine';

export interface ActionVerbErrorEntry {
  checklistId: ChecklistId;
  verbAr: string;
  errorCount: number;
  lastErrorAtIso: string;
  lastContextAr?: string;
  /** Error count at which the student last dismissed this alert (re-triggers on next error) */
  dismissedAtCount: number;
}

export type SmartVerbErrorStore = Partial<
  Record<ChecklistId, ActionVerbErrorEntry>
>;

export interface SmartMethodoCardSpec {
  checklistId: ChecklistId;
  primaryVerbAr: string;
  triggerVerbsAr: readonly string[];
  cardTitleAr: string;
  goldenRuleAr: string;
  fatalTrapAr: string;
  tipDarijaAr: string;
}

export interface SmartMethodoAlert {
  id: string;
  checklistId: ChecklistId;
  verbAr: string;
  errorCount: number;
  cardTitleAr: string;
  goldenRuleAr: string;
  fatalTrapAr: string;
  messageAr: string;
  ctaLabelAr: string;
  detectedAtIso: string;
}

/** Minimum repeated errors on an action verb before triggering a Smart Alert */
export const SMART_ALERT_ERROR_THRESHOLD = 2;

export const SMART_VERB_ERRORS_STORAGE_KEY = 'kunz_smart_verb_errors_v1';
export const SMART_ALERTS_ENABLED_STORAGE_KEY = 'kunz_smart_alerts_enabled_v1';

const TRAP_CODE_TO_CHECKLIST: Record<string, ChecklistId> = {
  INTERPRET_IN_ANALYSE: 'chk_analyse',
  CURVE_ANTHROPOMORPHISM: 'chk_analyse',
  NO_UNITS_ANALYSE: 'chk_analyse',
  NO_MECHANISM_INTERPRET: 'chk_interpret',
  MISSING_CAUSAL_LINK: 'chk_interpret',
  NO_CONTRAST_COMPARE: 'chk_compare',
  CERTAIN_HYPOTHESIS: 'chk_hypothesis',
  NO_SYNTHESIS_VALIDATE: 'chk_complex_validate',
  TEXT_NO_STRUCTURE: 'chk_scientific_text',
  SCHEMA_NO_TITLE: 'chk_schema',
};

const VERB_KEYWORD_TO_CHECKLIST: ReadonlyArray<{
  keyword: string;
  checklistId: ChecklistId;
}> = [
  { keyword: 'فسّر', checklistId: 'chk_interpret' },
  { keyword: 'فسر', checklistId: 'chk_interpret' },
  { keyword: 'علّل', checklistId: 'chk_interpret' },
  { keyword: 'علل', checklistId: 'chk_interpret' },
  { keyword: 'برّر', checklistId: 'chk_interpret' },
  { keyword: 'حلّل', checklistId: 'chk_analyse' },
  { keyword: 'حلل', checklistId: 'chk_analyse' },
  { keyword: 'قارن', checklistId: 'chk_compare' },
  { keyword: 'فرضية', checklistId: 'chk_hypothesis' },
  { keyword: 'اقترح', checklistId: 'chk_hypothesis' },
  { keyword: 'صادق', checklistId: 'chk_complex_validate' },
  { keyword: 'استدل', checklistId: 'chk_complex_validate' },
  { keyword: 'بيّن', checklistId: 'chk_complex_validate' },
  { keyword: 'نص علمي', checklistId: 'chk_scientific_text' },
  { keyword: 'مخطط', checklistId: 'chk_schema' },
];

export function resolveChecklistIdFromTrapOrVerb(
  trapCodeOrVerb?: string | null,
): ChecklistId | null {
  if (!trapCodeOrVerb) return null;
  const trimmed = trapCodeOrVerb.trim();
  if (!trimmed) return null;

  const upper = trimmed.toUpperCase();
  if (TRAP_CODE_TO_CHECKLIST[upper]) {
    return TRAP_CODE_TO_CHECKLIST[upper];
  }
  if (upper.includes('INTERPRET') || upper.includes('CAUSAL')) {
    return 'chk_interpret';
  }
  if (upper.includes('ANALYSE') || upper.includes('CURVE')) {
    return 'chk_analyse';
  }
  if (upper.includes('COMPARE')) {
    return 'chk_compare';
  }
  if (upper.includes('HYPOTH')) {
    return 'chk_hypothesis';
  }
  if (upper.includes('VALIDATE') || upper.includes('SYNTH')) {
    return 'chk_complex_validate';
  }

  for (const item of VERB_KEYWORD_TO_CHECKLIST) {
    if (trimmed.includes(item.keyword)) {
      return item.checklistId;
    }
  }
  return null;
}

export function getSmartCardSpecForChecklist(
  checklistId: ChecklistId,
): SmartMethodoCardSpec {
  const chk = CHECKLIST_MAP[checklistId] ?? CHECKLIST_MAP.chk_analyse;
  const primaryVerbAr = chk.trigger_verbs[0] ?? chk.short_ar;
  const stepRule = chk.steps
    .map((s) => s.label_ar)
    .slice(0, 3)
    .join(' ← ');

  return {
    checklistId: chk.id,
    primaryVerbAr,
    triggerVerbsAr: chk.trigger_verbs,
    cardTitleAr: `بطاقة منهجية: ${chk.title_ar} (${primaryVerbAr})`,
    goldenRuleAr: stepRule || chk.darija_tip_ar,
    fatalTrapAr: chk.fatal_trap_ar,
    tipDarijaAr: chk.darija_tip_ar,
  };
}

export function recordVerbErrorInStore(
  store: SmartVerbErrorStore,
  params: {
    checklistId: ChecklistId;
    verbAr?: string;
    contextAr?: string;
    nowIso?: string;
  },
): SmartVerbErrorStore {
  const spec = getSmartCardSpecForChecklist(params.checklistId);
  const existing = store[params.checklistId];
  const nextCount = (existing?.errorCount ?? 0) + 1;

  return {
    ...store,
    [params.checklistId]: {
      checklistId: params.checklistId,
      verbAr: params.verbAr?.trim() || existing?.verbAr || spec.primaryVerbAr,
      errorCount: nextCount,
      lastErrorAtIso: params.nowIso ?? new Date().toISOString(),
      lastContextAr: params.contextAr ?? existing?.lastContextAr,
      dismissedAtCount: existing?.dismissedAtCount ?? 0,
    },
  };
}

export function clearVerbErrorsForChecklist(
  store: SmartVerbErrorStore,
  checklistId: ChecklistId,
): SmartVerbErrorStore {
  if (!store[checklistId]) return store;
  const next = { ...store };
  delete next[checklistId];
  return next;
}

export function dismissSmartAlertForChecklist(
  store: SmartVerbErrorStore,
  checklistId: ChecklistId,
  observedErrorCount?: number,
): SmartVerbErrorStore {
  const existing = store[checklistId];
  const spec = getSmartCardSpecForChecklist(checklistId);
  const targetCount = Math.max(
    existing?.errorCount ?? 0,
    observedErrorCount ?? SMART_ALERT_ERROR_THRESHOLD,
  );
  return {
    ...store,
    [checklistId]: {
      checklistId,
      verbAr: existing?.verbAr ?? spec.primaryVerbAr,
      errorCount: targetCount,
      lastErrorAtIso: existing?.lastErrorAtIso ?? new Date().toISOString(),
      lastContextAr: existing?.lastContextAr,
      dismissedAtCount: targetCount,
    },
  };
}

/**
 * Evaluates both the explicit action-verb error store and historical `frequent_traps_hit`
 * to detect if any action verb (e.g. 'فسّر' or 'حلّل') has repeated errors (>= threshold)
 * that have not yet been dismissed at the current count.
 */
export function detectSmartMethodoAlert(
  store: SmartVerbErrorStore,
  frequentTrapsHit: ReadonlyArray<{ trap_code: string; count: number }> = [],
  threshold: number = SMART_ALERT_ERROR_THRESHOLD,
): SmartMethodoAlert | null {
  const effectiveCounts = new Map<
    ChecklistId,
    { count: number; verbAr: string; lastErrorAtIso: string; dismissedAtCount: number }
  >();

  for (const entry of Object.values(store)) {
    if (!entry) continue;
    effectiveCounts.set(entry.checklistId, {
      count: entry.errorCount,
      verbAr: entry.verbAr,
      lastErrorAtIso: entry.lastErrorAtIso,
      dismissedAtCount: entry.dismissedAtCount,
    });
  }

  for (const trap of frequentTrapsHit) {
    if (!trap || trap.count <= 0) continue;
    const mappedId = resolveChecklistIdFromTrapOrVerb(trap.trap_code);
    if (!mappedId) continue;
    const spec = getSmartCardSpecForChecklist(mappedId);
    const existing = effectiveCounts.get(mappedId);
    if (!existing) {
      effectiveCounts.set(mappedId, {
        count: trap.count,
        verbAr: spec.primaryVerbAr,
        lastErrorAtIso: new Date().toISOString(),
        dismissedAtCount: 0,
      });
    } else if (trap.count > existing.count) {
      effectiveCounts.set(mappedId, {
        ...existing,
        count: trap.count,
      });
    }
  }

  let topCandidate: {
    checklistId: ChecklistId;
    count: number;
    verbAr: string;
    lastErrorAtIso: string;
  } | null = null;

  for (const [checklistId, data] of effectiveCounts.entries()) {
    if (data.count < threshold) continue;
    if (data.count <= data.dismissedAtCount) continue;

    if (
      !topCandidate ||
      data.count > topCandidate.count ||
      (data.count === topCandidate.count &&
        data.lastErrorAtIso > topCandidate.lastErrorAtIso)
    ) {
      topCandidate = {
        checklistId,
        count: data.count,
        verbAr: data.verbAr,
        lastErrorAtIso: data.lastErrorAtIso,
      };
    }
  }

  if (!topCandidate) return null;

  const spec = getSmartCardSpecForChecklist(topCandidate.checklistId);
  const countLabelAr =
    topCandidate.count === 2 ? 'مرتين' : `${topCandidate.count} مرات`;

  return {
    id: `smart_${topCandidate.checklistId}_${topCandidate.count}`,
    checklistId: topCandidate.checklistId,
    verbAr: topCandidate.verbAr,
    errorCount: topCandidate.count,
    cardTitleAr: spec.cardTitleAr,
    goldenRuleAr: spec.goldenRuleAr,
    fatalTrapAr: spec.fatalTrapAr,
    messageAr: `لاحظ النظام تكرار الخطأ ${countLabelAr} في الفعل الأدائي «${topCandidate.verbAr}». نقترح مراجعة ${spec.cardTitleAr} لتفادي فخ: ${spec.fatalTrapAr}`,
    ctaLabelAr: `مراجعة بطاقة «${topCandidate.verbAr}» الآن`,
    detectedAtIso: topCandidate.lastErrorAtIso,
  };
}

export function listTrackedVerbErrors(
  store: SmartVerbErrorStore,
): ActionVerbErrorEntry[] {
  return Object.values(store)
    .filter((entry): entry is ActionVerbErrorEntry => Boolean(entry && entry.errorCount > 0))
    .sort((a, b) => b.errorCount - a.errorCount);
}

export function loadSmartVerbErrorStore(): SmartVerbErrorStore {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(SMART_VERB_ERRORS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as SmartVerbErrorStore;
  } catch {
    return {};
  }
}

export function saveSmartVerbErrorStore(
  store: SmartVerbErrorStore,
): SmartVerbErrorStore {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        SMART_VERB_ERRORS_STORAGE_KEY,
        JSON.stringify(store),
      );
    } catch {
      // Ignore storage quota errors
    }
  }
  return store;
}

export function loadSmartAlertsEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(SMART_ALERTS_ENABLED_STORAGE_KEY);
    if (raw === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

export function saveSmartAlertsEnabled(enabled: boolean): boolean {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        SMART_ALERTS_ENABLED_STORAGE_KEY,
        enabled ? 'true' : 'false',
      );
    } catch {
      // Ignore storage errors
    }
  }
  return enabled;
}
