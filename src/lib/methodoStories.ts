// src/lib/methodoStories.ts
// Stories Méthodo finies (Passe 2 — Concepts 1 & 2) :
// chaque verbe ONEC (source : SILVER_ACTION_VERBS) devient une Story de
// 4 cartes plein écran — القاعدة الذهبية · الخطوات العملية · الفخ القاتل ·
// مثال تطبيقي موجز — avec plafond éditorial strict de 85 mots par corps de
// carte (condensation aux frontières de phrases/étapes, jamais de coupure
// sauvage au milieu d'un mot) et reprise de position persistée par verbe.

import type { SilverActionVerb } from '../data/silverMethodologyGuideData';

export const MAX_STORY_CARD_WORDS = 85;
export const METHOD_STORY_TOTAL_CARDS = 4;

export const METHOD_STORY_PROGRESS_STORAGE_KEY =
  'kunz_methodo_story_progress_v1';

/** Compteur unique et cohérent dans toute l'UI Story : « 1 / 4 », « 2 / 4 »… */
export function formatStoryCounter(cardIndex: number): string {
  const safe = Math.min(
    METHOD_STORY_TOTAL_CARDS - 1,
    Math.max(0, Math.floor(cardIndex)),
  );
  return `${safe + 1} / ${METHOD_STORY_TOTAL_CARDS}`;
}

/** Comptage littéral des mots (séparés par espaces), forme canonique du repo. */
export function countWords(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

export interface CondensedText {
  text: string;
  truncated: boolean;
}

const SENTENCE_END_RE = /[.!؟\n]/g;

/**
 * Condense un texte au plafond `maxWords` :
 * - inchangé s'il tient déjà dans la limite (aucun minimum artificiel) ;
 * - sinon coupe à la dernière fin de phrase dans la limite (> 50 % du plafond
 *   pour éviter les coupes trop précoces) ;
 * - sinon coupe nette à `maxWords` mots + « … ».
 */
export function condenseToWordLimit(
  text: string,
  maxWords: number = MAX_STORY_CARD_WORDS,
): CondensedText {
  const trimmed = text.trim();
  if (countWords(trimmed) <= maxWords) {
    return { text: trimmed, truncated: false };
  }
  let bestCut = -1;
  let match: RegExpExecArray | null;
  SENTENCE_END_RE.lastIndex = 0;
  while ((match = SENTENCE_END_RE.exec(trimmed)) !== null) {
    const prefix = trimmed.slice(0, match.index + 1);
    if (countWords(prefix) <= maxWords) {
      bestCut = match.index + 1;
    } else {
      break;
    }
  }
  if (bestCut > 0 && countWords(trimmed.slice(0, bestCut)) > maxWords / 2) {
    return { text: trimmed.slice(0, bestCut).trim(), truncated: true };
  }
  const words = trimmed.split(/\s+/).filter(Boolean);
  return {
    text: `${words.slice(0, maxWords).join(' ')}…`,
    truncated: true,
  };
}

/**
 * Condense une liste d'étapes entières : conserve les étapes complètes tant
 * qu'elles tiennent dans le plafond (une étape n'est jamais coupée en deux).
 */
export function condenseStepsToWordLimit(
  numberedStepsText: string,
  maxWords: number = MAX_STORY_CARD_WORDS,
): CondensedText {
  if (countWords(numberedStepsText) <= maxWords) {
    return { text: numberedStepsText, truncated: false };
  }
  const lines = numberedStepsText.split('\n').filter(Boolean);
  const kept: string[] = [];
  let total = 0;
  for (const line of lines) {
    const w = countWords(line);
    if (kept.length > 0 && total + w > maxWords) break;
    kept.push(line);
    total += w;
  }
  const joined = kept.join('\n');
  // Garde-fou : une étape unique plus longue que le plafond est condensée
  // par la voie « phrases » plutôt que de dépasser la limite.
  if (countWords(joined) > maxWords) {
    return condenseToWordLimit(joined, maxWords);
  }
  return { text: joined, truncated: true };
}

export type MethodoStoryCardKind =
  | 'golden-rule'
  | 'steps'
  | 'trap'
  | 'example';

export interface MethodoStoryCard {
  kind: MethodoStoryCardKind;
  /** Titre exact de la carte (1..4), ordre figé du concept. */
  titleAr: string;
  bodyAr: string;
  /** Corps complet non condensé (affiché via « عرض الكل »). */
  fullBodyAr: string;
  /** true si le corps a été condensé au plafond de 85 mots (« عرض الكل »). */
  truncated: boolean;
}

export const METHOD_STORY_CARD_TITLES_AR: readonly string[] = [
  'القاعدة الذهبية',
  'الخطوات العملية',
  'الفخ القاتل',
  'مثال تطبيقي موجز',
];

function cleanStepLine(step: string): string {
  return step.replace(/^\s*\d+\s*[.)]\s*/, '').trim();
}

