import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STREAK_VISIBILITY_STORAGE_KEY,
  loadStreakVisible,
  saveStreakVisible,
  type StreakVisibilityStorageLike,
} from './streakVisibility';

function fakeStorage(initial?: Record<string, string>): StreakVisibilityStorageLike & {
  data: Record<string, string>;
} {
  const data: Record<string, string> = { ...(initial ?? {}) };
  return {
    data,
    getItem(key: string) {
      return key in data ? data[key] : null;
    },
    setItem(key: string, value: string) {
      data[key] = value;
    },
  };
}

test('streak visibility defaults to visible (current behavior preserved)', () => {
  assert.equal(loadStreakVisible(fakeStorage()), true);
});

test('streak visibility persists the hidden choice (roundtrip)', () => {
  const store = fakeStorage();
  saveStreakVisible(false, store);
  assert.ok(store.data[STREAK_VISIBILITY_STORAGE_KEY].includes('false'));
  assert.equal(loadStreakVisible(store), false);
  saveStreakVisible(true, store);
  assert.equal(loadStreakVisible(store), true);
});

test('streak visibility falls back to visible on corrupted payloads', () => {
  assert.equal(
    loadStreakVisible(
      fakeStorage({ [STREAK_VISIBILITY_STORAGE_KEY]: '{broken' }),
    ),
    true,
  );
  assert.equal(
    loadStreakVisible(
      fakeStorage({
        [STREAK_VISIBILITY_STORAGE_KEY]: JSON.stringify({ visible: 'no' }),
      }),
    ),
    true,
  );
});

test('streak visibility also accepts a bare boolean payload (legacy)', () => {
  assert.equal(
    loadStreakVisible(
      fakeStorage({ [STREAK_VISIBILITY_STORAGE_KEY]: 'false' }),
    ),
    false,
  );
});

test('streak visibility storage failures are tolerated', () => {
  const broken: StreakVisibilityStorageLike = {
    getItem() {
      throw new Error('denied');
    },
    setItem() {
      throw new Error('denied');
    },
  };
  assert.equal(loadStreakVisible(broken), true);
  assert.doesNotThrow(() => saveStreakVisible(false, broken));
});
