import test from 'node:test';
import assert from 'node:assert/strict';
import { SILVER_ACTION_VERBS } from '../data/silverMethodologyGuideData';
import {
  MAX_STORY_CARD_WORDS,
  METHOD_STORY_CARD_TITLES_AR,
  METHOD_STORY_TOTAL_CARDS,
  buildVerbStoryCards,
  clearVerbStoryProgress,
  condenseStepsToWordLimit,
  condenseToWordLimit,
  countWords,
  formatStoryCounter,
  getVerbStoryProgress,
  setVerbStoryProgress,
  type MethodoStoryStorageLike,
} from './methodoStories';

function fakeStorage(initial?: Record<string, string>): MethodoStoryStorageLike & {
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

test('story counter uses a single coherent denominator (X / 4)', () => {
  assert.equal(METHOD_STORY_TOTAL_CARDS, 4);
  assert.equal(formatStoryCounter(0), '1 / 4');
  assert.equal(formatStoryCounter(1), '2 / 4');
  assert.equal(formatStoryCounter(3), '4 / 4');
  assert.equal(formatStoryCounter(99), '4 / 4');
  assert.equal(formatStoryCounter(-2), '1 / 4');
});

test('countWords counts whitespace-separated tokens', () => {
  assert.equal(countWords(''), 0);
  assert.equal(countWords('فسّر النتيجة'), 2);
  assert.equal(countWords('  أ  ب   ج  '), 3);
});

test('condenseToWordLimit leaves short texts untouched (no artificial minimum)', () => {
  const short = 'القاعدة الذهبية قصيرة وواضحة تكفي.';
  const out = condenseToWordLimit(short);
  assert.equal(out.text, short);
  assert.equal(out.truncated, false);
});

test('condenseToWordLimit caps long texts at 85 words at a sentence boundary', () => {
  const sentence = Array.from({ length: 20 }, (_, i) => `كلمة${i}`).join(' ');
  const long = `${sentence}. ${sentence}. ${sentence}. ${sentence}. ${sentence}. ${sentence}.`;
  const out = condenseToWordLimit(long);
  assert.equal(out.truncated, true);
  assert.ok(countWords(out.text) <= MAX_STORY_CARD_WORDS);
  assert.ok(out.text.endsWith('.'));
});

test('condenseStepsToWordLimit keeps whole steps only and stays within the cap', () => {
  const stepA = `1. ${Array.from({ length: 40 }, (_, i) => `خطوة${i}`).join(' ')}`;
  const stepB = `2. ${Array.from({ length: 40 }, (_, i) => `بند${i}`).join(' ')}`;
  const stepC = `3. ${Array.from({ length: 40 }, (_, i) => `فقرة${i}`).join(' ')}`;
  const out = condenseStepsToWordLimit([stepA, stepB, stepC].join('\n'));
  assert.equal(out.truncated, true);
  assert.ok(countWords(out.text) <= MAX_STORY_CARD_WORDS);
  assert.ok(!out.text.includes('3.'));
});

test('every Silver verb story: exactly 4 cards in canonical order, each body <= 85 words', () => {
  assert.ok(SILVER_ACTION_VERBS.length >= 26);
  for (const verb of SILVER_ACTION_VERBS) {
    const cards = buildVerbStoryCards(verb);
    assert.equal(cards.length, 4, `${verb.id} card count`);
    assert.deepEqual(
      cards.map((c) => c.titleAr),
      [...METHOD_STORY_CARD_TITLES_AR],
      `${verb.id} card titles order`,
    );
    for (const card of cards) {
      assert.ok(
        countWords(card.bodyAr) <= MAX_STORY_CARD_WORDS,
        `${verb.id}/${card.kind} body = ${countWords(card.bodyAr)} words > ${MAX_STORY_CARD_WORDS}`,
      );
      assert.ok(card.fullBodyAr.length >= card.bodyAr.length / 2);
    }
  }
});

test('story progress persists the resume card and clears on restart/finish', () => {
  const store = fakeStorage();
  setVerbStoryProgress('verb-12-analyser', 2, store);
  const entry = getVerbStoryProgress('verb-12-analyser', store);
  assert.equal(entry?.cardIndex, 2);
  assert.ok((entry?.updatedAtIso ?? '').length > 0);

  // Restart from card 1 => entry removed (clean restart).
  setVerbStoryProgress('verb-12-analyser', 0, store);
  assert.equal(getVerbStoryProgress('verb-12-analyser', store), null);

  setVerbStoryProgress('verb-12-analyser', 3, store);
  clearVerbStoryProgress('verb-12-analyser', store);
  assert.equal(getVerbStoryProgress('verb-12-analyser', store), null);
});

test('story progress sanitizes out-of-range stored indexes', () => {
  const store = fakeStorage({
    kunz_methodo_story_progress_v1: JSON.stringify({
      'verb-bad': { cardIndex: 99, updatedAtIso: 'x' },
      'verb-ok': { cardIndex: 1, updatedAtIso: 'x' },
    }),
  });
  assert.equal(getVerbStoryProgress('verb-bad', store), null);
  assert.equal(getVerbStoryProgress('verb-ok', store)?.cardIndex, 1);
});
