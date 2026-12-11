import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MANHADJIYA_STEPS,
  STUDENT_LEVELS,
  getAllowedDomainsForLevel,
  getAllowedUnitsForLevel,
  getDrillStepLabelAr,
  getInitialDomainDrillStep,
  getManhadjiyaStepLabelAr,
  getNextManhadjiyaStep,
  getNextStepAfterRubrique,
  getPreviousGuidedLocation,
  getPreviousManhadjiyaStep,
  getPreviousStep,
  getStepNumber,
  isDomainAllowedForLevel,
  isUnitAllowedForLevel,
  resolveInitialFlowState,
  resolveManhadjiyaSwipe,
} from './guidedFlow';

test('defines strictly 2 official BAC streams that filter curriculum domains and units', () => {
  assert.equal(STUDENT_LEVELS.length, 2);
  assert.deepEqual(getAllowedDomainsForLevel('3as_se'), ['d1', 'd2', 'd3']);
  assert.deepEqual(getAllowedDomainsForLevel('3as_math'), ['d1']);

  assert.equal(isDomainAllowedForLevel('3as_math', 'd3'), false);
  assert.equal(isDomainAllowedForLevel('3as_se', 'd3'), true);
  assert.equal(isUnitAllowedForLevel('3as_math', 'u5'), false);
  assert.equal(isUnitAllowedForLevel('3as_math', 'u6'), false);
  assert.deepEqual(getAllowedUnitsForLevel('3as_math'), ['u1', 'u2', 'u3', 'u4']);
});

test('navigates cleanly through the 4-step mechanical flow and back transitions', () => {
  assert.equal(getStepNumber('level'), 1);
  assert.equal(getStepNumber('rubrique'), 2);
  assert.equal(getStepNumber('domain'), 3);
  assert.equal(getStepNumber('workspace'), 4);

  // Lessons and Taalam pass through Screen 3 (Domain Selection)
  assert.equal(getNextStepAfterRubrique('lessons'), 'domain');
  assert.equal(getNextStepAfterRubrique('taalam'), 'domain');
  // Manhadjiya and Takadoumi go straight to their focused workspace (zero extra launchpad friction)
  assert.equal(getNextStepAfterRubrique('manhadjiya'), 'workspace');
  assert.equal(getNextStepAfterRubrique('takadoumi'), 'workspace');

  assert.equal(getPreviousStep('workspace', 'taalam'), 'domain');
  assert.equal(getPreviousStep('workspace', 'manhadjiya'), 'rubrique');
  assert.equal(getPreviousStep('workspace', 'takadoumi'), 'rubrique');
  assert.equal(getPreviousStep('domain', 'lessons'), 'rubrique');
  assert.equal(getPreviousStep('rubrique', 'manhadjiya'), 'level');
});

test('steps cleanly through the 4 Manhadjiya stages (understand, apply, evaluate, lab)', () => {
  assert.equal(MANHADJIYA_STEPS.length, 4);
  assert.equal(getManhadjiyaStepLabelAr('understand'), 'فهم');
  assert.equal(getManhadjiyaStepLabelAr('apply'), 'تطبيق');
  assert.equal(getManhadjiyaStepLabelAr('evaluate'), 'تقييم');
  assert.equal(getManhadjiyaStepLabelAr('lab'), 'المختبر');

  assert.equal(getNextManhadjiyaStep('understand'), 'apply');
  assert.equal(getNextManhadjiyaStep('apply'), 'evaluate');
  assert.equal(getNextManhadjiyaStep('evaluate'), 'lab');
  assert.equal(getNextManhadjiyaStep('lab'), null);

  assert.equal(getPreviousManhadjiyaStep('lab'), 'evaluate');
  assert.equal(getPreviousManhadjiyaStep('evaluate'), 'apply');
  assert.equal(getPreviousManhadjiyaStep('apply'), 'understand');
  assert.equal(getPreviousManhadjiyaStep('understand'), null);
});

test('shows one-time stream picker for first visit, remembers saved stream on return, and supports ?autostart=1', () => {
  const fresh = resolveInitialFlowState(null, '');
  assert.equal(fresh.step, 'level');
  assert.equal(fresh.level, '3as_se');

  const returningSe = resolveInitialFlowState('3as_se', '');
  assert.equal(returningSe.step, 'rubrique');
  assert.equal(returningSe.level, '3as_se');

  const returningMath = resolveInitialFlowState('3as_math', '');
  assert.equal(returningMath.step, 'rubrique');
  assert.equal(returningMath.level, '3as_math');

  const auto = resolveInitialFlowState(null, '?autostart=1');
  assert.equal(auto.step, 'rubrique');
  assert.equal(auto.level, '3as_se');
});

