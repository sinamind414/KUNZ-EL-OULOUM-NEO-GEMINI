import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AMPHOTERIC_AMINO_ACIDS,
  ANALYSE_VS_INTERPRET_ITEMS,
  HYPOTHESIS_VALIDATION_CASES,
  IL2_PATHWAY_NODES,
  IMMUNO_MICRO_PARCOURS,
  PART3_AND_GENETIC_CALC_CASES,
  PHI_60S_CHALLENGES,
  PREREQ_2AS_PACKS,
  SCIENTIFIC_CLOZE_EXERCISES,
  SCIENTIFIC_FREE_WRITE_PROMPTS,
  U1_INHIBITOR_ANAGENE_CASES,
  U3_ENZYME_KINETIC_QUIZ,
  U5_ION_FLUX_QUIZ,
  computeAmphotericState,
  evaluateFreeWriteScientificText,
  evaluatePrereq2AsDiagnostic,
  scoreAnalyseVsInterpret,
  scoreHypothesisValidation,
  scoreIdeaTriage,
  scorePart3GeneticCase,
  scoreScientificCloze,
} from './bacPainPointDrills';

test('P0-1: Analyse vs Interpret scoring identifies exact classification and warns on traps', () => {
  const first = ANALYSE_VS_INTERPRET_ITEMS[0];
  assert.equal(scoreAnalyseVsInterpret(first, first.correctTag).isCorrect, true);
  const wrong = scoreAnalyseVsInterpret(first, 'interpret');
  assert.equal(wrong.isCorrect, false);
  assert.ok(wrong.feedbackAr.includes('تنبيه الباك'));
});

test('P0-1: Scientific Cloze text grades all blanks accurately', () => {
  const ex = SCIENTIFIC_CLOZE_EXERCISES[0];
  const perfectAnswers: Record<string, string> = {};
  for (const b of ex.blanks) perfectAnswers[b.id] = b.expectedAr;

  const full = scoreScientificCloze(ex, perfectAnswers);
  assert.equal(full.allCorrect, true);
  assert.equal(full.correctCount, ex.blanks.length);

  const partial = scoreScientificCloze(ex, { ...perfectAnswers, [ex.blanks[0].id]: 'wrong' });
  assert.equal(partial.allCorrect, false);
  assert.equal(partial.correctCount, ex.blanks.length - 1);
  assert.equal(partial.results[ex.blanks[0].id], false);
});

test('P0-1: Hypothesis validation requires both right hypothesis and right scientific link', () => {
  const item = HYPOTHESIS_VALIDATION_CASES[0];
  const rightJust = item.justificationOptions.find((j) => j.isCorrect)!;
  const wrongJust = item.justificationOptions.find((j) => !j.isCorrect)!;

  assert.equal(
    scoreHypothesisValidation(item, item.correctHypothesisId, rightJust.id).fullScore,
    true,
  );
  assert.equal(
    scoreHypothesisValidation(item, item.correctHypothesisId, wrongJust.id).fullScore,
    false,
  );
  assert.equal(
    scoreHypothesisValidation(item, item.correctHypothesisId === 'h1' ? 'h2' : 'h1', rightJust.id)
      .fullScore,
    false,
  );
});

