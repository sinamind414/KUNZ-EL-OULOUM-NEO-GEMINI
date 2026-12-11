// src/lib/methodoMasteryVault.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CRITICAL_DISTINCTIONS,
  DOCUMENT_PROTOCOLS,
  EX1_POINT_SAVING_CRAFTS,
  EXAM_DAY_GOLDEN_RULES,
  EXPERIMENTAL_TECHNIQUES,
  FINAL_TEN_DAY_PLAN,
  HYPOTHESIS_AND_PROBLEM_RULES,
  STUDY_DIAGNOSTIC_ITEMS,
  evaluateTopicChoice,
  filterExperimentalTechniques,
  getMasteryVaultStats,
} from '../data/methodoMasteryVault';

test('Mastery vault contains zero book titles, author names, publishers, or page citations', () => {
  const payload = JSON.stringify({
    EX1_POINT_SAVING_CRAFTS,
    DOCUMENT_PROTOCOLS,
    CRITICAL_DISTINCTIONS,
    HYPOTHESIS_AND_PROBLEM_RULES,
    EXPERIMENTAL_TECHNIQUES,
    STUDY_DIAGNOSTIC_ITEMS,
    EXAM_DAY_GOLDEN_RULES,
    FINAL_TEN_DAY_PLAN,
  });

  const forbiddenPattern =
    /عكاشة|إكرام|بوزار|المتفوق في علوم|(?:^|[\s«"(])كتفي|شريف زينة|السلسلة الفضية|مكتبة عكاشة|مشروع عكاشة|CamScanner|من الكتاب|(?:^|[\s(·—«"])ص\s*\d+/i;

  assert.equal(
    forbiddenPattern.test(payload),
    false,
    'Vault data must remain strictly anonymous with zero book/author/publisher citations',
  );
});

test('Mastery vault exposes complete distilled counts across all 4 sections', () => {
  const stats = getMasteryVaultStats();
  assert.equal(stats.ex1Crafts, 5);
  assert.equal(stats.docProtocols, 5);
  assert.equal(stats.distinctions, 6);
  assert.equal(stats.hypothesisRules, 4);
  assert.equal(stats.techniques, 9);
  assert.equal(stats.diagnostics, 5);
  assert.equal(stats.revisionDays, 9);
});

test('Experimental techniques filter works by domain and bilingual search query', () => {
  const all = filterExperimentalTechniques('all', '');
  assert.equal(all.length, 9);

  const immuno = filterExperimentalTechniques('immunology', '');
  assert.equal(immuno.length, 4);

  const patchClamp = filterExperimentalTechniques('all', 'patch');
  assert.equal(patchClamp.length, 1);
  assert.equal(patchClamp[0].id, 'tech_patch_clamp');

  const ouchterlony = filterExperimentalTechniques('immunology', 'أوشترلوني');
  assert.equal(ouchterlony.length, 1);
  assert.equal(ouchterlony[0].id, 'tech_ouchterlony');
});

test('BAC Topic Chooser prioritizes higher weighted score and breaks ties strictly by Ex3 > Ex2 > practiced units', () => {
  // Clear winner by weighted score
  const clear = evaluateTopicChoice(
    { ex1Mastered: 3, ex2Mastered: 3, ex3Mastered: 4, practicedUnitsScore: 2 },
    { ex1Mastered: 3, ex2Mastered: 2, ex3Mastered: 1, practicedUnitsScore: 3 },
  );
  assert.equal(clear.recommended, 'topic1');
  assert.ok(clear.topic1Weighted > clear.topic2Weighted);

  // Close total score, Topic 2 has stronger Ex3 (8 pts) -> Topic 2 MUST win
  const ex3TieBreak = evaluateTopicChoice(
    { ex1Mastered: 3, ex2Mastered: 3, ex3Mastered: 2, practicedUnitsScore: 3 }, // 5 + 5.25 + 4 = 14.3
    { ex1Mastered: 2, ex2Mastered: 3, ex3Mastered: 3, practicedUnitsScore: 1 }, // 3.33 + 5.25 + 6 = 14.6
  );
  assert.equal(ex3TieBreak.recommended, 'topic2');
  assert.ok(ex3TieBreak.tieBreakerAppliedAr?.includes('التمرين الثالث'));

  // Identical exercise scores -> practiced units score breaks tie
  const pracTieBreak = evaluateTopicChoice(
    { ex1Mastered: 2, ex2Mastered: 3, ex3Mastered: 3, practicedUnitsScore: 3 },
    { ex1Mastered: 2, ex2Mastered: 3, ex3Mastered: 3, practicedUnitsScore: 1 },
  );
  assert.equal(pracTieBreak.recommended, 'topic1');
  assert.ok(pracTieBreak.tieBreakerAppliedAr?.includes('الوحدات'));

  // Exact tie across all inputs
  const exactTie = evaluateTopicChoice(
    { ex1Mastered: 2, ex2Mastered: 2, ex3Mastered: 2, practicedUnitsScore: 2 },
    { ex1Mastered: 2, ex2Mastered: 2, ex3Mastered: 2, practicedUnitsScore: 2 },
  );
  assert.equal(exactTie.recommended, 'tie');
});
