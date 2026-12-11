import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateActiveReading,
  evaluatePlanStepsLive,
  getAllExerciseSegments,
  getTargetSegments,
  isTargetCategory,
  pickNextHintSegment,
  type HighlightCategory,
} from './activeReadingEngine';
import {
  DIAGNOSTIC_CASE_PKD_PARTS,
  LAB_ACTIVE_READING_EXERCISES,
  LAB_ACTIVE_READING_MAP,
} from '../data/activeReadingExercises';
import { LAB_EXERCISES } from './methodologyLabEngine';

test('all 8 MethodologyLab exercises and 3 diagnostic PKD parts are cleanly annotated', () => {
  assert.equal(LAB_ACTIVE_READING_EXERCISES.length, LAB_EXERCISES.length);
  for (const labEx of LAB_EXERCISES) {
    const mapped = LAB_ACTIVE_READING_MAP[labEx.id];
    assert.ok(mapped, `Missing active reading annotation for ${labEx.id}`);
  }

  assert.equal(DIAGNOSTIC_CASE_PKD_PARTS.length, 3);
  const allExercises = [
    ...LAB_ACTIVE_READING_EXERCISES,
    ...DIAGNOSTIC_CASE_PKD_PARTS,
  ];

  for (const ex of allExercises) {
    const segs = getAllExerciseSegments(ex);
    const targets = getTargetSegments(ex);
    assert.ok(targets.length >= 3, `${ex.id} should have at least 3 target keywords`);
    assert.ok(ex.planSteps.length >= 2, `${ex.id} should have at least 2 plan steps`);

    const stepIds = new Set(ex.planSteps.map((s) => s.id));
    const seenIds = new Set<string>();
    for (const seg of segs) {
      assert.equal(seenIds.has(seg.id), false, `Duplicate segment id ${seg.id} in ${ex.id}`);
      seenIds.add(seg.id);
      if (isTargetCategory(seg.role)) {
        assert.ok(seg.whyAr && seg.whyAr.trim().length > 10, `Missing whyAr for ${seg.id} in ${ex.id}`);
      }
      if (seg.planStepId) {
        assert.equal(stepIds.has(seg.planStepId), true, `Unknown planStepId ${seg.planStepId} in ${ex.id}`);
      }
    }
  }
});

test('evaluateActiveReading scores exact matches, wrong categories, distractors, and hints accurately', () => {
  const ex = DIAGNOSTIC_CASE_PKD_PARTS[0]; // Part 1 of PKD case
  const targets = getTargetSegments(ex);

  // 1. Empty selection
  const emptyEval = evaluateActiveReading(ex, {});
  assert.equal(emptyEval.tier, 'empty');
  assert.equal(emptyEval.accuracyPct, 0);
  assert.equal(emptyEval.missedCount, targets.length);

  // 2. Perfect selection (all targets with exact category)
  const perfectSelections: Record<string, HighlightCategory> = {};
  for (const t of targets) {
    if (isTargetCategory(t.role)) {
      perfectSelections[t.id] = t.role;
    }
  }
  const perfectEval = evaluateActiveReading(ex, perfectSelections);
  assert.equal(perfectEval.tier, 'mastered');
  assert.equal(perfectEval.accuracyPct, 100);
  assert.equal(perfectEval.exactCount, targets.length);
  assert.equal(perfectEval.missedCount, 0);
  assert.equal(perfectEval.distractorCount, 0);

  // 3. Mixed selection: 1 wrong category + 1 distractor clicked + 1 assisted hint
  const mixedSelections: Record<string, HighlightCategory> = {
    ...perfectSelections,
    p1_ctx1: 'data', // expected 'context' -> wrong_category (0.5)
    p1_dist1: 'data', // distractor (-0.25)
  };
  const assisted = new Set<string>(['p1_c1']); // assisted exact (0.65)
  const mixedEval = evaluateActiveReading(ex, mixedSelections, assisted);
  assert.equal(mixedEval.wrongCategoryCount, 1);
  assert.equal(mixedEval.distractorCount, 1);
  assert.equal(mixedEval.assistedCount, 1);
  assert.equal(mixedEval.segmentDetails['p1_ctx1'].status, 'wrong_category');
  assert.equal(mixedEval.segmentDetails['p1_dist1'].status, 'distractor_clicked');
  assert.ok(mixedEval.accuracyPct > 50 && mixedEval.accuracyPct < 90);
});

test('pickNextHintSegment prioritizes verbs & constraints first and returns null once complete', () => {
  const ex = LAB_ACTIVE_READING_MAP['lab_analyse_rifampicine'];
  const selections: Record<string, HighlightCategory> = {};

  const firstHint = pickNextHintSegment(ex, selections);
  assert.ok(firstHint);
  assert.equal(firstHint.role, 'verb');

  // Fill all targets and ensure next hint is null
  for (const seg of getTargetSegments(ex)) {
    if (isTargetCategory(seg.role)) {
      selections[seg.id] = seg.role;
    }
  }
  assert.equal(pickNextHintSegment(ex, selections), null);
});

test('evaluatePlanStepsLive ticks off methodology steps in real time as the student writes', () => {
  const part2 = DIAGNOSTIC_CASE_PKD_PARTS[1];

  const initial = evaluatePlanStepsLive(part2.planSteps, '');
  assert.equal(initial.every((s) => !s.satisfied), true);

  const strongDraft =
    'يمثّل الشكل أ الأليل العادي وغير العادي: عند السليم Arg-Leu-Val-Leu وعند المصاب حذف 3 نيكليوتيدات GAC في الموضع 29076 أدى لحذف Leu. نستنتج أن سبب مرض التكيس الكلوي طفرة في PKD1، وهذه النتائج تؤكد صحة الفرضية 1 وتنفي الفرضية 2.';
  const checked = evaluatePlanStepsLive(part2.planSteps, strongDraft, {
    p2_c1: 'constraint',
  });
  assert.equal(checked.every((s) => s.satisfied), true);
  assert.equal(
    checked.find((s) => s.id === 'p2_validate')?.linkedMatched,
    true,
  );
});
