// src/lib/manhadjiyaCaptainCoach.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ANALYSE_VS_INTERPRET_ITEMS,
  HYPOTHESIS_VALIDATION_CASES,
  PART3_AND_GENETIC_CALC_CASES,
  SCIENTIFIC_CLOZE_EXERCISES,
  scoreAnalyseVsInterpret,
  scoreHypothesisValidation,
  scorePart3GeneticCase,
  scoreScientificCloze,
} from './bacPainPointDrills';
import {
  buildAviCaptainReaction,
  buildClozeCaptainReaction,
  buildGraderCaptainReaction,
  buildHypothesisCaptainReaction,
  buildMethodoRecallCaptainReaction,
  buildPart3CaptainReaction,
  buildTriageCaptainReaction,
  detectWrittenMethodologyFlaw,
} from './manhadjiyaCaptainCoach';

test('Hypothesis validation Captain reaction distinguishes all 4 teacher diagnostic branches', () => {
  const ricinCase = HYPOTHESIS_VALIDATION_CASES[0]; // correctHypothesisId = 'h2'
  const rightJustId = ricinCase.justificationOptions.find((j) => j.isCorrect)!.id;
  const wrongJustId = ricinCase.justificationOptions.find((j) => !j.isCorrect)!.id;

  // 1) Both correct -> success
  const rFull = buildHypothesisCaptainReaction(
    ricinCase,
    scoreHypothesisValidation(ricinCase, ricinCase.correctHypothesisId, rightJustId),
  );
  assert.equal(rFull.tone, 'success');
  assert.ok(rFull.messageAr.includes('الفرضية 2'));

  // 2) Wrong hypothesis + RIGHT justification (exact user screenshot scenario!)
  const wrongHyp = ricinCase.correctHypothesisId === 'h1' ? 'h2' : 'h1';
  const rHypWrong = buildHypothesisCaptainReaction(
    ricinCase,
    scoreHypothesisValidation(ricinCase, wrongHyp, rightJustId),
  );
  assert.equal(rHypWrong.tone, 'trap');
  assert.equal(rHypWrong.trapCode, 'HYPOTHESIS_MISMATCH');
  assert.ok(rHypWrong.labelAr.includes('الاستدلال صحيح'));

  // 3) Right hypothesis + WRONG justification
  const rJustWrong = buildHypothesisCaptainReaction(
    ricinCase,
    scoreHypothesisValidation(ricinCase, ricinCase.correctHypothesisId, wrongJustId),
  );
  assert.equal(rJustWrong.tone, 'trap');
  assert.equal(rJustWrong.trapCode, 'WEAK_JUSTIFICATION');

  // 4) Both wrong
  const rBothWrong = buildHypothesisCaptainReaction(
    ricinCase,
    scoreHypothesisValidation(ricinCase, wrongHyp, wrongJustId),
  );
  assert.equal(rBothWrong.tone, 'trap');
  assert.equal(rBothWrong.trapCode, 'HYPOTHESIS_AND_JUSTIFICATION_WRONG');
});

test('Analyse vs Interpret Captain reaction flags exact confusion when wrong and praises when right', () => {
  const item = ANALYSE_VS_INTERPRET_ITEMS[0]; // correctTag = 'analyse'
  const ok = buildAviCaptainReaction(item, 'analyse', scoreAnalyseVsInterpret(item, 'analyse').isCorrect);
  assert.equal(ok.tone, 'success');

  const wrong = buildAviCaptainReaction(item, 'interpret', scoreAnalyseVsInterpret(item, 'interpret').isCorrect);
  assert.equal(wrong.tone, 'trap');
  assert.ok(wrong.messageAr.includes('خلطتَ بين التفسير والتحليل'));
});

