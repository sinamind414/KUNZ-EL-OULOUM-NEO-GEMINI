// src/lib/cahierMeta.ts
// Lightweight curriculum & corpus metadata (no QCM/flashcard payloads) safe to
// import from Web Workers and small UI surfaces without pulling the QCM barrel.

import unitesRaw from '../data/cahier/unites.json' with { type: 'json' };
import flashcardsMetaRaw from '../data/cahier/flashcardsMeta.json' with { type: 'json' };

export interface OfficialUnit {
  unitId: number;
  titre: string;
  domaine: 1 | 2 | 3;
  heures: number;
}

export const OFFICIAL_UNITS: OfficialUnit[] = unitesRaw as OfficialUnit[];

export const OFFICIAL_UNIT_MAP: Record<number, OfficialUnit> = OFFICIAL_UNITS.reduce(
  (acc, u) => {
    acc[u.unitId] = u;
    return acc;
  },
  {} as Record<number, OfficialUnit>,
);

export const DOMAIN_LABELS_AR: Record<1 | 2 | 3, string> = {
  1: 'المجال 1 · التخصص الوظيفي للبروتينات',
  2: 'المجال 2 · التحولات الطاقوية',
  3: 'المجال 3 · التكتونية العامة',
};

interface FlashcardsMeta {
  total: number;
  byUnit: Record<string, string[]>;
}

const FLASHCARDS_META = flashcardsMetaRaw as FlashcardsMeta;

/** Total number of flashcards across all official units (569). */
export const CAHIER_FLASHCARDS_TOTAL_COUNT = FLASHCARDS_META.total;

/** Stable ordered IDs of flashcards belonging to one official unit (1..11). */
export function getFlashcardIdsForUnit(unitId: number): readonly string[] {
  return FLASHCARDS_META.byUnit[String(unitId)] ?? [];
}
