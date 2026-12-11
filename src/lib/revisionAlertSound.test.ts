// src/lib/revisionAlertSound.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_REVISION_ALERT_SOUND_PREFERENCE,
  REVISION_ALERT_SOUNDS,
  clampAlertVolume,
  formatAlertVolumePercentAr,
  getRevisionAlertSoundById,
  isValidRevisionAlertSoundId,
  normalizeRevisionAlertSoundPreference,
  playRevisionAlertSound,
} from './revisionAlertSound';

test('catalog defines 6 distinct alert tones including a silent option and valid audible schedules', () => {
  assert.equal(REVISION_ALERT_SOUNDS.length, 6);
  const ids = new Set(REVISION_ALERT_SOUNDS.map((s) => s.id));
  assert.equal(ids.size, REVISION_ALERT_SOUNDS.length);

  const audible = REVISION_ALERT_SOUNDS.filter((s) => !s.isSilent);
  assert.equal(audible.length, 5);
  for (const sound of audible) {
    assert.ok(sound.notes.length >= 2, `${sound.id} should contain at least 2 harmonic/melodic notes`);
    for (const note of sound.notes) {
      assert.ok(note.freqHz >= 200 && note.freqHz <= 4000, `note freq out of pleasant range in ${sound.id}`);
      assert.ok(note.startSec >= 0, `startSec must be non-negative in ${sound.id}`);
      assert.ok(note.durationSec > 0 && note.durationSec <= 2, `durationSec invalid in ${sound.id}`);
      assert.ok(note.gain > 0 && note.gain <= 0.6, `gain must be gentle in ${sound.id}`);
    }
  }

  const silent = getRevisionAlertSoundById('silent');
  assert.equal(silent.isSilent, true);
  assert.equal(silent.notes.length, 0);
});

test('normalizes preferences cleanly and rejects invalid sound IDs or out-of-range volumes', () => {
  assert.equal(isValidRevisionAlertSoundId('bac_chime'), true);
  assert.equal(isValidRevisionAlertSoundId('unknown_sound'), false);

  assert.deepEqual(normalizeRevisionAlertSoundPreference(null), DEFAULT_REVISION_ALERT_SOUND_PREFERENCE);
  assert.deepEqual(
    normalizeRevisionAlertSoundPreference({ soundId: 'bad_id', volume: 5 }),
    { soundId: 'zen_bell', volume: 1 },
  );
  assert.deepEqual(
    normalizeRevisionAlertSoundPreference({ soundId: 'calm_marimba', volume: 0.01 }),
    { soundId: 'calm_marimba', volume: 0.15 },
  );
  assert.equal(clampAlertVolume(0.704), 0.7);
  assert.equal(formatAlertVolumePercentAr(0.7), '70%');
});

test('playRevisionAlertSound uses built-in default chime automatically and handles non-browser environment gracefully', () => {
  const defaultRes = playRevisionAlertSound({ context: 'session_done' });
  assert.equal(defaultRes.soundId, DEFAULT_REVISION_ALERT_SOUND_PREFERENCE.soundId);
  assert.equal(defaultRes.volume, DEFAULT_REVISION_ALERT_SOUND_PREFERENCE.volume);
  assert.equal(defaultRes.reason, 'unsupported');

  const silentRes = playRevisionAlertSound({ soundId: 'silent', volume: 0.8 });
  assert.equal(silentRes.played, false);
  assert.equal(silentRes.reason, 'silent');
  assert.equal(silentRes.soundId, 'silent');

  const nodeRes = playRevisionAlertSound({ soundId: 'bac_chime', volume: 0.7 });
  assert.equal(nodeRes.played, false);
  assert.equal(nodeRes.reason, 'unsupported');
  assert.equal(nodeRes.soundId, 'bac_chime');
});