test('Scientific cloze & triage Captain reactions accurately report scores and empty traps', () => {
  const ex = SCIENTIFIC_CLOZE_EXERCISES[0];
  const emptyRes = buildClozeCaptainReaction(ex, scoreScientificCloze(ex, {}), {});
  assert.equal(emptyRes.tone, 'trap');
  assert.ok(emptyRes.messageAr.includes('لم تختر أي مصطلح بعد'));

  const fullSel = Object.fromEntries(ex.blanks.map((b) => [b.id, b.expectedAr]));
  const fullRes = buildClozeCaptainReaction(ex, scoreScientificCloze(ex, fullSel), fullSel);
  assert.equal(fullRes.tone, 'success');

  assert.equal(buildTriageCaptainReaction('عنوان', 4, 4).tone, 'success');
  assert.equal(buildTriageCaptainReaction('عنوان', 2, 4).tone, 'trap');
});

test('Part3, Self-Grader, and Model Recall Captain reactions produce accurate success vs trap verdicts', () => {
  const p3 = PART3_AND_GENETIC_CALC_CASES[0];
  const rightOpt = p3.options.find((o) => o.isCorrect)!.id;
  const wrongOpt = p3.options.find((o) => !o.isCorrect)!.id;
  assert.equal(buildPart3CaptainReaction(p3, scorePart3GeneticCase(p3, rightOpt)).tone, 'success');
  assert.equal(buildPart3CaptainReaction(p3, scorePart3GeneticCase(p3, wrongOpt)).tone, 'trap');

  assert.equal(
    buildGraderCaptainReaction({ presetTitleAr: 'تحليل', methodologyScore10: 8, scienceScore10: 8 }).tone,
    'success',
  );
  const lowMethodo = buildGraderCaptainReaction({
    presetTitleAr: 'تحليل',
    methodologyScore10: 4,
    scienceScore10: 8,
    firstFailedStepLabelAr: 'الاستنتاج',
  });
  assert.equal(lowMethodo.tone, 'trap');
  assert.ok(lowMethodo.messageAr.includes('الاستنتاج'));

  assert.equal(
    buildMethodoRecallCaptainReaction({
      questionAr: 'سؤال',
      exerciseIndex: 1,
      matchedCount: 4,
      totalCount: 5,
      coveragePct: 80,
    }).tone,
    'success',
  );
  assert.equal(
    buildMethodoRecallCaptainReaction({
      questionAr: 'سؤال',
      exerciseIndex: 1,
      matchedCount: 1,
      totalCount: 5,
      coveragePct: 20,
    }).tone,
    'trap',
  );
});

test('Lot 1 ONEC written flaws: catches vague يؤثر and does not force conclusion on pure فسّر', () => {
  const vagueConclusion = detectWrittenMethodologyFlaw({
    answerText: 'تمثل الوثيقة تغيّرات النشاط من 100% إلى 20% ومنه نستنتج أن الدواء يؤثر على الإنزيم.',
    consigneTextAr: 'حلّل نتائج الوثيقة 1 ثم استنتج',
    taskTypeId: 'chk_analyse',
  });
  assert.equal(vagueConclusion?.code, 'VAGUE_AFFECT_VERB');
  assert.ok(vagueConclusion?.alertAr.includes('يؤثر'));

  const directionalConclusion = detectWrittenMethodologyFlaw({
    answerText: 'تمثل الوثيقة تغيّرات النشاط من 100% إلى 20% ومنه نستنتج أن الدواء يثبّط نشاط الإنزيم.',
    consigneTextAr: 'حلّل نتائج الوثيقة 1 ثم استنتج',
    taskTypeId: 'chk_analyse',
  });
  assert.equal(directionalConclusion, null);

  // Pure فسّر without conclusion marker must NOT trigger MISSING_LOGICAL_CONNECTOR
  const pureInterpret = detectWrittenMethodologyFlaw({
    answerText:
      'نلاحظ تراجع النشاط الإنزيمي عند الأميلاز الطافر ويعود ذلك إلى استبدال التريبتوفان بالألانين في موقع التثبيت مما يمنع تشكل الروابط الانتقالية.',
    consigneTextAr: 'فسّر انخفاض النشاط الإنزيمي للأميلاز الطافر',
    taskTypeId: 'chk_interpret',
  });
  assert.equal(pureInterpret, null);
});

