// src/lib/secureLocalStorage.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearCustomStorageSecret,
  decryptLocalPayload,
  encryptLocalPayload,
  isEncryptedEnvelope,
  setCustomStorageSecret,
} from './secureLocalStorage';

const SAMPLE_FP = 'fp1|anchor_abc1234567890|mozilla/x|ar-dz|Africa/Algiers|24|8';
const OTHER_FP = 'fp1|anchor_different_9999|mozilla/x|ar-dz|Africa/Algiers|24|8';

test('encrypts and decrypts UserMethodoState and CurriculumProgress round-trip with opaque ciphertext', () => {
  const methodoPayload = JSON.stringify({
    current_day: 12,
    streak_days: 7,
    radar_scores: { chk_analyse: 85, chk_complex_validate: 72 },
    completed_days: [1, 2, 3, 4],
    label: 'التخصص الوظيفي للبروتينات',
  });

  const envelope = encryptLocalPayload('meftah_genz_dz_v2', methodoPayload, {
    deviceFingerprint: SAMPLE_FP,
  });

  assert.equal(isEncryptedEnvelope(envelope), true);
  assert.equal(envelope.includes('radar_scores'), false);
  assert.equal(envelope.includes('streak_days'), false);
  assert.equal(envelope.includes('التخصص'), false);

  const decrypted = decryptLocalPayload('meftah_genz_dz_v2', envelope, {
    deviceFingerprint: SAMPLE_FP,
  });
  assert.equal(decrypted.ok, true);
  if (decrypted.ok) {
    assert.equal(decrypted.plaintext, methodoPayload);
  }
});

test('rejects bit-flipped ciphertext, plaintext JSON tampering, and cross-key ciphertext swaps', () => {
  const progressPayload = JSON.stringify({
    completed_lessons: ['u1', 'u2'],
    mastered_flashcards: ['fc-1', 'fc-2'],
    quiz_best_pct: 92,
    quiz_runs: 4,
  });

  const envelope = encryptLocalPayload('kunz_genz_curriculum_v1', progressPayload, {
    deviceFingerprint: SAMPLE_FP,
  });

  // 1. Plaintext DevTools injection must be rejected
  const plaintextInject = decryptLocalPayload('kunz_genz_curriculum_v1', progressPayload, {
    deviceFingerprint: SAMPLE_FP,
  });
  assert.equal(plaintextInject.ok, false);

  // 2. Single-character tampering inside the ciphertext/MAC envelope must fail MAC verification
  const lastChar = envelope.slice(-1);
  const mutatedChar = lastChar === 'A' ? 'B' : 'A';
  const tampered = envelope.slice(0, -1) + mutatedChar;
  const tamperedResult = decryptLocalPayload('kunz_genz_curriculum_v1', tampered, {
    deviceFingerprint: SAMPLE_FP,
  });
  assert.equal(tamperedResult.ok, false);

  // 3. Cross-key swap (copying encrypted CurriculumProgress into UserMethodoState key) must fail AAD MAC
  const swappedResult = decryptLocalPayload('meftah_genz_dz_v2', envelope, {
    deviceFingerprint: SAMPLE_FP,
  });
  assert.equal(swappedResult.ok, false);
});

test('binds encryption to device fingerprint and optional custom user secret', () => {
  const payload = JSON.stringify({ streak_days: 15, quiz_best_pct: 100 });

  // Device fingerprint isolation
  const deviceOnly = encryptLocalPayload('meftah_genz_dz_v2', payload, {
    deviceFingerprint: SAMPLE_FP,
  });
  const foreignDevice = decryptLocalPayload('meftah_genz_dz_v2', deviceOnly, {
    deviceFingerprint: OTHER_FP,
  });
  assert.equal(foreignDevice.ok, false);

  // Custom user secret layering
  setCustomStorageSecret('BacSVT-2026-Secret!');
  try {
    const withSecret = encryptLocalPayload('meftah_genz_dz_v2', payload, {
      deviceFingerprint: SAMPLE_FP,
    });
    const okDecrypt = decryptLocalPayload('meftah_genz_dz_v2', withSecret, {
      deviceFingerprint: SAMPLE_FP,
    });
    assert.equal(okDecrypt.ok, true);

    const wrongSecret = decryptLocalPayload('meftah_genz_dz_v2', withSecret, {
      deviceFingerprint: SAMPLE_FP,
      customSecret: 'Wrong-Secret',
    });
    assert.equal(wrongSecret.ok, false);

    const noSecret = decryptLocalPayload('meftah_genz_dz_v2', withSecret, {
      deviceFingerprint: SAMPLE_FP,
      customSecret: null,
    });
    assert.equal(noSecret.ok, false);
  } finally {
    clearCustomStorageSecret();
  }
});
