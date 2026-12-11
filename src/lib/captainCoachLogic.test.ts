// src/lib/captainCoachLogic.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCapitaineLiveContext,
  buildCapitaineLiveDiagnosticAr,
  buildProactiveOpeningGuidance,
  getBossScannerCoach,
  getPathCoachBanner,
  getTakadoumiCoachDiagnostic,
  getTrapCoachNote,
  resolveAutoDismissMs,
  resolveCapitaineBubble,
} from './captainCoachLogic';
import { createInitialUserState, recordDayCompletion } from './methodoEngine';
import { BAC_UNIT_PRIORITIES, getUnitBacPriority } from '../data/bacPriorities';
import {
  BAC_UNITS,
  createInitialCurriculumProgress,
  toggleLessonMastered,
} from './curriculumEngine';

test('getTrapCoachNote returns specific encouraging Darija coaching for known fatal traps', () => {
  const intruderMsg = getTrapCoachNote('INTRUDER_TRAP', 'تفسير داخل التحليل');
  assert.ok(intruderMsg.includes('ما تقلقش'));
  assert.ok(intruderMsg.includes('الدخيلة'));

  const analyseMsg = getTrapCoachNote('INTERPRET_IN_ANALYSE', '');
  assert.ok(analyseMsg.includes('حلّل'));
  assert.ok(analyseMsg.includes('التحليل ماشي التفسير'));

  const fallbackMsg = getTrapCoachNote(undefined, 'ذكر الأرقام في الاستنتاج');
  assert.ok(fallbackMsg.includes('ذكر الأرقام في الاستنتاج'));
  assert.ok(fallbackMsg.includes('ما تقلقش'));
});

test('resolveCapitaineBubble outputs exact Algerian Darija on onComplete and methodology errors', () => {
  const cleanWin = resolveCapitaineBubble({
    event: 'complete',
    checklistId: 'chk_analyse',
    accuracy: 1,
  });
  assert.equal(cleanWin.tone, 'success');
  assert.ok(cleanWin.message.includes('أحسنت! راك في الطريق الصح'));

  const analyseError = resolveCapitaineBubble({
    event: 'error',
    checklistId: 'chk_analyse',
    trapCode: 'INTRUDER_TRAP',
  });
  assert.equal(analyseError.tone, 'trap');
  assert.ok(analyseError.message.includes('ركّز شوية، راك في التحليل ماشي التفسير'));
  assert.ok(analyseError.officialRule && analyseError.officialRule.length > 5);

  const trapComplete = resolveCapitaineBubble({
    event: 'complete',
    checklistId: 'chk_analyse',
    trapCode: 'INTRUDER_TRAP',
    accuracy: 0.76,
  });
  assert.equal(trapComplete.tone, 'trap');
  assert.ok(trapComplete.message.includes('الدخيلة'));

  const directPositive = resolveCapitaineBubble({
    isTrap: false,
    customMessage: 'أحسنت! راك في الطريق الصح',
  });
  assert.equal(directPositive.tone, 'success');
  assert.equal(directPositive.message, 'أحسنت! راك في الطريق الصح');

  const directTrap = resolveCapitaineBubble({
    isTrap: true,
    customMessage: 'ركّز شوية، راك في التحليل ماشي التفسير!',
  });
  assert.equal(directTrap.tone, 'trap');
  assert.ok(directTrap.label.includes('فخ'));
  assert.equal(directTrap.message, 'ركّز شوية، راك في التحليل ماشي التفسير!');
});

test('resolveAutoDismissMs respects autoDismiss boolean/number, autoDismissMs, and floating defaults', () => {
  assert.equal(resolveAutoDismissMs({ floating: true }), 5000);
  assert.equal(resolveAutoDismissMs({ floating: false }), 0);
  assert.equal(resolveAutoDismissMs({ floating: true, autoDismiss: false }), 0);
  assert.equal(resolveAutoDismissMs({ floating: false, autoDismiss: true }), 5000);
  assert.equal(resolveAutoDismissMs({ floating: true, autoDismiss: 3200 }), 3200);
  assert.equal(resolveAutoDismissMs({ floating: true, autoDismissMs: 4500 }), 4500);
});

test('getPathCoachBanner adapts across fresh start, progress, and fatal trap hit', () => {
  const initial = createInitialUserState();
  const welcome = getPathCoachBanner(initial);
  assert.equal(welcome.tone, 'soft');
  assert.ok(welcome.message.includes('3 دقايق'));

  const afterCleanDay = recordDayCompletion(initial, 1, 0.95, '2026-06-01');
  const progressBanner = getPathCoachBanner(afterCleanDay);
  assert.equal(progressBanner.tone, 'success');
  assert.ok(progressBanner.label.includes('1'));

  const afterTrapDay = recordDayCompletion(afterCleanDay, 3, 0.7, '2026-06-02', 'INTRUDER_TRAP');
  const trapBanner = getPathCoachBanner(afterTrapDay);
  assert.equal(trapBanner.tone, 'trap');
  assert.ok(trapBanner.label.includes('الفخ القاتل'));
  assert.ok(trapBanner.message.includes('الدخيلة'));
});

test('getBossScannerCoach returns accurate compassionate tones across self-proof ratios', () => {
  const empty = getBossScannerCoach(0, 4);
  assert.equal(empty.tone, 'soft');

  const low = getBossScannerCoach(1, 4);
  assert.equal(low.tone, 'trap');
  assert.ok(low.message.includes('3'));

  const mid = getBossScannerCoach(3, 4);
  assert.equal(mid.tone, 'soft');

  const full = getBossScannerCoach(4, 4);
  assert.equal(full.tone, 'success');
  assert.ok(full.label.includes('19/20'));
});

