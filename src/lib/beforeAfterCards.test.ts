// src/lib/beforeAfterCards.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BEFORE_AFTER_CARDS,
  BEFORE_AFTER_CATEGORIES,
  filterBeforeAfterCards,
  pickBeforeAfterCardForChapter,
} from './beforeAfterCards';

test('catalog contains exactly 30 unique ONEC Avant/Après cards covering all 6 categories', () => {
  assert.equal(BEFORE_AFTER_CARDS.length, 30);
  const ids = new Set(BEFORE_AFTER_CARDS.map((c) => c.id));
  assert.equal(ids.size, 30);

  for (const cat of BEFORE_AFTER_CATEGORIES) {
    const items = filterBeforeAfterCards(cat.id);
    assert.ok(items.length >= 3, `category ${cat.id} should have at least 3 cards`);
  }
});

test('covers all 5 official document analysis modes and full Geology domain', () => {
  const analysisCards = filterBeforeAfterCards('analysis_5_modes');
  assert.ok(analysisCards.length >= 5);
  const geoCards = filterBeforeAfterCards('domain3_geology');
  assert.equal(geoCards.length, 5);
  const geoText = geoCards.map((c) => `${c.titleAr} ${c.afterOnecAr}`).join(' ');
  assert.ok(geoText.includes('الغوص'));
  assert.ok(geoText.includes('الأوفيوليت'));
  assert.ok(geoText.includes('إكلوجيت'));
  assert.ok(geoText.includes('غوتنبرغ'));
});

test('pickBeforeAfterCardForChapter returns chapter-matched card deterministically', () => {
  const u1Card = pickBeforeAfterCardForChapter('u1', 1);
  assert.equal(u1Card.chapterId, 'u1');
  const geoCard = pickBeforeAfterCardForChapter('d3-struct', 2);
  assert.equal(geoCard.chapterId, 'd3-struct');
});
