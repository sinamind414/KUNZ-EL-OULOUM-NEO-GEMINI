import test from 'node:test';
import assert from 'node:assert/strict';
import { validateAnswer } from './ValidationEngine';

test('Item 4 (ONEC Unit 5 alignment): accepts official Algerian PPSE on neuromuscular junction with zero critical penalty', () => {
  const answerWithPpse =
    'يتثبت الأستيل كولين على القنوات المبوبة كيميائياً في الغشاء بعد المشبكي للوحة المحركة، مما يؤدي إلى دخول شوارد Na+ وتولّد PPSE (كمون بعد مشبكي منبّه) ينتشر ليسبّب تقلّص العضلة.';

  const res = validateAnswer(answerWithPpse, {
    docType: 'qualitative',
    actionVerb: 'interpret',
    isNeuromuscular: true,
    domain: 'nerveux',
    expectedTargets: ['الأستيل كولين', 'PPSE', 'Na+'],
  });

  assert.equal(
    res.errors.some((e) => e.code === 'WRONG_PPM_PPSE'),
    false,
    'PPSE must NEVER be penalized as WRONG_PPM_PPSE on Algerian BAC neuromuscular answers',
  );
  assert.equal(
    res.errors.some((e) => e.code === 'MISSING_PPM'),
    false,
    'PPSE satisfies the postsynaptic potential check alongside PPM',
  );
  assert.ok(res.matchedLois.includes(3), 'Loi 3 should be matched positively for PPSE');
});

test('Item 4 (ONEC Unit 5 alignment): also accepts PPM (كمون اللوحة المحركة) positively', () => {
  const answerWithPpm =
    'يتثبت الأستيل كولين على القنوات المبوبة كيميائياً مما يسبّب دخول شوارد Na+ وتولّد كمون اللوحة المحركة (PPM) فيتولّد كمون عمل عضلي.';

  const res = validateAnswer(answerWithPpm, {
    docType: 'qualitative',
    actionVerb: 'interpret',
    isNeuromuscular: true,
    domain: 'nerveux',
  });

  assert.equal(
    res.errors.some((e) => e.code === 'WRONG_PPM_PPSE' || e.code === 'MISSING_PPM'),
    false,
  );
  assert.ok(res.matchedLois.includes(3));
});
