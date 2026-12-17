// src/tutorKnowledge.test.ts
// PATCH beta-rc2 · Lot 2 — invariants du corpus opuscules après ré-indexation :
//  1. aucun chunk « الدرس N » hors de son unité ONEC réelle (vérité dérivée de
//     lessonIndex.ts : plages de chapitres des lessonKey + titres exacts) ;
//  2. zéro doublon exact de contenu (chunk_14/chunk_15 et chunk_135/chunk_136
//     dédupliqués) ;
//  3. les 11 chunks sommaires sont typés kind='unit_summary', aucun autre.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { TUTOR_KNOWLEDGE } from './tutorKnowledge';
import { LESSON_INDEX } from './data/lessonIndex';

function coreTitle(title: string): string {
  return title
    .replace(/^\s*(الدرس|الفصل)\s*\d+\s*:\s*/, '')
    .replace(/\s*-\s*(problem|text|document|simulation|سؤال)\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Vérité indépendante : plages de chapitres (lessonKey -> unitId) de l'index.
const chapterRanges = new Map<string, Set<number>>();
const exactTitleUnit = new Map<string, number>();
for (const c of LESSON_INDEX) {
  const m = c.lessonKey.match(/chapitres_(\d+)_(\d+)/);
  if (m) {
    const key = `${m[1]}-${m[2]}`;
    const set = chapterRanges.get(key) ?? new Set<number>();
    set.add(c.unitId);
    chapterRanges.set(key, set);
  }
  const core = coreTitle(c.lessonTitle);
  if (!exactTitleUnit.has(core)) exactTitleUnit.set(core, c.unitId);
}

function unitsForChapter(n: number): Set<number> {
  const hits = new Set<number>();
  for (const [rangeKey, units] of chapterRanges) {
    const [a, b] = rangeKey.split('-').map(Number);
    if (n >= a && n <= b) for (const u of units) hits.add(u);
  }
  return hits;
}

describe('PATCH beta-rc2 Lot 2 — tutorKnowledge ré-indexé et dédupliqué', () => {
  it('ne contient plus les doublons exacts chunk_15 / chunk_136 (426 chunks)', () => {
    const ids = new Set(TUTOR_KNOWLEDGE.map((c) => c.id));
    assert.equal(ids.has('chunk_15'), false);
    assert.equal(ids.has('chunk_136'), false);
    assert.equal(ids.has('chunk_14'), true);
    assert.equal(ids.has('chunk_135'), true);
    assert.equal(TUTOR_KNOWLEDGE.length, 426);
  });

  it('zéro doublon exact de contenu (espaces normalisés)', () => {
    const seen = new Set<string>();
    let duplicates = 0;
    for (const c of TUTOR_KNOWLEDGE) {
      const key = c.content.replace(/\s+/g, ' ').trim();
      if (seen.has(key)) duplicates += 1;
      seen.add(key);
    }
    assert.equal(duplicates, 0);
  });

  it('seuls chunk_1..chunk_11 sont typés unit_summary', () => {
    const summaries = TUTOR_KNOWLEDGE.filter((c) => c.kind === 'unit_summary').map((c) => c.id);
    assert.deepEqual(
      [...summaries].sort(),
      Array.from({ length: 11 }, (_, i) => `chunk_${i + 1}`).sort(),
    );
  });

  it('aucun chunk الدرس N hors de son unité ONEC réelle (chapitre + titre exact)', () => {
    let checkedByChapter = 0;
    let checkedByTitle = 0;
    for (const chunk of TUTOR_KNOWLEDGE) {
      if (chunk.kind === 'unit_summary') continue;
      // (a) Vérité par titre exact (core de unitTitle présent dans l'index).
      const core = coreTitle(chunk.unitTitle);
      const byTitle = exactTitleUnit.get(core);
      if (byTitle !== undefined) {
        checkedByTitle += 1;
        assert.equal(
          chunk.unitId,
          byTitle,
          `${chunk.id} : unitId=${chunk.unitId} mais l'index donne ${byTitle} pour « ${chunk.unitTitle} »`,
        );
        continue;
      }
      // (b) Vérité par plage de chapitres (numéro de leçon du manuel).
      const m = chunk.unitTitle.match(/(?:الدرس|الفصل)\s*(\d+)/) ?? chunk.title.match(/(?:الدرس|الفصل)\s*(\d+)/);
      if (!m) continue;
      const candidates = unitsForChapter(Number(m[1]));
      if (candidates.size !== 1) continue; // plage ambiguë : pas d'assertion forcée.
      checkedByChapter += 1;
      assert.equal(
        chunk.unitId,
        [...candidates][0],
        `${chunk.id} : unitId=${chunk.unitId} mais le chapitre ${m[1]} relève de l'unité ${[...candidates][0]}`,
      );
    }
    // Garde-fou de couverture : la vérité doit réellement s'appliquer largement.
    assert.ok(checkedByTitle + checkedByChapter >= 100, 'couverture de vérité trop faible');
  });
});
