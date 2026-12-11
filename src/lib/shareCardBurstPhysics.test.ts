import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SHARE_BURST_TOTAL_DURATION_MS,
  generateCelebrationBurstParticles,
} from './shareCardBurstPhysics';

test('generateCelebrationBurstParticles produces balanced deterministic radial burst', () => {
  const first = generateCelebrationBurstParticles(1, 32);
  const repeat = generateCelebrationBurstParticles(1, 32);
  const nextNonce = generateCelebrationBurstParticles(2, 32);

  assert.equal(first.length, 32);
  assert.deepEqual(first, repeat);
  assert.notEqual(first[0].tx, nextNonce[0].tx);

  // Covers all 4 quadrants around the score card preview
  assert.ok(first.some((p) => p.tx > 40 && p.ty < -20));
  assert.ok(first.some((p) => p.tx < -40 && p.ty < -20));
  assert.ok(first.some((p) => p.tx > 40 && p.ty > 20));
  assert.ok(first.some((p) => p.tx < -40 && p.ty > 20));

  // Every particle finishes within the total burst duration window
  for (const p of first) {
    assert.ok(p.delayMs + p.durationMs <= SHARE_BURST_TOTAL_DURATION_MS);
    assert.ok(p.widthPx > 0 && p.heightPx > 0);
  }
});

test('generateCelebrationBurstParticles clamps extreme counts safely', () => {
  assert.equal(generateCelebrationBurstParticles(3, 2).length, 8);
  assert.equal(generateCelebrationBurstParticles(3, 999).length, 48);
});
