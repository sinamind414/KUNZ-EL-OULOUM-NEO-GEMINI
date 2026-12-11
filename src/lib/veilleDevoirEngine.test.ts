// src/lib/veilleDevoirEngine.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { PROGRAM_CHAPTERS } from '../data/nationalProgramData';
import {
  VEILLE_DEVOIR_KITS,
  getVeilleDevoirKit,
  listVeilleDevoirKits,
  resolveVeilleDevoirVisualBundle,
  scoreVeilleDevoirChecks,
} from './veilleDevoirEngine';

test('every official 3AS chapter has a complete Veille de Devoir kit with 3 traps, 3 checks, and visual bundle', () => {
  assert.equal(Object.keys(VEILLE_DEVOIR_KITS).length, PROGRAM_CHAPTERS.length);

  for (const ch of PROGRAM_CHAPTERS) {
    const kit = getVeilleDevoirKit(ch.id);
    assert.equal(kit.chapterId, ch.id);
    assert.equal(kit.topTraps.length, 3);
    assert.equal(kit.quickChecks.length, 3);
    assert.ok(kit.customGraphId || kit.drillGraphId, `Chapter ${ch.id} must have a visual graph`);

    for (const check of kit.quickChecks) {
      assert.equal(check.options.length, 3);
      assert.ok(check.correctIndex >= 0 && check.correctIndex <= 2);
      assert.ok(check.redPenFeedbackAr.trim().length > 10);
    }

    const bundle = resolveVeilleDevoirVisualBundle(ch.id);
    assert.ok(bundle.spec.titleAr.length > 0);
    assert.ok(bundle.spec.customGraphId || bundle.spec.drillGraphId);
  }
});

test('listVeilleDevoirKits filters cleanly by allowed chapters for Mathematics stream', () => {
  const mathKits = listVeilleDevoirKits(['u1', 'u2', 'u3', 'u4']);
  assert.deepEqual(
    mathKits.map((k) => k.chapterId),
    ['u1', 'u2', 'u3', 'u4'],
  );
});

test('scoreVeilleDevoirChecks computes readiness percentage and verdicts accurately', () => {
  const kit = getVeilleDevoirKit('u1');
  const empty = scoreVeilleDevoirChecks(kit, {});
  assert.equal(empty.answeredCount, 0);
  assert.equal(empty.correctCount, 0);
  assert.equal(empty.readinessPct, 0);

  const perfectAnswers: Record<string, number> = {};
  for (const check of kit.quickChecks) {
    perfectAnswers[check.id] = check.correctIndex;
  }
  const perfect = scoreVeilleDevoirChecks(kit, perfectAnswers);
  assert.equal(perfect.answeredCount, 3);
  assert.equal(perfect.correctCount, 3);
  assert.equal(perfect.readinessPct, 100);
  assert.ok(perfect.verdictAr.includes('100%'));

  const partial = scoreVeilleDevoirChecks(kit, {
    [kit.quickChecks[0].id]: kit.quickChecks[0].correctIndex,
    [kit.quickChecks[1].id]: (kit.quickChecks[1].correctIndex + 1) % 3,
    [kit.quickChecks[2].id]: kit.quickChecks[2].correctIndex,
  });
  assert.equal(partial.correctCount, 2);
  assert.equal(partial.readinessPct, 67);
});
