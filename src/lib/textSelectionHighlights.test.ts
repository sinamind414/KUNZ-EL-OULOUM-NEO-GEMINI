import test from 'node:test';
import assert from 'node:assert/strict';
import {
  KEYWORD_SELECTION_OPTIONS,
  applyTextHighlight,
  computeFloatingMenuPosition,
  extractSelectedKeywordsFromSpans,
  findOverlappingHighlightType,
  fromHighlightCategory,
  insertDroppedKeywordIntoDraft,
  removeTextHighlight,
  sliceTextWithHighlights,
  toHighlightCategory,
  type TextHighlightSpan,
} from './textSelectionHighlights';

test('keyword selection options cover verb, subject, data, constraint with exact Arabic labels and map cleanly to ActiveReading categories', () => {
  const ids = KEYWORD_SELECTION_OPTIONS.map((o) => o.id);
  assert.deepEqual(ids, ['verb', 'subject', 'data', 'constraint']);

  const shortLabels = KEYWORD_SELECTION_OPTIONS.map((o) => o.shortLabelAr);
  assert.deepEqual(shortLabels, ['فعل', 'سند', 'معطيات', 'قيد']);

  assert.equal(toHighlightCategory('verb'), 'verb');
  assert.equal(toHighlightCategory('subject'), 'context');
  assert.equal(toHighlightCategory('data'), 'data');
  assert.equal(toHighlightCategory('constraint'), 'constraint');

  assert.equal(fromHighlightCategory('context'), 'subject');
  assert.equal(fromHighlightCategory('verb'), 'verb');
  assert.equal(fromHighlightCategory('data'), 'data');
  assert.equal(fromHighlightCategory('constraint'), 'constraint');
});

test('applyTextHighlight splits overlapping ranges, merges adjacent same-type spans, and preserves full text', () => {
  const text = 'باستغلالك للوثيقة 1، اقترح فرضيتين تفسر بهما سبب مرض التكيس الكلوي.';
  let spans: TextHighlightSpan[] = [];

  // Highlight "باستغلالك للوثيقة 1" as constraint
  spans = applyTextHighlight(spans, 0, 19, 'constraint');
  assert.equal(spans.length, 1);

  // Re-classify middle portion "للوثيقة 1" as data -> splits into 2 clean non-overlapping spans
  spans = applyTextHighlight(spans, 10, 19, 'data');
  assert.deepEqual(spans, [
    { start: 0, end: 10, type: 'constraint' },
    { start: 10, end: 19, type: 'data' },
  ]);

  // Adjacent same-type highlight merges cleanly
  spans = applyTextHighlight(spans, 19, 25, 'data');
  assert.deepEqual(spans, [
    { start: 0, end: 10, type: 'constraint' },
    { start: 10, end: 25, type: 'data' },
  ]);

  // Slicing reconstructs exact original text without dropping or duplicating characters
  const slices = sliceTextWithHighlights(text, spans);
  const reconstructed = slices.map((s) => s.text).join('');
  assert.equal(reconstructed, text);
  assert.equal(slices[0].type, 'constraint');
  assert.equal(slices[1].type, 'data');
  assert.equal(slices[2].type, null);
});

test('removeTextHighlight cleanly splits or deletes overlapping spans and findOverlappingHighlightType detects dominant overlap', () => {
  const spans: TextHighlightSpan[] = [
    { start: 5, end: 25, type: 'verb' },
    { start: 30, end: 40, type: 'subject' },
  ];

  assert.equal(findOverlappingHighlightType(spans, 10, 18), 'verb');
  assert.equal(findOverlappingHighlightType(spans, 26, 29), null);
  assert.equal(findOverlappingHighlightType(spans, 22, 38), 'subject'); // 8 chars vs 3 chars

  // Removing the middle of [5, 25) splits it into [5, 10) and [18, 25)
  const afterSplit = removeTextHighlight(spans, 10, 18);
  assert.deepEqual(afterSplit, [
    { start: 5, end: 10, type: 'verb' },
    { start: 18, end: 25, type: 'verb' },
    { start: 30, end: 40, type: 'subject' },
  ]);

  // Removing across the entire second span deletes it
  const afterDelete = removeTextHighlight(afterSplit, 28, 45);
  assert.deepEqual(afterDelete, [
    { start: 5, end: 10, type: 'verb' },
    { start: 18, end: 25, type: 'verb' },
  ]);
});

test('computeFloatingMenuPosition places above by default, flips below near top, and clamps horizontally on mobile', () => {
  const menuSize = { width: 320, height: 48 };

  // Desktop center: fits comfortably above
  const desktopPos = computeFloatingMenuPosition(
    { top: 300, bottom: 324, left: 600, right: 720, width: 120, height: 24 },
    menuSize,
    { width: 1440, height: 900 },
  );
  assert.equal(desktopPos.placement, 'above');
  assert.equal(desktopPos.top, 300 - 48 - 10);
  assert.equal(desktopPos.left, 660 - 160);

  // Near top edge: flips below
  const nearTopPos = computeFloatingMenuPosition(
    { top: 28, bottom: 52, left: 500, right: 620, width: 120, height: 24 },
    menuSize,
    { width: 1440, height: 900 },
  );
  assert.equal(nearTopPos.placement, 'below');
  assert.equal(nearTopPos.top, 52 + 10);

  // Narrow mobile viewport near right edge: clamped within horizontal margins
  const mobilePos = computeFloatingMenuPosition(
    { top: 240, bottom: 264, left: 320, right: 380, width: 60, height: 24 },
    menuSize,
    { width: 390, height: 844 },
    10,
  );
  assert.ok(mobilePos.left >= 10);
  assert.ok(mobilePos.left + menuSize.width <= 390 - 10);
  assert.ok(mobilePos.arrowLeft >= 16 && mobilePos.arrowLeft <= menuSize.width - 16);
});

test('extractSelectedKeywordsFromSpans extracts deduplicated draggable chips cleanly', () => {
  const text = 'حلّل الوثيقة 1 ثم حلّل النتائج عند 8 µg/mL.';
  const spans: TextHighlightSpan[] = [
    { start: 0, end: 4, type: 'verb' },
    { start: 5, end: 14, type: 'subject' },
    { start: 18, end: 22, type: 'verb' }, // duplicate "حلّل" of same type
    { start: 35, end: 42, type: 'data' },
  ];

  const chips = extractSelectedKeywordsFromSpans(text, spans, 'ex1');
  assert.equal(chips.length, 3);
  assert.equal(chips[0].text, 'حلّل');
  assert.equal(chips[0].type, 'verb');
  assert.equal(chips[1].text, 'الوثيقة 1');
  assert.equal(chips[1].type, 'subject');
  assert.equal(chips[2].text, '8 µg/mL');
  assert.equal(chips[2].type, 'data');
});

test('insertDroppedKeywordIntoDraft appends dropped keywords cleanly across empty, inline, and newline drafts', () => {
  assert.equal(
    insertDroppedKeywordIntoDraft('', { text: 'تثبيط الاستنساخ', type: 'data' }),
    'تثبيط الاستنساخ',
  );
  assert.equal(
    insertDroppedKeywordIntoDraft('تمثل الوثيقة   ', { text: 'نسبة دمج اليوريدين', type: 'subject' }),
    'تمثل الوثيقة نسبة دمج اليوريدين',
  );
  assert.equal(
    insertDroppedKeywordIntoDraft('السطر الأول\n', { text: 'الاستنتاج:', type: 'verb' }),
    'السطر الأول\nالاستنتاج:',
  );
});
