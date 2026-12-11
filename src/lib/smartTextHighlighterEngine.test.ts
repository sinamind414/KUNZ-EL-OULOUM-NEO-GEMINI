import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BAC_HIGHLIGHTER_PASSAGES,
  autoDetectSmartHighlights,
  lookupActionVerbHint,
  summarizeSmartHighlights,
  toggleTokenHighlight,
  tokenizePassageForHighlighting,
} from './smartTextHighlighterEngine';

test('lookupActionVerbHint resolves exact, prefixed, and derived Arabic BAC action verbs', () => {
  const analyse = lookupActionVerbHint('فحلّل');
  assert.ok(analyse);
  assert.equal(analyse.canonicalVerbAr, 'حلّل');
  assert.equal(analyse.checklistId, 'chk_analyse');
  assert.ok(analyse.requiredStepsAr.length >= 2);

  const interpret = lookupActionVerbHint('وفسّر');
  assert.ok(interpret);
  assert.equal(interpret.canonicalVerbAr, 'فسّر');
  assert.equal(interpret.checklistId, 'chk_interpret');

  const validate = lookupActionVerbHint('المصادقة');
  assert.ok(validate);
  assert.equal(validate.canonicalVerbAr, 'صادق');

  const explain = lookupActionVerbHint('واشرح');
  assert.ok(explain);
  assert.equal(explain.checklistId, 'chk_complex_validate');
});

test('tokenizePassageForHighlighting and toggleTokenHighlight toggle colors cleanly with exact offsets', () => {
  const text = 'حلّل منحنى الأستيل كولين في الشق المشبكي.';
  const tokens = tokenizePassageForHighlighting(text);
  const reconstructed = tokens.map((t) => t.text).join('');
  assert.equal(reconstructed, text);

  const firstWord = tokens.find((t) => t.isWord)!;
  assert.equal(firstWord.text, 'حلّل');

  // Paint red (verb)
  let spans = toggleTokenHighlight([], firstWord.start, firstWord.end, 'verb');
  assert.equal(spans.length, 1);
  assert.equal(spans[0].category, 'verb');

  // Re-click with yellow (concept) switches category
  spans = toggleTokenHighlight(spans, firstWord.start, firstWord.end, 'concept');
  assert.equal(spans.length, 1);
  assert.equal(spans[0].category, 'concept');

  // Re-click with same category removes highlight
  spans = toggleTokenHighlight(spans, firstWord.start, firstWord.end, 'concept');
  assert.equal(spans.length, 0);
});

test('autoDetectSmartHighlights identifies verbs, concepts, context, and constraints without overlap', () => {
  const passage = BAC_HIGHLIGHTER_PASSAGES[0];
  const spans = autoDetectSmartHighlights(passage.text);
  const summary = summarizeSmartHighlights(passage.text, spans);

  assert.ok(summary.countsByCategory.verb >= 2, 'Expected at least 2 action verbs detected');
  assert.ok(summary.countsByCategory.concept >= 2, 'Expected at least 2 scientific concepts detected');
  assert.ok(summary.countsByCategory.context >= 1, 'Expected scientific context detected');
  assert.ok(summary.countsByCategory.constraint >= 1, 'Expected constraint detected');
  assert.ok(summary.verbItems.every((v) => v.verbHint !== null));

  // Verify strict non-overlapping ascending spans
  for (let i = 1; i < spans.length; i += 1) {
    assert.ok(
      spans[i].start >= spans[i - 1].end,
      `Spans overlap at index ${i}: [${spans[i - 1].start},${spans[i - 1].end}) vs [${spans[i].start},${spans[i].end})`,
    );
  }
});
