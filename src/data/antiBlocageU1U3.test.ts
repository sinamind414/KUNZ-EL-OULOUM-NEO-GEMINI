// src/data/antiBlocageU1U3.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ELECTROPHORESIS_DRILLS,
  ELECTROPHORESIS_GOLDEN_RULES,
  HARD_EXERCISE_CARDS_U1_U3,
  HOW_TO_DEDUCE_CHALLENGES,
  scoreDeduceChoice,
  scoreElectrophoresisAnswer,
} from './antiBlocageU1U3';

test('Bloc 1: contains exactly 5 ONEC deduction challenges with 1 correct choice each', () => {
  assert.equal(HOW_TO_DEDUCE_CHALLENGES.length, 5);
  for (const ch of HOW_TO_DEDUCE_CHALLENGES) {
    assert.equal(ch.choices.length, 3);
    const correctCount = ch.choices.filter((c) => c.isCorrect).length;
    assert.equal(correctCount, 1, `Challenge ${ch.id} must have exactly 1 correct choice`);
  }
});

test('Bloc 1: exact scientific ONEC symbols and Coach Sina scoring', () => {
  // Défi 1: C is correct, A is vague trap
  const d1 = HOW_TO_DEDUCE_CHALLENGES[0];
  assert.ok(d1.observationAr.includes('ADN'));
  assert.equal(scoreDeduceChoice(d1, 'A').isCorrect, false);
  assert.ok(scoreDeduceChoice(d1, 'A').feedbackAr.includes('فخ باريم ONEC'));
  assert.equal(scoreDeduceChoice(d1, 'C').isCorrect, true);
  assert.ok(scoreDeduceChoice(d1, 'C').feedbackAr.includes('الاستنساخ'));

  // Défi 2: A is correct, contains ARNt
  const d2 = HOW_TO_DEDUCE_CHALLENGES[1];
  assert.ok(d2.observationAr.includes('ARNt'));
  assert.equal(scoreDeduceChoice(d2, 'A').isCorrect, true);

  // Défi 3: B is correct, contains S-S and β-مركابتوإيثانول
  const d3 = HOW_TO_DEDUCE_CHALLENGES[2];
  assert.ok(d3.observationAr.includes('(S-S)'));
  assert.ok(d3.observationAr.includes('β-مركابتوإيثانول'));
  assert.equal(scoreDeduceChoice(d3, 'B').isCorrect, true);

  // Défi 4: A is correct, contains 37°C
  const d4 = HOW_TO_DEDUCE_CHALLENGES[3];
  assert.ok(d4.observationAr.includes('37°C'));
  assert.equal(scoreDeduceChoice(d4, 'A').isCorrect, true);

  // Défi 5: B is correct, contains Vmax
  const d5 = HOW_TO_DEDUCE_CHALLENGES[4];
  assert.ok(d5.observationAr.includes('Vmax'));
  assert.equal(scoreDeduceChoice(d5, 'B').isCorrect, true);
});

test('Bloc 2: electrophoresis golden rules (3 lines) and 4 cases including Glu pH=2 BAC trap', () => {
  assert.equal(ELECTROPHORESIS_GOLDEN_RULES.length, 3);
  assert.equal(ELECTROPHORESIS_DRILLS.length, 4);

  // Case 1: Glu (pHi 3.22) at pH 6 -> negative (-) -> anode (+)
  const c1 = ELECTROPHORESIS_DRILLS[0];
  assert.ok(c1.caseTitleAr.includes('حمض الغلوتاميك'));
  assert.equal(scoreElectrophoresisAnswer(c1, 'anode_pos').isCorrect, true);
  assert.equal(scoreElectrophoresisAnswer(c1, 'cathode_neg').isCorrect, false);

  // Case 2: BAC TRAP! Glu (pHi 3.22) at pH 2 -> positive (+) -> cathode (-)
  const c2 = ELECTROPHORESIS_DRILLS[1];
  assert.equal(c2.isBacTrap, true);
  assert.equal(c2.pHi, 3.22);
  assert.equal(c2.mediumPh, 2);
  const c2Res = scoreElectrophoresisAnswer(c2, 'cathode_neg');
  assert.equal(c2Res.isCorrect, true);
  assert.equal(c2Res.correctPole, 'cathode_neg');
  assert.ok(c2Res.explanationAr.includes('pH الوسط (2) < pHi (3.22)'));

  // Case 3: Lys (pHi 9.74) at pH 6 -> cathode (-)
  const c3 = ELECTROPHORESIS_DRILLS[2];
  assert.equal(scoreElectrophoresisAnswer(c3, 'cathode_neg').isCorrect, true);
  assert.ok(c3.onecExplanationAr.includes('-NH2 ← -NH3+'));

  // Case 4: Ala (pHi 6.00) at pH 6 -> center (0)
  const c4 = ELECTROPHORESIS_DRILLS[3];
  assert.equal(scoreElectrophoresisAnswer(c4, 'center_neutral').isCorrect, true);
});

test('Bloc 3: 3 flash cards U1, U2, U3 with verbatim ONEC references', () => {
  assert.equal(HARD_EXERCISE_CARDS_U1_U3.length, 3);
  const [u1, u2, u3] = HARD_EXERCISE_CARDS_U1_U3;

  assert.equal(u1.unit, 'U1');
  assert.equal(u1.keyPointsAr.length, 3);
  assert.ok(u1.keyPointsAr[0].includes('ARNm'));
  assert.ok(u1.keyPointsAr[1].includes('ARNt'));
  assert.ok(u1.fatalTrapAr?.includes('ADN'));

  assert.equal(u2.unit, 'U2');
  assert.equal(u2.keyPointsAr.length, 3);
  assert.ok(u2.keyPointsAr[0].includes('Glu-'));
  assert.ok(u2.keyPointsAr[0].includes('Lys+'));
  assert.ok(u2.keyPointsAr[1].includes('حمض الغلوتاميك'));
  assert.ok(u2.keyPointsAr[2].includes('-COO-'));

  assert.equal(u3.unit, 'U3');
  assert.equal(u3.keyPointsAr.length, 4);
  assert.ok(u3.keyPointsAr[1].includes('(ES)'));
  assert.ok(u3.keyPointsAr[2].includes('(P)'));
  assert.ok(u3.keyPointsAr[3].includes('37°C'));
});
