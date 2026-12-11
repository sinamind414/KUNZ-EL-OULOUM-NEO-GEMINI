// src/lib/manhadjiyaHub.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MANHADJIYA_HUB_CARDS,
  PRACTICE_MODE_TABS,
  WORKSHOP_MODE_TABS,
  TOOL_TITLES_AR,
  mapToolToManhadjiyaStep,
  resolveInitialManhadjiyaTool,
} from './manhadjiyaHub';

test('resolveInitialManhadjiyaTool defaults to calm 1-screen hub on normal entry', () => {
  assert.equal(resolveInitialManhadjiyaTool({}), 'hub');
  assert.equal(resolveInitialManhadjiyaTool({ activeStep: 'understand' }), 'hub');
  assert.equal(resolveInitialManhadjiyaTool({ activeStep: 'apply' }), 'hub');
  assert.equal(resolveInitialManhadjiyaTool({ activeStep: 'evaluate' }), 'hub');
  assert.equal(resolveInitialManhadjiyaTool({ activeStep: 'lab' }), 'hub');
});

test('resolveInitialManhadjiyaTool honors explicit deep-link flags with priority', () => {
  assert.equal(
    resolveInitialManhadjiyaTool({ initialShowExpLab: true }),
    'exp_lab',
  );
  assert.equal(
    resolveInitialManhadjiyaTool({ initialShowTimedSim: true }),
    'timed_sim',
  );
  assert.equal(
    resolveInitialManhadjiyaTool({ initialShowRoadmap: true }),
    'roadmap',
  );
  assert.equal(
    resolveInitialManhadjiyaTool({ initialShowCompass: true }),
    'guide',
  );
  assert.equal(
    resolveInitialManhadjiyaTool({
      initialShowTimedSim: true,
      initialShowRoadmap: true,
      initialShowCompass: true,
    }),
    'timed_sim',
  );
});

test('hub exposes strictly 4 core clickable tool cards including exp_lab at level 1', () => {
  assert.equal(MANHADJIYA_HUB_CARDS.length, 4);
  const ids = MANHADJIYA_HUB_CARDS.map((c) => c.id);
  assert.deepEqual(ids, ['decomposer', 'guide', 'exp_lab', 'evaluate']);
  assert.equal(new Set(ids).size, 4);
});

test('practice fuses drills and lab into 4 single-view sub-modes, workshop into 4', () => {
  assert.deepEqual(
    PRACTICE_MODE_TABS.map((t) => t.id),
    ['micro', 'reflexes', 'notebook', 'lab'],
  );
  assert.deepEqual(
    WORKSHOP_MODE_TABS.map((t) => t.id),
    ['highlighter', 'board', 'draft', 'scientific_text'],
  );
});

test('every tool maps cleanly to a semantic step and Arabic title', () => {
  assert.equal(mapToolToManhadjiyaStep('hub'), 'understand');
  assert.equal(mapToolToManhadjiyaStep('decomposer'), 'understand');
  assert.equal(mapToolToManhadjiyaStep('guide'), 'understand');
  assert.equal(mapToolToManhadjiyaStep('practice'), 'apply');
  assert.equal(mapToolToManhadjiyaStep('timed_sim'), 'apply');
  assert.equal(mapToolToManhadjiyaStep('roadmap'), 'apply');
  assert.equal(mapToolToManhadjiyaStep('evaluate'), 'evaluate');
  assert.equal(mapToolToManhadjiyaStep('workshop'), 'lab');
  assert.equal(mapToolToManhadjiyaStep('exp_lab'), 'lab');

  for (const card of MANHADJIYA_HUB_CARDS) {
    assert.ok(TOOL_TITLES_AR[card.id].trim().length > 0);
  }
});
