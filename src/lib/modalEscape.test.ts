// src/lib/modalEscape.test.ts
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isTopmostDialogElement } from './modalEscape';

describe('isTopmostDialogElement', () => {
  it('returns true for the single open dialog', () => {
    const d1 = { id: 'd1', z: 50 };
    assert.equal(
      isTopmostDialogElement(d1, [d1], (d) => d.z),
      true,
    );
  });

  it('picks the dialog with the highest z-index as foreground', () => {
    const base = { id: 'base', z: 50 };
    const top = { id: 'top', z: 60 };
    const lower = { id: 'lower', z: 40 };

    assert.equal(
      isTopmostDialogElement(top, [base, top, lower], (d) => d.z),
      true,
    );
    assert.equal(
      isTopmostDialogElement(base, [base, top, lower], (d) => d.z),
      false,
    );
    assert.equal(
      isTopmostDialogElement(lower, [base, top, lower], (d) => d.z),
      false,
    );
  });

  it('breaks equal z-index ties by last DOM order (most recently stacked modal)', () => {
    const first = { id: 'first', z: 50 };
    const second = { id: 'second', z: 50 };

    assert.equal(
      isTopmostDialogElement(first, [first, second], (d) => d.z),
      false,
    );
    assert.equal(
      isTopmostDialogElement(second, [first, second], (d) => d.z),
      true,
    );
  });

  it('returns false when target is null or not mounted', () => {
    const d1 = { id: 'd1', z: 50 };
    const other = { id: 'other', z: 50 };
    assert.equal(
      isTopmostDialogElement(null, [d1], (d) => d.z),
      false,
    );
    assert.equal(
      isTopmostDialogElement(other, [d1], (d) => d.z),
      false,
    );
  });
});