test('resolves RTL swipe gestures cleanly across understand, apply, evaluate, and lab', () => {
  // RTL swipe right (deltaX > 0) advances to next step
  assert.equal(
    resolveManhadjiyaSwipe('understand', { deltaX: 80, deltaY: 10, durationMs: 220 }),
    'apply',
  );
  assert.equal(
    resolveManhadjiyaSwipe('apply', { deltaX: 90, deltaY: -12, durationMs: 260 }),
    'evaluate',
  );
  assert.equal(
    resolveManhadjiyaSwipe('evaluate', { deltaX: 90, deltaY: 0, durationMs: 200 }),
    'lab',
  );
  assert.equal(
    resolveManhadjiyaSwipe('lab', { deltaX: 90, deltaY: 0, durationMs: 200 }),
    null,
  );

  // RTL swipe left (deltaX < 0) returns to previous step
  assert.equal(
    resolveManhadjiyaSwipe('lab', { deltaX: -85, deltaY: 8, durationMs: 210 }),
    'evaluate',
  );
  assert.equal(
    resolveManhadjiyaSwipe('evaluate', { deltaX: -85, deltaY: 8, durationMs: 210 }),
    'apply',
  );
  assert.equal(
    resolveManhadjiyaSwipe('apply', { deltaX: -72, deltaY: 5, durationMs: 180 }),
    'understand',
  );
  assert.equal(
    resolveManhadjiyaSwipe('understand', { deltaX: -95, deltaY: 0, durationMs: 180 }),
    null,
  );

  // Ignores short drags and mostly-vertical page scrolls
  assert.equal(
    resolveManhadjiyaSwipe('understand', { deltaX: 30, deltaY: 4, durationMs: 150 }),
    null,
  );
  assert.equal(
    resolveManhadjiyaSwipe('understand', { deltaX: 70, deltaY: 90, durationMs: 220 }),
    null,
  );
});

test('drills down and steps back cleanly across dedicated screens for lessons and taalam', () => {
  assert.equal(getInitialDomainDrillStep('lessons'), 'domains');
  assert.equal(getInitialDomainDrillStep('taalam'), 'domains');
  assert.equal(getDrillStepLabelAr('domains'), 'المجالات');
  assert.equal(getDrillStepLabelAr('chapters'), 'الوحدات');
  assert.equal(getDrillStepLabelAr('modes'), 'التمارين');

  // Lessons back stack: workspace -> chapters -> domains -> rubrique -> level
  assert.deepEqual(
    getPreviousGuidedLocation(
      { flowStep: 'workspace', domainDrillStep: 'chapters' },
      'lessons',
    ),
    { flowStep: 'domain', domainDrillStep: 'chapters' },
  );
  assert.deepEqual(
    getPreviousGuidedLocation(
      { flowStep: 'domain', domainDrillStep: 'chapters' },
      'lessons',
    ),
    { flowStep: 'domain', domainDrillStep: 'domains' },
  );
  assert.deepEqual(
    getPreviousGuidedLocation(
      { flowStep: 'domain', domainDrillStep: 'domains' },
      'lessons',
    ),
    { flowStep: 'rubrique', domainDrillStep: 'domains' },
  );

  // Taalam back stack: workspace -> modes -> chapters -> domains -> rubrique
  assert.deepEqual(
    getPreviousGuidedLocation(
      { flowStep: 'workspace', domainDrillStep: 'modes' },
      'taalam',
    ),
    { flowStep: 'domain', domainDrillStep: 'modes' },
  );
  assert.deepEqual(
    getPreviousGuidedLocation(
      { flowStep: 'domain', domainDrillStep: 'modes' },
      'taalam',
    ),
    { flowStep: 'domain', domainDrillStep: 'chapters' },
  );
  assert.deepEqual(
    getPreviousGuidedLocation(
      { flowStep: 'domain', domainDrillStep: 'chapters' },
      'taalam',
    ),
    { flowStep: 'domain', domainDrillStep: 'domains' },
  );
  assert.deepEqual(
    getPreviousGuidedLocation(
      { flowStep: 'domain', domainDrillStep: 'domains' },
      'taalam',
    ),
    { flowStep: 'rubrique', domainDrillStep: 'domains' },
  );

  // Manhadjiya & Takadoumi still step back directly from workspace to rubrique
  assert.deepEqual(
    getPreviousGuidedLocation(
      { flowStep: 'workspace', domainDrillStep: 'domains' },
      'manhadjiya',
    ),
    { flowStep: 'rubrique', domainDrillStep: 'domains' },
  );
});
