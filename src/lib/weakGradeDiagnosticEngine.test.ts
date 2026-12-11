// src/lib/weakGradeDiagnosticEngine.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WEAK_GRADE_QUESTIONS,
  diagnoseWeakGradeCause,
} from './weakGradeDiagnosticEngine';

test('weak-grade 60s diagnostic has 5 behavioral questions and routes to matching workshop', () => {
  assert.equal(WEAK_GRADE_QUESTIONS.length, 5);

  const distractionResult = diagnoseWeakGradeCause({
    'wg-q1': 'wg-q1-a',
    'wg-q4': 'wg-q4-b',
    'wg-q5': 'wg-q5-c',
  });
  assert.equal(distractionResult.causeId, 'distraction');
  assert.equal(distractionResult.prescriptionAction, 'active_session_15m');

  const verbResult = diagnoseWeakGradeCause({
    'wg-q2': 'wg-q2-a',
    'wg-q3': 'wg-q3-c',
    'wg-q5': 'wg-q5-a',
  });
  assert.equal(verbResult.causeId, 'verb_confusion');
  assert.equal(verbResult.prescriptionAction, 'decomposer');

  const comfortResult = diagnoseWeakGradeCause({
    'wg-q1': 'wg-q1-b',
    'wg-q3': 'wg-q3-b',
    'wg-q4': 'wg-q4-a',
  });
  assert.equal(comfortResult.causeId, 'comfort_zone');
  assert.equal(comfortResult.prescriptionAction, 'paper_challenge_25m');
});
