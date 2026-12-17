// src/lib/cahierCorpus.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAHIER_FLASHCARDS,
  CAHIER_METHODOLOGIE,
  CAHIER_QCM,
  CAHIER_RAPPEL_PROMPTS,
  OFFICIAL_UNITS,
  RECALL_CONCEPTS_META,
  RESPIRATION_RUBRIC,
  drawQcmBatch,
  evaluateMethodologyRecall,
  evaluateRecallAnswer,
  evaluateRespirationAnswer,
  filterCahierFlashcards,
  filterCahierQcm,
  getCahierSm2Summary,
  mapLegacyUnitIdToOfficial,
  normalizeArabicScientificText,
} from './cahierCorpus';
import {
  createInitialCurriculumProgress,
  reviewFlashcardSm2,
} from './curriculumEngine';
import {
  CAHIER_FLASHCARDS_TOTAL_COUNT,
  getFlashcardIdsForUnit,
} from './cahierMeta';

test('Full BAC SVT Cahier corpus integrity: 11 units, 531 QCM, 569 flashcards, 23 methodo, 64 recall', () => {
  assert.equal(OFFICIAL_UNITS.length, 11);
  assert.equal(CAHIER_QCM.length, 531);
  assert.equal(CAHIER_FLASHCARDS.length, 569);
  assert.equal(CAHIER_METHODOLOGIE.length, 23);
  assert.equal(CAHIER_RAPPEL_PROMPTS.length, 64);
  assert.equal(RECALL_CONCEPTS_META.length, 16);
  assert.equal(RESPIRATION_RUBRIC.facts.length, 5);
  assert.equal(RESPIRATION_RUBRIC.errors.length, 3);

  const hosilaCards = filterCahierFlashcards({ source: 'hosila' });
  assert.equal(hosilaCards.length, 35);

  for (const u of OFFICIAL_UNITS) {
    assert.ok(
      filterCahierQcm({ unitId: u.unitId }).length > 0,
      `Unit ${u.unitId} should have QCMs`,
    );
    assert.ok(
      filterCahierFlashcards({ unitId: u.unitId }).length > 0,
      `Unit ${u.unitId} should have flashcards`,
    );
  }
});

test('Lightweight flashcards metadata matches the full CAHIER_FLASHCARDS corpus exactly', () => {
  assert.equal(CAHIER_FLASHCARDS_TOTAL_COUNT, CAHIER_FLASHCARDS.length);
  const flatIds = OFFICIAL_UNITS.flatMap((u) => {
    const unitIds = getFlashcardIdsForUnit(u.unitId);
    const expected = CAHIER_FLASHCARDS.filter((c) => c.unitId === u.unitId).map((c) => c.id);
    assert.deepEqual(unitIds, expected, `Metadata IDs mismatch for unit ${u.unitId}`);
    return unitIds;
  });
  assert.equal(flatIds.length, CAHIER_FLASHCARDS.length);
  assert.equal(new Set(flatIds).size, CAHIER_FLASHCARDS.length);
});

test('QCM filtering by unit, difficulty, and deterministic 10-question draw works cleanly', () => {
  const u1Basic = filterCahierQcm({ unitId: 1, difficulte: 1 });
  assert.ok(u1Basic.length > 0);
  assert.ok(u1Basic.every((q) => q.unitId === 1 && q.difficulte === 1));

  const batchA = drawQcmBatch(CAHIER_QCM, 10, 42);
  const batchB = drawQcmBatch(CAHIER_QCM, 10, 42);
  assert.equal(batchA.length, 10);
  assert.deepEqual(
    batchA.map((q) => q.id),
    batchB.map((q) => q.id),
  );
  assert.equal(new Set(batchA.map((q) => q.id)).size, 10);

  assert.equal(mapLegacyUnitIdToOfficial('u4'), 4);
  assert.equal(mapLegacyUnitIdToOfficial('all'), 'all');
});

test('SM-2 spaced repetition summary tracks reviews across all 569 flashcards', () => {
  const now = Date.UTC(2026, 10, 22, 12, 0, 0);
  let progress = createInitialCurriculumProgress();

  const initial = getCahierSm2Summary(progress, { unitId: 1 }, now);
  assert.equal(initial.allItems.length, 56);
  assert.equal(initial.totalDueCount, 56);
  assert.equal(initial.scheduledCount, 0);

  const firstId = initial.allItems[0].card.id;
  progress = reviewFlashcardSm2(progress, firstId, 4, now);

  const after = getCahierSm2Summary(progress, { unitId: 1 }, now);
  assert.equal(after.scheduledCount, 1);
  assert.equal(after.totalDueCount, 55);
});

test('Arabic active-recall evaluator normalizes hamza/diacritics and validates minEvidence', () => {
  assert.equal(
    normalizeArabicScientificText('أَلْإِسْتِنْسَاخُ في النَّوَاةِ'),
    'الاستنساخ في النواه',
  );

  const passRes = evaluateRecallAnswer(
    'يركّب جزيء ARNm في الاتجاه من 5 نحو 3 داخل النواة.',
    ['5', '3', 'ARNm'],
    3,
  );
  assert.equal(passRes.passed, true);
  assert.equal(passRes.matchedCount, 3);
  assert.equal(passRes.coveragePct, 100);

  const failRes = evaluateRecallAnswer('داخل النواة فقط', ['5', '3', 'ARNm'], 3);
  assert.equal(failRes.passed, false);
  assert.equal(failRes.matchedCount, 0);

  const methRes = evaluateMethodologyRecall(
    'التحليل هو تفكيك المعطيات وتحديد المتغيرات والوحدات ثم العلاقة واستنتاج جزئي.',
    CAHIER_METHODOLOGIE[6].motsCles,
  );
  assert.equal(methRes.passed, true);
});

test('Respiration rubric scores valid scientific facts and flags all 3 grave BAC errors', () => {
  const strong = evaluateRespirationAnswer(
    'يحدث الغليكوليز في الهيولى (2 ATP)، ثم دورة كريبس في المصفوفة الميتوكوندرية (2 ATP)، ثم سلسلة التنفس على الغشاء الداخلي للميتوكوندريا (34 ATP) بمجموع إجمالي 38 ATP.',
  );
  assert.equal(strong.passed, true);
  assert.equal(strong.graveErrors.length, 0);
  assert.ok(strong.score >= 10);

  const wrongAtp = evaluateRespirationAnswer(
    'ينتج التنفس الخلوي 36 ATP ويحدث الغليكوليز داخل الميتوكوندري ودورة كريبس في الهيولى.',
  );
  assert.equal(wrongAtp.passed, false);
  assert.equal(wrongAtp.graveErrors.length, 3);
});
