import test from 'node:test';
import assert from 'node:assert/strict';
import {
  VICTORY_SOUND_LIBRARY,
  getVictorySoundById,
  playVictoryChime,
  resolveQcmComboSound,
  resolveSprintVictorySound,
} from './victoryEffects';

test('Victory Sound Effects catalog covers combo, sprint, and milestone sounds with valid audio envelopes', () => {
  assert.ok(VICTORY_SOUND_LIBRARY.length >= 9);
  const categories = new Set(VICTORY_SOUND_LIBRARY.map((s) => s.category));
  assert.ok(categories.has('combo'));
  assert.ok(categories.has('sprint'));
  assert.ok(categories.has('milestone'));

  for (const sfx of VICTORY_SOUND_LIBRARY) {
    assert.ok(sfx.nameAr.length > 0);
    assert.ok(sfx.durationMs > 0 && sfx.durationMs <= 1000, `Short SFX expected for ${sfx.id}`);
    assert.ok(sfx.notes.length >= 2, `Expected multi-note motif for ${sfx.id}`);
    assert.equal(getVictorySoundById(sfx.id).id, sfx.id);
    for (const note of sfx.notes) {
      assert.ok(note.freq >= 200 && note.freq <= 2500);
      assert.ok(note.dur > 0 && note.dur <= 0.5);
    }
  }
});

test('resolveQcmComboSound escalates cleanly across correct_soft, combo3, combo5, and combo_legend', () => {
  assert.equal(resolveQcmComboSound(0), null);
  assert.equal(resolveQcmComboSound(-2), null);
  assert.equal(resolveQcmComboSound(1), 'correct_soft');
  assert.equal(resolveQcmComboSound(2), 'correct_soft');
  assert.equal(resolveQcmComboSound(3), 'combo3');
  assert.equal(resolveQcmComboSound(4), 'correct_soft');
  assert.equal(resolveQcmComboSound(5), 'combo5');
  assert.equal(resolveQcmComboSound(6), 'correct_soft');
  assert.equal(resolveQcmComboSound(7), 'combo_legend');
  assert.equal(resolveQcmComboSound(10), 'combo_legend');
});

test('resolveSprintVictorySound differentiates perfect (>=90%), complete (>=60%), and encouraging wrap-up', () => {
  assert.equal(resolveSprintVictorySound(0, 0), null);
  assert.equal(resolveSprintVictorySound(10, 10), 'sprint_perfect');
  assert.equal(resolveSprintVictorySound(9, 10), 'sprint_perfect');
  assert.equal(resolveSprintVictorySound(7, 10), 'sprint_complete');
  assert.equal(resolveSprintVictorySound(6, 10), 'sprint_complete');
  assert.equal(resolveSprintVictorySound(4, 10), 'drill_win');
});

test('playVictoryChime respects mute flag and fails safely outside browser', () => {
  assert.equal(playVictoryChime('combo5', false), false);
  assert.equal(playVictoryChime('sprint_perfect', true), false);
});