test('BAC_UNIT_PRIORITIES covers all 6 curriculum units with authentic ONEC 2016-2026 weights', () => {
  for (const unit of BAC_UNITS) {
    const p = getUnitBacPriority(unit.id);
    assert.ok(p, `Missing BAC priority for ${unit.id}`);
    assert.ok(p.weightPct > 0);
    assert.ok(p.captainTipDarija.length > 10);
  }
  assert.equal(BAC_UNIT_PRIORITIES.u4.weightPct, 20.0);
  assert.equal(BAC_UNIT_PRIORITIES.u4.rank, 1);
  assert.equal(BAC_UNIT_PRIORITIES.u1.weightPct, 18.6);
  assert.equal(BAC_UNIT_PRIORITIES.u5.weightPct, 18.6);
});

test('getTakadoumiCoachDiagnostic & buildCapitaineLiveDiagnosticAr sync all 4 rubriques accurately', () => {
  const initialState = createInitialUserState('2026-05-01');
  const initialCurr = createInitialCurriculumProgress();

  const baselineDiag = getTakadoumiCoachDiagnostic(initialState, initialCurr);
  assert.equal(baselineDiag.tone, 'soft');
  assert.ok(baselineDiag.askQuestionAr.length > 10);

  const progressed = recordDayCompletion(
    recordDayCompletion(initialState, 1, 1.0, '2026-05-02'),
    2,
    0.75,
    '2026-05-03',
    'INTERPRET_IN_ANALYSE',
  );
  const currWithLesson = toggleLessonMastered(initialCurr, 'u1');

  const trapDiag = getTakadoumiCoachDiagnostic(progressed, currWithLesson);
  assert.equal(trapDiag.tone, 'trap');
  assert.equal(trapDiag.topTrapCode, 'INTERPRET_IN_ANALYSE');
  assert.ok(trapDiag.message.includes('التفسير داخل التحليل'));

  const liveCtx = buildCapitaineLiveContext(progressed, currWithLesson);
  assert.equal(liveCtx.completedDays, 2);
  assert.equal(liveCtx.completedLessonsCount, 1);
  assert.ok(liveCtx.delta > 0);

  const liveReport = buildCapitaineLiveDiagnosticAr(progressed, currWithLesson);
  assert.ok(liveReport.includes('تقرير كوتش سينا المباشر'));
  assert.ok(liveReport.includes('التفسير داخل التحليل'));
  assert.ok(liveReport.includes('2 / 100'));
});

test('buildProactiveOpeningGuidance analyzes live curriculumProgress & radar_scores for top 3 weakest skills', () => {
  const base = createInitialUserState('2026-05-01');
  const customState = {
    ...base,
    radar_scores: {
      ...base.radar_scores,
      chk_analyse: 78,
      chk_compare: 72,
      chk_interpret: 85,
      chk_hypothesis: 48,
      chk_complex_validate: 41,
      chk_scientific_text: 67,
      chk_schema: 31,
    },
  };
  const customCurriculum = {
    ...createInitialCurriculumProgress(),
    completed_lessons: ['u1', 'u2'] as ('u1' | 'u2')[],
    mastered_flashcards: ['fc-1', 'fc-2', 'fc-3'],
    solved_bugs: ['bug-1'],
    quiz_runs: 2,
    quiz_best_pct: 80,
  };

  const guidance = buildProactiveOpeningGuidance(customState, customCurriculum);
  assert.equal(guidance.top3Weakest.length, 3);
  assert.deepEqual(
    guidance.top3Weakest.map((w) => [w.id, w.score, w.gapToBac]),
    [
      ['chk_schema', 31, 49],
      ['chk_complex_validate', 41, 39],
      ['chk_hypothesis', 48, 32],
    ],
  );
  assert.ok(guidance.messageAr.includes('أكثر 3 مهارات منهجية ضعفاً'));
  assert.ok(guidance.messageAr.includes('31%'));
  assert.ok(guidance.messageAr.includes('41%'));
  assert.ok(guidance.messageAr.includes('48%'));
  assert.ok(guidance.messageAr.includes('2/6'));
  assert.ok(guidance.messageAr.includes('80%'));

  // Concise opening message must stay short (<= 2 lines, < 180 chars) and direct
  assert.ok(guidance.shortMessageAr.length < 180);
  assert.equal(guidance.shortMessageAr.split('\n').length, 2);
  assert.ok(guidance.shortMessageAr.includes('31%'));

  // 4-rubrique central guide connects all 4 pillars live to the student's next best step
  assert.equal(guidance.rubriqueGuide.lessons.unitId, 'u3');
  assert.equal(guidance.rubriqueGuide.lessons.chapterId, 'u3');
  assert.equal(guidance.rubriqueGuide.taalam.unitId, 'u3');
  assert.equal(guidance.rubriqueGuide.manhadjiya.checklistId, 'chk_schema');
  assert.equal(guidance.rubriqueGuide.takadoumi.averageScore, guidance.averageScore);

  // Signature must change when radar_scores or curriculumProgress change
  const updatedState = {
    ...customState,
    radar_scores: { ...customState.radar_scores, chk_schema: 55 },
  };
  const updatedGuidance = buildProactiveOpeningGuidance(updatedState, customCurriculum);
  assert.notEqual(updatedGuidance.signature, guidance.signature);
  assert.equal(updatedGuidance.top3Weakest[0].id, 'chk_complex_validate');
  assert.equal(updatedGuidance.rubriqueGuide.manhadjiya.checklistId, 'chk_complex_validate');
});

