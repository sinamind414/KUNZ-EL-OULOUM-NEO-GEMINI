// src/lib/sevenDayFunnelEngine.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { computeSevenDayFunnel } from './sevenDayFunnelEngine';

test('Day 1 brand new user starts on diagnostic stage without premature paywall', () => {
  const snap = computeSevenDayFunnel({
    subscriptionActive: false,
    diagnosticDone: false,
    activeSessionsCount: 0,
    streakDays: 0,
    hasWilayaOrErrorsReviewed: false,
    radarAvgPct: 0,
  });

  assert.equal(snap.visible, true);
  assert.equal(snap.activeStageId, 'j1_diagnostic');
  assert.equal(snap.readyForSoftOffer, false);
  assert.equal(snap.ctaAction, 'diagnostic');
});

test('Days 2-4 user after diagnostic progresses through 3 active sessions', () => {
  const snap = computeSevenDayFunnel({
    subscriptionActive: false,
    diagnosticDone: true,
    activeSessionsCount: 1,
    streakDays: 2,
    hasWilayaOrErrorsReviewed: false,
    radarAvgPct: 45,
  });

  assert.equal(snap.activeStageId, 'j2_4_active');
  assert.equal(snap.readyForSoftOffer, false);
  assert.equal(snap.ctaAction, 'today_mission');
  assert.ok(snap.milestones[0].done);
  assert.equal(snap.milestones[1].active, true);
});

test('Day 7 user after proof-of-value sees soft 890 DA / WhatsApp Parents offer', () => {
  const snap = computeSevenDayFunnel({
    subscriptionActive: false,
    diagnosticDone: true,
    activeSessionsCount: 4,
    streakDays: 5,
    hasWilayaOrErrorsReviewed: true,
    estimatedBac20: 14.5,
    radarAvgPct: 72,
  });

  assert.equal(snap.visible, true);
  assert.equal(snap.activeStageId, 'j7_offer');
  assert.equal(snap.readyForSoftOffer, true);
  assert.equal(snap.ctaAction, 'open_offer');
  assert.ok(snap.headlineAr.includes('890'));
});

test('Subscribed user never sees conversion funnel banner', () => {
  const snap = computeSevenDayFunnel({
    subscriptionActive: true,
    diagnosticDone: true,
    activeSessionsCount: 10,
    streakDays: 10,
    hasWilayaOrErrorsReviewed: true,
    radarAvgPct: 85,
  });

  assert.equal(snap.visible, false);
  assert.equal(snap.readyForSoftOffer, false);
});
