// src/lib/stateConsistencyCheck.test.ts
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialCurriculumProgress,
  type CurriculumProgress,
} from './curriculumEngine';
import { createInitialUserState } from './methodoEngine';
import {
  CURRICULUM_PROGRESS_STORAGE_KEY,
  METHODO_STATE_STORAGE_KEY,
  STATE_CONSISTENCY_STORAGE_KEY,
  canonicalizeForSha256,
  computeStateConsistencyHashes,
  recordStateConsistencySnapshot,
  verifyStateConsistencyOnLoad,
  type StateConsistencyStorageAdapter,
} from './stateConsistencyCheck';

function createMemoryStorage(): StateConsistencyStorageAdapter & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (key) => (map.has(key) ? map.get(key)! : null),
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

describe('SHA-256 State Consistency Check utility', () => {
  it('produces deterministic canonical JSON and 64-char SHA-256 hex digests independent of key order', () => {
    const a = canonicalizeForSha256({ z: 1, a: { d: 4, b: 2 }, arr: [3, 1, 2] });
    const b = canonicalizeForSha256({ a: { b: 2, d: 4 }, arr: [3, 1, 2], z: 1 });
    assert.equal(a, b);

    const methodo = createInitialUserState('2026-03-10');
    const curriculum = createInitialCurriculumProgress();
    const hashes = computeStateConsistencyHashes(methodo, curriculum, 'fp-test-device-1');

    assert.match(hashes.methodoHash, /^[0-9a-f]{64}$/);
    assert.match(hashes.curriculumHash, /^[0-9a-f]{64}$/);
    assert.match(hashes.combinedHash, /^[0-9a-f]{64}$/);
  });

  it('initializes baseline SHA-256 snapshot on clean fresh install and verifies cleanly on next load', () => {
    const storage = createMemoryStorage();
    const methodo = createInitialUserState('2026-03-10');
    const curriculum = createInitialCurriculumProgress();

    const firstLoad = verifyStateConsistencyOnLoad(methodo, curriculum, {
      storage,
      deviceFingerprint: 'fp-fresh-install',
      tamperEventsCount: 0,
    });
    assert.equal(firstLoad.valid, true);
    assert.equal(firstLoad.status, 'initialized');
    assert.ok(storage.getItem(STATE_CONSISTENCY_STORAGE_KEY));

    const secondLoad = verifyStateConsistencyOnLoad(methodo, curriculum, {
      storage,
      deviceFingerprint: 'fp-fresh-install',
      tamperEventsCount: 0,
    });
    assert.equal(secondLoad.valid, true);
    assert.equal(secondLoad.status, 'verified');
  });

  it('detects manual tampering of UserMethodoState via methodoHash mismatch', () => {
    const storage = createMemoryStorage();
    const methodo = createInitialUserState('2026-03-10');
    const curriculum = createInitialCurriculumProgress();

    recordStateConsistencySnapshot(methodo, curriculum, {
      storage,
      deviceFingerprint: 'fp-device-a',
    });

    const tamperedMethodo = {
      ...methodo,
      current_day: 99,
      streak_days: 365,
    };

    const verdict = verifyStateConsistencyOnLoad(tamperedMethodo, curriculum, {
      storage,
      deviceFingerprint: 'fp-device-a',
      tamperEventsCount: 0,
    });
    assert.equal(verdict.valid, false);
    assert.equal(verdict.status, 'tampered');
    assert.equal(verdict.reason, 'methodo_hash_mismatch');
  });

  it('detects manual tampering of CurriculumProgress via curriculumHash mismatch', () => {
    const storage = createMemoryStorage();
    const methodo = createInitialUserState('2026-03-10');
    const curriculum = createInitialCurriculumProgress();

    recordStateConsistencySnapshot(methodo, curriculum, {
      storage,
      deviceFingerprint: 'fp-device-b',
    });

    const tamperedCurriculum = {
      ...curriculum,
      completed_lessons: ['u1', 'u2', 'u3', 'u4', 'u5', 'u6'] as CurriculumProgress['completed_lessons'],
    };

    const verdict = verifyStateConsistencyOnLoad(methodo, tamperedCurriculum, {
      storage,
      deviceFingerprint: 'fp-device-b',
      tamperEventsCount: 0,
    });
    assert.equal(verdict.valid, false);
    assert.equal(verdict.status, 'tampered');
    assert.equal(verdict.reason, 'curriculum_hash_mismatch');
  });

  it('detects state transplanted from another device via combinedHash mismatch', () => {
    const storage = createMemoryStorage();
    const methodo = createInitialUserState('2026-03-10');
    const curriculum = createInitialCurriculumProgress();

    recordStateConsistencySnapshot(methodo, curriculum, {
      storage,
      deviceFingerprint: 'fp-original-device',
    });

    const verdict = verifyStateConsistencyOnLoad(methodo, curriculum, {
      storage,
      deviceFingerprint: 'fp-cloned-device',
      tamperEventsCount: 0,
    });
    assert.equal(verdict.valid, false);
    assert.equal(verdict.status, 'tampered');
    assert.equal(verdict.reason, 'combined_hash_mismatch');
  });

  it('detects deletion of the SHA-256 integrity record when persisted state exists', () => {
    const storage = createMemoryStorage();
    const methodo = createInitialUserState('2026-03-10');
    const curriculum = createInitialCurriculumProgress();

    storage.setItem(METHODO_STATE_STORAGE_KEY, 'kunzenc:v1:simulated-blob');
    storage.setItem(CURRICULUM_PROGRESS_STORAGE_KEY, 'kunzenc:v1:simulated-blob');

    const verdict = verifyStateConsistencyOnLoad(methodo, curriculum, {
      storage,
      deviceFingerprint: 'fp-device-c',
      tamperEventsCount: 0,
    });
    assert.equal(verdict.valid, false);
    assert.equal(verdict.status, 'tampered');
    assert.equal(verdict.reason, 'missing_integrity_hash');
  });

  it('detects corrupted integrity JSON and encrypted-storage tamper events', () => {
    const storage = createMemoryStorage();
    const methodo = createInitialUserState('2026-03-10');
    const curriculum = createInitialCurriculumProgress();

    storage.setItem(STATE_CONSISTENCY_STORAGE_KEY, '{not-valid-json');
    const corruptVerdict = verifyStateConsistencyOnLoad(methodo, curriculum, {
      storage,
      deviceFingerprint: 'fp-device-d',
      tamperEventsCount: 0,
    });
    assert.equal(corruptVerdict.valid, false);
    assert.equal(corruptVerdict.reason, 'corrupted_integrity_record');

    recordStateConsistencySnapshot(methodo, curriculum, {
      storage,
      deviceFingerprint: 'fp-device-d',
    });
    const encryptedTamperVerdict = verifyStateConsistencyOnLoad(methodo, curriculum, {
      storage,
      deviceFingerprint: 'fp-device-d',
      tamperEventsCount: 1,
    });
    assert.equal(encryptedTamperVerdict.valid, false);
    assert.equal(encryptedTamperVerdict.reason, 'encrypted_storage_tampered');
  });
});