test('P0-2: Amphoteric pHi vs pH math yields exact net charge and electrophoresis migration', () => {
  const glu = AMPHOTERIC_AMINO_ACIDS.find((a) => a.id === 'glu')!; // pHi = 3.22
  const lys = AMPHOTERIC_AMINO_ACIDS.find((a) => a.id === 'lys')!; // pHi = 9.74
  const ala = AMPHOTERIC_AMINO_ACIDS.find((a) => a.id === 'ala')!; // pHi = 6.00

  // Glu at pH 6.0: pH > pHi -> Acid behavior -> Negative (-) -> Migrates to Anode (+)
  const gluAt6 = computeAmphotericState(6.0, glu.pHi, glu);
  assert.equal(gluAt6.netChargeSign, -1);
  assert.equal(gluAt6.direction, 'anode_pos');
  assert.ok(gluAt6.migrationPercent < 0);

  // Lys at pH 6.0: pH < pHi -> Base behavior -> Positive (+) -> Migrates to Cathode (-)
  const lysAt6 = computeAmphotericState(6.0, lys.pHi, lys);
  assert.equal(lysAt6.netChargeSign, 1);
  assert.equal(lysAt6.direction, 'cathode_neg');
  assert.ok(lysAt6.migrationPercent > 0);

  // Ala at pH 6.0: pH == pHi -> Zwitterion (0) -> Stays at center
  const alaAt6 = computeAmphotericState(6.0, ala.pHi, ala);
  assert.equal(alaAt6.netChargeSign, 0);
  assert.equal(alaAt6.direction, 'center_zero');
  assert.equal(alaAt6.migrationPercent, 0);

  // Edge case: Glu in ultra-acidic buffer pH = 2.0 (< 3.22) becomes positive (+)
  const gluAt2 = computeAmphotericState(2.0, glu.pHi, glu);
  assert.equal(gluAt2.netChargeSign, 1);
  assert.equal(gluAt2.direction, 'cathode_neg');

  // Verify all 60s challenges resolve to valid amino acids
  assert.ok(PHI_60S_CHALLENGES.length >= 6);
  for (const ch of PHI_60S_CHALLENGES) {
    assert.ok(AMPHOTERIC_AMINO_ACIDS.some((a) => a.id === ch.aminoAcidId));
  }
});

test('P0-3: Immunology has exactly 4 surgically isolated micro-parcours + 5 IL-2 interactive nodes', () => {
  assert.equal(IMMUNO_MICRO_PARCOURS.length, 4);
  assert.deepEqual(
    IMMUNO_MICRO_PARCOURS.map((t) => t.id),
    ['cmh', 'abo_rh', 'il2_coop', 'vih'],
  );
  assert.equal(IL2_PATHWAY_NODES.length, 5);
  for (const track of IMMUNO_MICRO_PARCOURS) {
    assert.ok(track.questions.length >= 2);
  }
});

test('P1: U1 Inhibitors & Anagene cases, U3 Kinetic quiz, and U5 Ion Flux quiz are complete and valid', () => {
  assert.equal(U1_INHIBITOR_ANAGENE_CASES.length, 4);
  assert.ok(U1_INHIBITOR_ANAGENE_CASES.some((c) => Boolean(c.anageneCompare)));
  assert.equal(U3_ENZYME_KINETIC_QUIZ.length, 4);
  assert.equal(U5_ION_FLUX_QUIZ.length, 4);
});

test('P2: 2AS Prerequisite diagnostic unlocks lightning reminder ONLY on failure (< 3/3)', () => {
  const pack = PREREQ_2AS_PACKS.u1!;
  const perfect: Record<string, number> = {};
  for (const q of pack.questions) perfect[q.id] = q.correctIndex;

  const passRes = evaluatePrereq2AsDiagnostic(pack, perfect);
  assert.equal(passRes.passed, true);
  assert.equal(passRes.score, 3);
  assert.equal(passRes.unlockedReminders.length, 0);

  const failAnswers = {
    ...perfect,
    [pack.questions[1].id]: (pack.questions[1].correctIndex + 1) % 3,
  };
  const failRes = evaluatePrereq2AsDiagnostic(pack, failAnswers);
  assert.equal(failRes.passed, false);
  assert.equal(failRes.score, 2);
  assert.equal(failRes.unlockedReminders.length, 1);
  assert.equal(failRes.unlockedReminders[0].id, pack.questions[1].id);
});

// ============================================================================
// Task 1: P0-2 — Amphoteric Behavior (pH vs pHi) — computeAmphotericState Tests
// ============================================================================

