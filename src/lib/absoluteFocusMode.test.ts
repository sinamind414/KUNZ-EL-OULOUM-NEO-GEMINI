import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_ABSOLUTE_FOCUS_STATE,
  getAbsoluteFocusLabelAr,
  loadAbsoluteFocusState,
  setAbsoluteFocus,
  toggleAbsoluteFocus,
} from './absoluteFocusMode';

test('toggles and explicitly sets Absolute Focus Mode state cleanly', () => {
  assert.equal(DEFAULT_ABSOLUTE_FOCUS_STATE.enabled, false);
  const on = toggleAbsoluteFocus(DEFAULT_ABSOLUTE_FOCUS_STATE);
  assert.equal(on.enabled, true);
  const off = toggleAbsoluteFocus(on);
  assert.equal(off.enabled, false);
  assert.equal(setAbsoluteFocus(off, true).enabled, true);
  assert.equal(setAbsoluteFocus(on, false).enabled, false);
});

test('returns accurate Arabic active study card labels for each rubrique and flow step', () => {
  assert.equal(getAbsoluteFocusLabelAr('lessons', 'workspace'), 'بطاقة الدرس النشطة');
  assert.equal(getAbsoluteFocusLabelAr('taalam', 'workspace'), 'بطاقة التعلّم النشطة');
  assert.equal(getAbsoluteFocusLabelAr('manhadjiya', 'workspace'), 'بطاقة المنهجية النشطة');
  assert.equal(getAbsoluteFocusLabelAr('takadoumi', 'workspace'), 'لوحة التقدّم المركّزة');
  assert.equal(getAbsoluteFocusLabelAr('lessons', 'rubrique'), 'بطاقة مهمة اليوم');
  assert.equal(getAbsoluteFocusLabelAr('lessons', 'domain'), 'اختيار الوحدة الدراسية');
});

test('loadAbsoluteFocusState fails safely in non-browser environment', () => {
  assert.deepEqual(loadAbsoluteFocusState(), { enabled: false });
});
