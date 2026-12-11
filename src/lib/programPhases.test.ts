import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PROGRAM_SCOPE,
  CHAPTER_TO_OFFICIAL_UNIT_NUM,
  DOMAIN_OFFICIAL_UNIT_NUMS,
  filterBugHuntersByPhase,
  filterFlashcardsByPhase,
  filterQcmByPhase,
  filterRecallConceptsByPhase,
  filterSilverCasesByPhase,
  filterTextbookExercisesByPhase,
  getAllowedChapterIds,
  getAllowedOfficialUnitNums,
  getManhadjiyaConsignesForPhase,
  getPhaseResourceCounts,
  normalizeProgramScope,
} from './programPhases';
import {
  CAHIER_FLASHCARDS,
  CAHIER_QCM,
  RECALL_CONCEPTS_META,
} from './cahierCorpus';
import { BUG_HUNTERS } from './curriculumEngine';
import { SILVER_BAC_CASES } from '../data/silverSeriesEnrichment';
import { ALL_TEXTBOOK_EXERCISES } from '../data/officialTextbookData';

test('default program scope starts safely at Phase 1 (Domain 1 · Unit 1)', () => {
  assert.equal(DEFAULT_PROGRAM_SCOPE.domainId, 'd1');
  assert.equal(DEFAULT_PROGRAM_SCOPE.chapterId, 'u1');
});

test('normalizeProgramScope guarantees chapterId always belongs to domainId', () => {
  // Mismatched domain + chapter resets to first chapter of target domain
  const fixed = normalizeProgramScope({ domainId: 'd2', chapterId: 'u1' });
  assert.equal(fixed.domainId, 'd2');
  assert.equal(fixed.chapterId, 'd2-photo');

  // Disallowed domain for Math stream falls back to allowed domain d1
  const mathFixed = normalizeProgramScope({ domainId: 'd3', chapterId: 'd3-plates' }, ['d1']);
  assert.equal(mathFixed.domainId, 'd1');
  assert.equal(mathFixed.chapterId, 'u1');

  // all_in_domain stays valid
  const allDom = normalizeProgramScope({ domainId: 'd3', chapterId: 'all_in_domain' });
  assert.equal(allDom.domainId, 'd3');
  assert.equal(allDom.chapterId, 'all_in_domain');
});

test('flashcards & QCM have zero cross-domain or cross-unit leakage across Domains 1, 2, 3', () => {
  const cases: Array<['d1' | 'd2' | 'd3', 'u1' | 'u4' | 'd2-photo' | 'd3-plates' | 'all_in_domain']> = [
    ['d1', 'u1'],
    ['d1', 'u4'],
    ['d1', 'all_in_domain'],
    ['d2', 'd2-photo'],
    ['d2', 'all_in_domain'],
    ['d3', 'd3-plates'],
    ['d3', 'all_in_domain'],
  ];

  for (const [domainId, chapterId] of cases) {
    const allowedNums = new Set(getAllowedOfficialUnitNums(domainId, chapterId));
    const fc = filterFlashcardsByPhase(CAHIER_FLASHCARDS, domainId, chapterId);
    const qcm = filterQcmByPhase(CAHIER_QCM, domainId, chapterId);

    assert.ok(fc.length > 0, `Expected flashcards for ${domainId}/${chapterId}`);
    assert.ok(qcm.length > 0, `Expected QCM for ${domainId}/${chapterId}`);

    for (const card of fc) {
      assert.ok(
        allowedNums.has(card.unitId),
        `Flashcard ${card.id} (unit ${card.unitId}) leaked into ${domainId}/${chapterId}`,
      );
    }
    for (const q of qcm) {
      assert.ok(
        allowedNums.has(q.unitId),
        `QCM ${q.id} (unit ${q.unitId}) leaked into ${domainId}/${chapterId}`,
      );
    }
  }
});

