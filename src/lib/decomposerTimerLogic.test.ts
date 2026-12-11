// src/lib/decomposerTimerLogic.test.ts
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCaptainTimerStatusAr,
  DECOMPOSER_IDEAL_SECONDS,
  formatCountdownMmSs,
  getCountdownUrgency,
  tickCountdown,
} from './decomposerTimerLogic';

describe('Manhadjiya Decomposer Countdown Timer Logic', () => {
  it('formats countdown seconds cleanly in MM:SS format', () => {
    assert.equal(formatCountdownMmSs(45), '00:45');
    assert.equal(formatCountdownMmSs(90), '01:30');
    assert.equal(formatCountdownMmSs(5), '00:05');
    assert.equal(formatCountdownMmSs(0), '00:00');
    assert.equal(formatCountdownMmSs(-4), '00:00');
  });

  it('ticks down only while running and clamps cleanly at 0', () => {
    assert.equal(tickCountdown(45, true), 44);
    assert.equal(tickCountdown(45, false), 45);
    assert.equal(tickCountdown(1, true), 0);
    assert.equal(tickCountdown(0, true), 0);
  });

  it('classifies urgency levels accurately across calm, warning, and expired', () => {
    assert.equal(getCountdownUrgency(40, DECOMPOSER_IDEAL_SECONDS), 'calm');
    assert.equal(getCountdownUrgency(12, DECOMPOSER_IDEAL_SECONDS), 'warning');
    assert.equal(getCountdownUrgency(0, DECOMPOSER_IDEAL_SECONDS), 'expired');
  });

  it('produces tailored Captain coaching status for running, warning, paused, and expired states', () => {
    const running = buildCaptainTimerStatusAr({
      remainingSeconds: 40,
      totalSeconds: 45,
      isPaused: false,
    });
    assert.ok(running.includes('تفكيك التعليمة'));

    const warning = buildCaptainTimerStatusAr({
      remainingSeconds: 10,
      totalSeconds: 45,
      isPaused: false,
    });
    assert.ok(warning.includes('10 ثانية'));

    const paused = buildCaptainTimerStatusAr({
      remainingSeconds: 30,
      totalSeconds: 45,
      isPaused: true,
    });
    assert.ok(paused.includes('أوقف كوتش سينا المؤقت'));

    const expired = buildCaptainTimerStatusAr({
      remainingSeconds: 0,
      totalSeconds: 45,
      isPaused: false,
    });
    assert.ok(expired.includes('انتهى الوقت المثالي'));
  });
});
