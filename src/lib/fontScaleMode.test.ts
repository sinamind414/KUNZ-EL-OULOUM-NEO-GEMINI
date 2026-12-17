import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FONT_SCALE_LABELS_AR,
  FONT_SCALE_ROOT_PX,
  FONT_SCALE_STORAGE_KEY,
  applyFontScaleLevelToRoot,
  loadFontScaleLevel,
  saveFontScaleLevel,
  stepFontScaleLevel,
  type FontScaleStorageLike,
} from './fontScaleMode';

function fakeStorage(initial?: Record<string, string>): FontScaleStorageLike & {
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

test('font scale defaults to normal (عادي, 16px) on empty storage', () => {
  assert.equal(loadFontScaleLevel(fakeStorage()), 'normal');
  assert.equal(FONT_SCALE_ROOT_PX.normal, 16);
  assert.equal(FONT_SCALE_ROOT_PX.large, 18);
  assert.equal(FONT_SCALE_ROOT_PX.xlarge, 21);
  assert.equal(FONT_SCALE_LABELS_AR.normal, 'عادي');
  assert.equal(FONT_SCALE_LABELS_AR.large, 'كبير');
  assert.equal(FONT_SCALE_LABELS_AR.xlarge, 'كبير جداً');
});

test('font scale persists and reloads the saved level (localStorage roundtrip)', () => {
  const store = fakeStorage();
  saveFontScaleLevel('xlarge', store);
  assert.ok(store.data[FONT_SCALE_STORAGE_KEY].includes('xlarge'));
  assert.equal(loadFontScaleLevel(store), 'xlarge');
  saveFontScaleLevel('large', store);
  assert.equal(loadFontScaleLevel(store), 'large');
});

test('font scale falls back to normal on corrupted or unknown payloads', () => {
  assert.equal(
    loadFontScaleLevel(fakeStorage({ [FONT_SCALE_STORAGE_KEY]: 'not-json' })),
    'normal',
  );
  assert.equal(
    loadFontScaleLevel(
      fakeStorage({
        [FONT_SCALE_STORAGE_KEY]: JSON.stringify({ level: 'huge' }),
      }),
    ),
    'normal',
  );
  assert.equal(
    loadFontScaleLevel(
      fakeStorage({ [FONT_SCALE_STORAGE_KEY]: JSON.stringify({}) }),
    ),
    'normal',
  );
});

test('font scale stepping (أ- / أ+) is bounded at both ends', () => {
  assert.equal(stepFontScaleLevel('normal', -1), 'normal');
  assert.equal(stepFontScaleLevel('normal', 1), 'large');
  assert.equal(stepFontScaleLevel('large', 1), 'xlarge');
  assert.equal(stepFontScaleLevel('large', -1), 'normal');
  assert.equal(stepFontScaleLevel('xlarge', 1), 'xlarge');
  assert.equal(stepFontScaleLevel('xlarge', -1), 'large');
});

test('applyFontScaleLevelToRoot sets data-font-scale on the root dataset', () => {
  const root = { dataset: {} as Record<string, string | undefined> };
  applyFontScaleLevelToRoot('large', root);
  assert.equal(root.dataset.fontScale, 'large');
  applyFontScaleLevelToRoot('normal', root);
  assert.equal(root.dataset.fontScale, 'normal');
});

test('font scale storage failures are tolerated (private mode / quota)', () => {
  const broken: FontScaleStorageLike = {
    getItem() {
      throw new Error('denied');
    },
    setItem() {
      throw new Error('denied');
    },
  };
  assert.equal(loadFontScaleLevel(broken), 'normal');
  assert.doesNotThrow(() => saveFontScaleLevel('large', broken));
});
