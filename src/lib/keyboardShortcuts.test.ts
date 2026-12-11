// src/lib/keyboardShortcuts.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  KEYBOARD_SHORTCUTS_CATALOG,
  isEditableEventTarget,
  resolveKeyboardShortcut,
} from './keyboardShortcuts';

test('resolveKeyboardShortcut maps S, Esc, 1-4, R, C, H, F, N, and ? accurately', () => {
  assert.equal(resolveKeyboardShortcut({ key: 's', code: 'KeyS' }), 'open_settings');
  assert.equal(resolveKeyboardShortcut({ key: 'r', code: 'KeyR' }), 'open_reminders');
  assert.equal(resolveKeyboardShortcut({ key: 'c', code: 'KeyC' }), 'open_capitaine');
  assert.equal(resolveKeyboardShortcut({ key: 'h', code: 'KeyH' }), 'go_home');
  assert.equal(resolveKeyboardShortcut({ key: 'f', code: 'KeyF' }), 'toggle_focus');
  assert.equal(resolveKeyboardShortcut({ key: 'n', code: 'KeyN' }), 'toggle_night_owl');
  assert.equal(resolveKeyboardShortcut({ key: '1', code: 'Digit1' }), 'go_lessons');
  assert.equal(resolveKeyboardShortcut({ key: '2', code: 'Digit2' }), 'go_taalam');
  assert.equal(resolveKeyboardShortcut({ key: '3', code: 'Digit3' }), 'go_manhadjiya');
  assert.equal(resolveKeyboardShortcut({ key: '4', code: 'Digit4' }), 'go_takadoumi');
  assert.equal(resolveKeyboardShortcut({ key: 'Escape', code: 'Escape' }), 'escape_back');
  assert.equal(resolveKeyboardShortcut({ key: '?', shiftKey: true }), 'toggle_help');
  assert.equal(resolveKeyboardShortcut({ key: '؟', shiftKey: true }), 'toggle_help');
});

test('resolveKeyboardShortcut works seamlessly on Arabic keyboard layouts via physical code or Arabic glyph', () => {
  // Physical KeyS on Arabic layout emits 'س'
  assert.equal(resolveKeyboardShortcut({ key: 'س', code: 'KeyS' }), 'open_settings');
  assert.equal(resolveKeyboardShortcut({ key: 'س' }), 'open_settings');
  assert.equal(resolveKeyboardShortcut({ key: 'ق', code: 'KeyR' }), 'open_reminders');
});

test('resolveKeyboardShortcut never hijacks typing inside inputs or OS modifier combinations', () => {
  assert.equal(
    resolveKeyboardShortcut({ key: 's', code: 'KeyS', isEditableTarget: true }),
    null,
  );
  assert.equal(
    resolveKeyboardShortcut({ key: 's', code: 'KeyS', ctrlKey: true }),
    null,
  );
  assert.equal(
    resolveKeyboardShortcut({ key: 'c', code: 'KeyC', metaKey: true }),
    null,
  );
  assert.equal(
    resolveKeyboardShortcut({ key: '1', code: 'Digit1', altKey: true }),
    null,
  );
  assert.equal(
    resolveKeyboardShortcut({ key: 's', code: 'KeyS', repeat: true }),
    null,
  );
  // Escape still works even when an input is focused
  assert.equal(
    resolveKeyboardShortcut({ key: 'Escape', code: 'Escape', isEditableTarget: true }),
    'escape_back',
  );
});

test('resolveKeyboardShortcut suppresses background navigation while a modal or splash screen is open', () => {
  assert.equal(
    resolveKeyboardShortcut({ key: 's', code: 'KeyS' }, { modalOpen: true }),
    null,
  );
  assert.equal(
    resolveKeyboardShortcut({ key: '1', code: 'Digit1' }, { modalOpen: true }),
    null,
  );
  assert.equal(
    resolveKeyboardShortcut({ key: 'Escape', code: 'Escape' }, { modalOpen: true }),
    'escape_back',
  );
  assert.equal(
    resolveKeyboardShortcut(
      { key: 'Escape', code: 'Escape' },
      { modalOpen: false, splashVisible: true },
    ),
    null,
  );
});

test('isEditableEventTarget detects form inputs and contentEditable elements safely', () => {
  assert.equal(isEditableEventTarget(null), false);
  assert.equal(isEditableEventTarget({ tagName: 'INPUT' } as unknown as EventTarget), true);
  assert.equal(isEditableEventTarget({ tagName: 'textarea' } as unknown as EventTarget), true);
  assert.equal(isEditableEventTarget({ tagName: 'SELECT' } as unknown as EventTarget), true);
  assert.equal(
    isEditableEventTarget({ tagName: 'DIV', isContentEditable: true } as unknown as EventTarget),
    true,
  );
  assert.equal(isEditableEventTarget({ tagName: 'BUTTON' } as unknown as EventTarget), false);
  assert.ok(KEYBOARD_SHORTCUTS_CATALOG.length >= 10);
});
