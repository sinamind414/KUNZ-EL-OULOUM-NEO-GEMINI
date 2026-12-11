// src/lib/gestureControlEngine.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_LONG_PRESS_DELAY_MS,
  computeGestureMenuPosition,
  computeLongPressProgress,
  getGestureSensitivityPreset,
  isGestureMoveWithinTolerance,
  resolveGestureHighlightAction,
} from './gestureControlEngine';
import { getTokenHighlightCategory } from './smartTextHighlighterEngine';

test('isGestureMoveWithinTolerance allows small jitter and cancels scroll drift', () => {
  assert.equal(isGestureMoveWithinTolerance(100, 200, 106, 206, 10), true);
  assert.equal(isGestureMoveWithinTolerance(100, 200, 100, 210, 10), true);
  assert.equal(isGestureMoveWithinTolerance(100, 200, 100, 215, 10), false);
  assert.equal(isGestureMoveWithinTolerance(100, 200, 114, 200, 10), false);
});

test('computeLongPressProgress clamps between 0 and 1', () => {
  assert.equal(computeLongPressProgress(-20, DEFAULT_LONG_PRESS_DELAY_MS), 0);
  assert.equal(computeLongPressProgress(210, 420), 0.5);
  assert.equal(computeLongPressProgress(900, 420), 1);
});

test('computeGestureMenuPosition clamps horizontally on 390px mobile and flips below near top', () => {
  // Word near top-left edge of 390x844 mobile viewport
  const nearTop = computeGestureMenuPosition({
    anchorRect: { left: 10, top: 48, width: 42, height: 24 },
    viewportWidth: 390,
    viewportHeight: 844,
    menuWidth: 316,
    menuHeight: 148,
  });

  assert.equal(nearTop.placement, 'below');
  assert.ok(nearTop.left >= 12, 'left edge must respect safety margin');
  assert.ok(nearTop.left + 316 <= 390 - 12, 'right edge must stay inside mobile viewport');
  assert.ok(nearTop.top >= 48 + 24, 'flipped menu must sit below anchor');

  // Word in lower-right area should place above and clamp right edge
  const lowerRight = computeGestureMenuPosition({
    anchorRect: { left: 340, top: 620, width: 40, height: 24 },
    viewportWidth: 390,
    viewportHeight: 844,
    menuWidth: 316,
    menuHeight: 148,
  });

  assert.equal(lowerRight.placement, 'above');
  assert.ok(lowerRight.left + 316 <= 390 - 12);
  assert.ok(lowerRight.top < 620);
});

test('resolveGestureHighlightAction paints chosen color and erases cleanly', () => {
  const painted = resolveGestureHighlightAction([], 10, 16, 'concept');
  assert.equal(getTokenHighlightCategory(painted, 10, 16), 'concept');

  const recolored = resolveGestureHighlightAction(painted, 10, 16, 'verb');
  assert.equal(getTokenHighlightCategory(recolored, 10, 16), 'verb');

  const erased = resolveGestureHighlightAction(recolored, 10, 16, 'erase');
  assert.equal(getTokenHighlightCategory(erased, 10, 16), null);
});

test('getGestureSensitivityPreset returns configured presets with safe fallback', () => {
  assert.equal(getGestureSensitivityPreset('fast').delayMs, 300);
  assert.equal(getGestureSensitivityPreset('normal').delayMs, 420);
  assert.equal(getGestureSensitivityPreset('relaxed').delayMs, 600);
});
