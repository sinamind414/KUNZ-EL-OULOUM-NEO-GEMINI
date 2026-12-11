// src/lib/activeSessionEngine.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACTIVE_SESSION_STEPS,
  appendMistakeToErrorNotebook,
  buildActiveSessionBlueprint,
  computeActiveSessionScore,
  markRevengeCardOutcome,
} from './activeSessionEngine';

test('active session exposes strictly 6 timed active steps', () => {
  assert.equal(ACTIVE_SESSION_STEPS.length, 6);
  assert.deepEqual(
    ACTIVE_SESSION_STEPS.map((s) => s.id),
    [
      'shock_trap',
      'before_after',
      'tactile_arena',
      'voice_production',
      'error_revenge',
      'closure_summary',
    ],
  );
});

test('buildActiveSessionBlueprint builds complete chapter-specific session including Geology', () => {
  const u1 = buildActiveSessionBlueprint('u1', 1);
  assert.equal(u1.revengeCards.length, 2);
  assert.ok(u1.shockTrap.studentCopyTokens.length >= 4);
  assert.ok(u1.voicePrompt.forbiddenWordsAr.includes('ربما'));

  const geo = buildActiveSessionBlueprint('d3-struct', 3);
  assert.equal(geo.chapterId, 'd3-struct');
  assert.equal(geo.shockTrap.drillGraphId, 'seismic_ps_gutenberg');
  assert.equal(geo.puzzleChallenge.correctStepsAr.length, 4);
});

test('error notebook schedules J+3 on mistake and advances to J+7 on repeated mastery', () => {
  const base = appendMistakeToErrorNotebook(
    [],
    {
      id: 'err-custom-1',
      sourceLabelAr: 'اختبار',
      trapPromptAr: 'سؤال تجريبي',
      options: ['أ', 'ب'],
      correctIndex: 0,
      ruleAr: 'قاعدة',
    },
    '2026-03-01',
  );
  assert.equal(base[0].dueAtIso, '2026-03-04');
  assert.equal(base[0].reviewIntervalLabelAr, 'تذكير J+3');

  const once = markRevengeCardOutcome(base, 'err-custom-1', true, '2026-03-04');
  assert.equal(once[0].masteredCount, 1);
  const twice = markRevengeCardOutcome(once, 'err-custom-1', true, '2026-03-07');
  assert.equal(twice[0].reviewIntervalLabelAr, 'تذكير J+7');
  assert.equal(twice[0].dueAtIso, '2026-03-14');
});

test('computeActiveSessionScore calculates quarter-point ONEC saved points accurately', () => {
  const perfect = computeActiveSessionScore({
    shockCorrect: true,
    highlightCorrect: true,
    puzzleCorrect: true,
    chameleonCorrect: true,
    voiceChecksCheckedCount: 3,
    voiceHasForbiddenWord: false,
    revengeCorrectCount: 2,
    revengeTotalCount: 2,
  });
  assert.equal(perfect.accuracyPct, 100);
  assert.equal(perfect.totalPointsSaved, 2.75);
  assert.equal(perfect.newErrorsLogged, 0);

  const weak = computeActiveSessionScore({
    shockCorrect: false,
    highlightCorrect: false,
    puzzleCorrect: false,
    chameleonCorrect: false,
    voiceChecksCheckedCount: 1,
    voiceHasForbiddenWord: true,
    revengeCorrectCount: 0,
    revengeTotalCount: 2,
  });
  assert.equal(weak.accuracyPct, 0);
  assert.equal(weak.totalPointsSaved, 0);
  assert.ok(weak.newErrorsLogged >= 3);
});