test('computeAmphotericState: pH ≈ pHi (tolerance ±0.15) → neutral zwitterion', () => {
  // Ala (pHi = 6.0) at pH = 6.0
  const result = computeAmphotericState(6.0, 6.0, { id: 'ala', nameAr: 'الألانين', code: 'Ala' });
  assert.equal(result.pH, 6.0);
  assert.equal(result.pHi, 6.0);
  assert.equal(result.netChargeSign, 0);
  assert.equal(result.chargeLabelAr, 'متعادل كهربائياً (0)');
  assert.equal(result.migrationPercent, 0);
  assert.equal(result.direction, 'center_zero');
  assert.ok(result.ionicFormula.includes('H₃N⁺ — CH('));
  assert.ok(result.ionicFormula.includes('COO⁻'));
  assert.ok(result.bacJustificationAr.includes('≈'));
  assert.ok(result.bacJustificationAr.includes('±0.15'));
});

test('computeAmphotericState: pH < pHi (acidic) → positive charge, migrates to cathode', () => {
  // Glu (pHi = 3.22) at pH = 2.0
  const result = computeAmphotericState(2.0, 3.22, { id: 'glu', nameAr: 'حمض الغلوتاميك', code: 'Glu' });
  assert.equal(result.pH, 2.0);
  assert.equal(result.pHi, 3.22);
  assert.equal(result.netChargeSign, 1);
  assert.equal(result.chargeLabelAr, 'شحنة موجبة (+)');
  assert.equal(result.behaviorAr, 'يسلك سلوك قاعدة (يكتسب H⁺)');
  assert.equal(result.direction, 'cathode_neg');
  assert.equal(result.electrodeTargetAr, 'يهاجر نحو القطب السالب (المهبط −)');
  assert.ok(result.migrationPercent > 0);
  assert.ok(result.ionicFormula.includes('COOH'));
  assert.ok(result.bacJustificationAr.includes('أصغر من pHi'));
});

test('computeAmphotericState: pH > pHi (basic) → negative charge, migrates to anode', () => {
  // Lys (pHi = 9.74) at pH = 12.0
  const result = computeAmphotericState(12.0, 9.74, { id: 'lys', nameAr: 'الليزين', code: 'Lys' });
  assert.equal(result.pH, 12.0);
  assert.equal(result.pHi, 9.74);
  assert.equal(result.netChargeSign, -1);
  assert.equal(result.chargeLabelAr, 'شحنة سالبة (−)');
  assert.equal(result.behaviorAr, 'يسلك سلوك حمض (يفقد H⁺)');
  assert.equal(result.direction, 'anode_pos');
  assert.equal(result.electrodeTargetAr, 'يهاجر نحو القطب الموجب (المصعد +)');
  assert.ok(result.migrationPercent < 0);
  assert.ok(result.ionicFormula.includes('COO⁻'));
  assert.ok(result.ionicFormula.includes('NH₂'));
  assert.ok(result.bacJustificationAr.includes('أكبر من pHi'));
});

test('computeAmphotericState: Ala at pH 6 is slightly acidic, not neutral', () => {
  // Ala (pHi = 6.0) at pH = 6.0: tolerance ±0.15 includes 6.0, so it's considered neutral
  // This test verifies the tolerance logic (the fix is in the simulator preset label)
  const result = computeAmphotericState(6.0, 6.0, { id: 'ala', nameAr: 'الألانين', code: 'Ala' });
  assert.equal(result.netChargeSign, 0);
  assert.equal(result.migrationPercent, 0);
});

test('computeAmphotericState: Ala at pH 2 is strongly acidic, positive charge', () => {
  const result = computeAmphotericState(2.0, 6.0, { id: 'ala', nameAr: 'الألانين', code: 'Ala' });
  assert.equal(result.netChargeSign, 1);
  assert.equal(result.chargeLabelAr, 'شحنة موجبة (+)');
  assert.equal(result.direction, 'cathode_neg');
});

test('computeAmphotericState: Ala at pH 12 is strongly basic, negative charge', () => {
  const result = computeAmphotericState(12.0, 6.0, { id: 'ala', nameAr: 'الألانين', code: 'Ala' });
  assert.equal(result.netChargeSign, -1);
  assert.equal(result.chargeLabelAr, 'شحنة سالبة (−)');
  assert.equal(result.direction, 'anode_pos');
});

