// src/lib/bacCountdown.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBacCountdownFromDays,
  buildBacCountdownSnapshot,
  computeProgressiveBacHue,
  formatBacDaysAr,
  getNextBacExamYear,
} from './bacCountdown';

test('computes accurate days remaining and rolls target year cleanly after June 15', () => {
  const beforeBac = new Date(2027, 4, 16); // May 16, 2027 -> 30 days before June 15, 2027
  const snapBefore = buildBacCountdownSnapshot(beforeBac);
  assert.equal(snapBefore.targetYear, 2027);
  assert.equal(snapBefore.daysRemaining, 30);
  assert.equal(snapBefore.phaseId, 'sprint');
  assert.equal(snapBefore.isImminent, true);

  const examDay = new Date(2027, 5, 15); // June 15, 2027
  const snapExam = buildBacCountdownSnapshot(examDay);
  assert.equal(snapExam.targetYear, 2027);
  assert.equal(snapExam.daysRemaining, 0);
  assert.equal(snapExam.daysTextAr, 'يوم الامتحان!');
  assert.equal(snapExam.urgencyRatio, 1);

  const afterBac = new Date(2027, 5, 16); // June 16, 2027 -> rolls to June 15, 2028
  assert.equal(getNextBacExamYear(afterBac), 2028);
  const snapAfter = buildBacCountdownSnapshot(afterBac);
  assert.equal(snapAfter.targetYear, 2028);
  assert.ok(snapAfter.daysRemaining >= 360);
  assert.equal(snapAfter.phaseId, 'calm');
  assert.equal(snapAfter.isImminent, false);
});

test('interpolates progressive urgency ratio and color hue smoothly as BAC approaches', () => {
  const far = buildBacCountdownFromDays(220, 2027);
  const mid = buildBacCountdownFromDays(110, 2027);
  const near = buildBacCountdownFromDays(60, 2027);
  const sprint = buildBacCountdownFromDays(25, 2027);
  const finalDay = buildBacCountdownFromDays(3, 2027);

  // Urgency climbs strictly monotonically as days decrease
  assert.ok(far.urgencyRatio < mid.urgencyRatio);
  assert.ok(mid.urgencyRatio < near.urgencyRatio);
  assert.ok(near.urgencyRatio < sprint.urgencyRatio);
  assert.ok(sprint.urgencyRatio < finalDay.urgencyRatio);

  // Far away stays in calm teal/emerald band (145..175 deg)
  assert.ok(far.hueDeg >= 145 && far.hueDeg <= 175, `expected teal hue, got ${far.hueDeg}`);
  // Near (~60d) transitions into warm amber/orange band (25..65 deg)
  assert.ok(near.hueDeg >= 25 && near.hueDeg <= 65, `expected amber hue, got ${near.hueDeg}`);
  // Sprint (~25d) transitions into vivid orange/red-orange band (5..30 deg)
  assert.ok(sprint.hueDeg >= 5 && sprint.hueDeg <= 30, `expected orange hue, got ${sprint.hueDeg}`);
  // Final days (<=5d) reach crimson/rose band (350..360 or 0..6 deg)
  assert.ok(
    finalDay.hueDeg >= 350 || finalDay.hueDeg <= 6,
    `expected crimson hue, got ${finalDay.hueDeg}`,
  );

  // Boundary clamp checks
  assert.equal(computeProgressiveBacHue(-0.5), 168);
  assert.equal(computeProgressiveBacHue(1.5), 352);
});

test('formats Arabic plural day labels grammatically across all boundaries', () => {
  assert.equal(formatBacDaysAr(0), 'يوم الامتحان!');
  assert.equal(formatBacDaysAr(1), 'يوم واحد');
  assert.equal(formatBacDaysAr(2), 'يومان');
  assert.equal(formatBacDaysAr(7), '7 أيام');
  assert.equal(formatBacDaysAr(10), '10 أيام');
  assert.equal(formatBacDaysAr(11), '11 يوم');
  assert.equal(formatBacDaysAr(200), '200 يوم');
});