test('spaced recall concepts stay strictly within the active Domain (never leaking unseen Domains)', () => {
  // Unit 1 returns strictly Unit 1 concepts (transcription, traduction)
  const u1Res = filterRecallConceptsByPhase(RECALL_CONCEPTS_META, 'd1', 'u1');
  assert.equal(u1Res.usedDomainFallback, false);
  assert.ok(u1Res.concepts.length >= 2);
  assert.ok(u1Res.concepts.every((c) => c.unitId === 1));

  // Unit 8 (no dedicated concept) falls back ONLY to Domain 2 concepts (units 6..8), never Domain 1 or 3
  const u8Res = filterRecallConceptsByPhase(RECALL_CONCEPTS_META, 'd2', 'd2-bilan');
  assert.equal(u8Res.usedDomainFallback, true);
  assert.ok(u8Res.concepts.length > 0);
  assert.ok(u8Res.concepts.every((c) => DOMAIN_OFFICIAL_UNIT_NUMS.d2.includes(c.unitId)));

  // Domain 3 Unit 9 returns strictly Unit 9 concepts
  const u9Res = filterRecallConceptsByPhase(RECALL_CONCEPTS_META, 'd3', 'd3-plates');
  assert.equal(u9Res.usedDomainFallback, false);
  assert.ok(u9Res.concepts.every((c) => c.unitId === 9));
});

test('Manhadjiya cases, textbook exercises, bug hunters, and consignes stay scoped to active Domain & Unit', () => {
  const domains: Array<'d1' | 'd2' | 'd3'> = ['d1', 'd2', 'd3'];
  for (const dom of domains) {
    const allowedChapters = new Set(getAllowedChapterIds(dom, 'all_in_domain'));

    const cases = filterSilverCasesByPhase(SILVER_BAC_CASES, dom, 'all_in_domain');
    assert.ok(cases.length > 0, `Expected Silver cases for ${dom}`);
    assert.ok(cases.every((c) => allowedChapters.has(c.chapterId)));

    const textbook = filterTextbookExercisesByPhase(ALL_TEXTBOOK_EXERCISES, dom, 'all_in_domain');
    assert.ok(textbook.length > 0, `Expected Textbook exercises for ${dom}`);
    assert.ok(textbook.every((ex) => allowedChapters.has(ex.chapterId)));

    const consignes = getManhadjiyaConsignesForPhase(dom, 'all_in_domain');
    assert.ok(consignes.length > 0, `Expected Methodology consignes for ${dom}`);
    assert.ok(consignes.every((c) => c.domainId === dom));
  }

  // Unit 1 bug hunters contain ONLY u1
  const u1Bugs = filterBugHuntersByPhase(BUG_HUNTERS, 'd1', 'u1');
  assert.ok(u1Bugs.length > 0);
  assert.ok(u1Bugs.every((b) => b.unit_id === 'u1'));

  // Domain 3 has no legacy bug hunters (does NOT leak Domain 1/2 bugs!)
  const d3Bugs = filterBugHuntersByPhase(BUG_HUNTERS, 'd3', 'all_in_domain');
  assert.equal(d3Bugs.length, 0);
});

test('all 11 official units have live resource counts across Flashcards, QCM, and Textbook exercises', () => {
  const allChapters = Object.keys(CHAPTER_TO_OFFICIAL_UNIT_NUM) as Array<
    keyof typeof CHAPTER_TO_OFFICIAL_UNIT_NUM
  >;
  assert.equal(allChapters.length, 11);

  for (const chId of allChapters) {
    const dom: 'd1' | 'd2' | 'd3' = chId.startsWith('d2')
      ? 'd2'
      : chId.startsWith('d3')
        ? 'd3'
        : 'd1';
    const counts = getPhaseResourceCounts(dom, chId);
    assert.ok(counts.flashcards > 0, `Unit ${chId} should have flashcards`);
    assert.ok(counts.qcm > 0, `Unit ${chId} should have QCM`);
    assert.ok(counts.textbookExercises > 0, `Unit ${chId} should have textbook exercises`);
  }
});