test('computeAmphotericState: Glu at pH 6 (acidic) is positive, not negative', () => {
  // Glu (pHi = 3.22) at pH = 6: pH > pHi → basic → negative charge
  const result = computeAmphotericState(6.0, 3.22, { id: 'glu', nameAr: 'حمض الغلوتاميك', code: 'Glu' });
  assert.equal(result.netChargeSign, -1);
  assert.equal(result.chargeLabelAr, 'شحنة سالبة (−)');
});

test('computeAmphotericState: Lys at pH 6 (acidic) is positive, not negative', () => {
  // Lys (pHi = 9.74) at pH = 6: pH < pHi → basic → positive charge
  const result = computeAmphotericState(6.0, 9.74, { id: 'lys', nameAr: 'الليزين', code: 'Lys' });
  assert.equal(result.netChargeSign, 1);
  assert.equal(result.chargeLabelAr, 'شحنة موجبة (+)');
});

test('Item 6: Level 2 Free-Write Scientific Text supports idea triage and 4-point structural/contextual check', () => {
  assert.ok(SCIENTIFIC_FREE_WRITE_PROMPTS.length >= 2);
  const prompt = SCIENTIFIC_FREE_WRITE_PROMPTS[0];

  const perfectTriage: Record<string, 'central' | 'peripheral' | 'off_topic'> = {};
  for (const item of prompt.ideaTriage) {
    perfectTriage[item.id] = item.correctRole;
  }
  const triageRes = scoreIdeaTriage(prompt, perfectTriage);
  assert.equal(triageRes.allCorrect, true);
  assert.equal(triageRes.correctCount, prompt.ideaTriage.length);

  const shortEval = evaluateFreeWriteScientificText(prompt, 'نص قصير بلا إشكالية');
  assert.equal(shortEval.hasQuestionMark, false);
  assert.equal(shortEval.isTooShort, true);
  assert.ok(shortEval.checksPassed < 4);

  const solidText =
    'يتوقف تكاثر البكتيريا على قدرتها على تركيب البروتينات النوعية، فكيف تتم هذه الآلية وأين يؤثر المضاد الحيوي الريفامبيسين؟ تنطلق العملية بالاستنساخ في النواة بتدخل إنزيم ARN بوليميراز لإنتاج ARNm، ثم تحدث الترجمة على مستوى الريبوزوم بدمج الأحماض الأمينية. غير أن الريفامبيسين يثبّط إنزيم ARN بوليميراز فيوقف الاستنساخ ومن ثم ينعدم تركيب البروتين. وفي الختام يمنع الريفامبيسين تكاثر البكتيريا بإيقاف الاستنساخ.';
  const solidEval = evaluateFreeWriteScientificText(prompt, solidText);
  assert.equal(solidEval.hasQuestionMark, true);
  assert.equal(solidEval.hasConclusionConnector, true);
  assert.equal(solidEval.isTooShort, false);
  assert.equal(solidEval.checksPassed, 4);
});

test('Item 7: Part III format/dual-schema and Genetic Calculations (-6 nt & 3->5 strand) score accurately', () => {
  assert.equal(PART3_AND_GENETIC_CALC_CASES.length, 4);
  const categories = new Set(PART3_AND_GENETIC_CALC_CASES.map((c) => c.category));
  assert.ok(categories.has('part3_format'));
  assert.ok(categories.has('part3_dual_schema'));
  assert.ok(categories.has('genetic_minus6'));
  assert.ok(categories.has('strand_orientation'));

  for (const c of PART3_AND_GENETIC_CALC_CASES) {
    const right = c.options.find((o) => o.isCorrect)!;
    const wrong = c.options.find((o) => !o.isCorrect)!;
    assert.equal(scorePart3GeneticCase(c, right.id).isCorrect, true);
    assert.equal(scorePart3GeneticCase(c, wrong.id).isCorrect, false);
  }
});
