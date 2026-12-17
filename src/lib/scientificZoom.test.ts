import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ZOOM_DOUBLE_TAP,
  ZOOM_MAX,
  ZOOM_MIN,
  ZOOM_STEP,
  formatZoomLabel,
} from '../components/ScientificZoomLightbox';

test('scientific zoom range covers 1x to 5x with 0.5x steps', () => {
  assert.equal(ZOOM_MIN, 1);
  assert.equal(ZOOM_MAX, 5);
  assert.equal(ZOOM_STEP, 0.5);
  assert.equal(ZOOM_DOUBLE_TAP, 2.5);
});

test('formatZoomLabel renders clean RTL-safe labels', () => {
  assert.equal(formatZoomLabel(1), '1×');
  assert.equal(formatZoomLabel(2), '2×');
  assert.equal(formatZoomLabel(2.5), '2.5×');
  assert.equal(formatZoomLabel(4), '4×');
  assert.equal(formatZoomLabel(4.25), '4.25×');
  assert.equal(formatZoomLabel(5), '5×');
});