/** Construit les 4 cartes Story d'un verbe depuis la fiche Silver complète. */
export function buildVerbStoryCards(
  verb: SilverActionVerb,
): MethodoStoryCard[] {
  const golden = condenseToWordLimit(verb.definitionAr);
  const stepsText = verb.templateStepsAr
    .map(cleanStepLine)
    .filter(Boolean)
    .map((step, i) => `${i + 1}. ${step}`)
    .join('\n');
  const steps = condenseStepsToWordLimit(stepsText);
  const trap = condenseToWordLimit(verb.trapAr);
  const example = condenseToWordLimit(verb.workedExampleAr);
  return [
    {
      kind: 'golden-rule',
      titleAr: METHOD_STORY_CARD_TITLES_AR[0],
      bodyAr: golden.text,
      fullBodyAr: verb.definitionAr.trim(),
      truncated: golden.truncated,
    },
    {
      kind: 'steps',
      titleAr: METHOD_STORY_CARD_TITLES_AR[1],
      bodyAr: steps.text,
      fullBodyAr: stepsText,
      truncated: steps.truncated,
    },
    {
      kind: 'trap',
      titleAr: METHOD_STORY_CARD_TITLES_AR[2],
      bodyAr: trap.text,
      fullBodyAr: verb.trapAr.trim(),
      truncated: trap.truncated,
    },
    {
      kind: 'example',
      titleAr: METHOD_STORY_CARD_TITLES_AR[3],
      bodyAr: example.text,
      fullBodyAr: verb.workedExampleAr.trim(),
      truncated: example.truncated,
    },
  ];
}

// ---------------------------------------------------------------------------
// Reprise persistée : dernière carte visitée par verbe (0..3).
// ---------------------------------------------------------------------------

export interface MethodoStoryProgressEntry {
  cardIndex: number;
  updatedAtIso: string;
}

export type MethodoStoryProgress = Record<
  string,
  MethodoStoryProgressEntry
>;

export interface MethodoStoryStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function resolveStorage(
  storage?: MethodoStoryStorageLike,
): MethodoStoryStorageLike | null {
  if (storage) return storage;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function sanitizeCardIndex(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const idx = Math.floor(value);
  return idx >= 0 && idx < METHOD_STORY_TOTAL_CARDS ? idx : null;
}

export function loadMethodoStoryProgress(
  storage?: MethodoStoryStorageLike,
): MethodoStoryProgress {
  const store = resolveStorage(storage);
  if (!store) return {};
  try {
    const raw = store.getItem(METHOD_STORY_PROGRESS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: MethodoStoryProgress = {};
    for (const [verbId, entry] of Object.entries(parsed)) {
      const e = entry as { cardIndex?: unknown; updatedAtIso?: unknown };
      const idx = sanitizeCardIndex(e?.cardIndex);
      if (idx !== null) {
        out[verbId] = {
          cardIndex: idx,
          updatedAtIso:
            typeof e.updatedAtIso === 'string' ? e.updatedAtIso : '',
        };
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function saveMethodoStoryProgress(
  progress: MethodoStoryProgress,
  storage?: MethodoStoryStorageLike,
): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    store.setItem(
      METHOD_STORY_PROGRESS_STORAGE_KEY,
      JSON.stringify(progress),
    );
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function getVerbStoryProgress(
  verbId: string,
  storage?: MethodoStoryStorageLike,
): MethodoStoryProgressEntry | null {
  return loadMethodoStoryProgress(storage)[verbId] ?? null;
}

/**
 * Enregistre la position de reprise d'un verbe. Carte 0 = départ propre :
 * l'entrée est retirée (rien à reprendre). Retourne la progression à jour.
 */
export function setVerbStoryProgress(
  verbId: string,
  cardIndex: number,
  storage?: MethodoStoryStorageLike,
): MethodoStoryProgress {
  const progress = loadMethodoStoryProgress(storage);
  const idx = sanitizeCardIndex(cardIndex);
  if (idx === null || idx === 0) {
    delete progress[verbId];
  } else {
    progress[verbId] = {
      cardIndex: idx,
      updatedAtIso: new Date().toISOString(),
    };
  }
  saveMethodoStoryProgress(progress, storage);
  return progress;
}

/** Story terminée (ou remise à zéro explicite) : on efface la reprise. */
export function clearVerbStoryProgress(
  verbId: string,
  storage?: MethodoStoryStorageLike,
): MethodoStoryProgress {
  const progress = loadMethodoStoryProgress(storage);
  delete progress[verbId];
  saveMethodoStoryProgress(progress, storage);
  return progress;
}
