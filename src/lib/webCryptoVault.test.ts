// src/lib/webCryptoVault.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AES_GCM_ENVELOPE_PREFIX,
  SESSION_VAULT_KEY_PREFIX,
  decryptWithAesGcm,
  encryptWithAesGcm,
  getActiveEncryptionKeyStatus,
  isAesGcmEnvelope,
  readAesGcmStorage,
  setVaultCustomSecret,
  wipeAllEncryptionKeys,
  writeAesGcmStorage,
  type StorageLike,
} from './webCryptoVault';

const FP_A = 'fp1|anchor_student_alpha_11111111|mozilla/x|ar-dz|Africa/Algiers|24|8';
const FP_B = 'fp1|anchor_student_beta_22222222|mozilla/x|ar-dz|Africa/Algiers|24|8';

function createMemoryStorage(initial: Record<string, string> = {}): StorageLike & {
  dump(): Record<string, string>;
} {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    get length() {
      return map.size;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
    removeItem(key: string) {
      map.delete(key);
    },
    dump() {
      return Object.fromEntries(map.entries());
    },
  };
}

test('AES-256-GCM encrypts and decrypts sensitive localStorage payloads with unique IVs and opaque ciphertext', async () => {
  wipeAllEncryptionKeys();
  const payload = JSON.stringify({
    current_day: 14,
    streak_days: 9,
    radar_scores: { chk_analyse: 91 },
    note: 'مراجعة تركيب البروتين',
  });

  const env1 = await encryptWithAesGcm('meftah_genz_dz_v2', payload, {
    deviceFingerprint: FP_A,
  });
  const env2 = await encryptWithAesGcm('meftah_genz_dz_v2', payload, {
    deviceFingerprint: FP_A,
  });

  assert.equal(isAesGcmEnvelope(env1), true);
  assert.ok(env1.startsWith(AES_GCM_ENVELOPE_PREFIX));
  // Random 96-bit IV guarantees semantic security (two encryptions of same plaintext differ)
  assert.notEqual(env1, env2);
  // Plaintext keywords must NEVER leak into ciphertext
  assert.equal(env1.includes('radar_scores'), false);
  assert.equal(env1.includes('البروتين'), false);

  const dec = await decryptWithAesGcm('meftah_genz_dz_v2', env1, {
    deviceFingerprint: FP_A,
  });
  assert.equal(dec.ok, true);
  if (dec.ok) {
    assert.equal(dec.plaintext, payload);
    assert.equal(dec.mode, 'device');
  }
});

test('AES-256-GCM rejects bit-flipped ciphertext, cross-key AAD swaps, and foreign device fingerprints', async () => {
  const payload = JSON.stringify({ completed_lessons: ['u1', 'u2'], quiz_best_pct: 96 });
  const env = await encryptWithAesGcm('kunz_genz_curriculum_v1', payload, {
    deviceFingerprint: FP_A,
  });

  // 1. Tamper a single base64 character inside ciphertext/GCM tag
  const b64Body = env.slice(AES_GCM_ENVELOPE_PREFIX.length);
  const bytes = Buffer.from(b64Body, 'base64');
  bytes[bytes.length - 1] ^= 0x01; // Flip 1 bit in GCM auth tag
  const tamperedEnv = `${AES_GCM_ENVELOPE_PREFIX}${bytes.toString('base64')}`;
  const tamperedRes = await decryptWithAesGcm('kunz_genz_curriculum_v1', tamperedEnv, {
    deviceFingerprint: FP_A,
  });
  assert.equal(tamperedRes.ok, false);
  if (!tamperedRes.ok) {
    assert.equal(tamperedRes.reason, 'auth_failed');
  }

  // 2. Cross-key swap must fail AAD verification
  const swappedRes = await decryptWithAesGcm('meftah_genz_dz_v2', env, {
    deviceFingerprint: FP_A,
  });
  assert.equal(swappedRes.ok, false);
  if (!swappedRes.ok) {
    assert.equal(swappedRes.reason, 'auth_failed');
  }

  // 3. Different device fingerprint cannot decrypt
  const foreignRes = await decryptWithAesGcm('kunz_genz_curriculum_v1', env, {
    deviceFingerprint: FP_B,
  });
  assert.equal(foreignRes.ok, false);
  if (!foreignRes.ok) {
    assert.equal(foreignRes.reason, 'auth_failed');
  }
});

test('session-scoped AES-256-GCM keys are non-extractable, kept strictly in memory, and wiped irreversibly on logout', async () => {
  wipeAllEncryptionKeys();
  const storage = createMemoryStorage({
    kunz_bac_svt_theme: 'light',
  });

  const sessionKey = `${SESSION_VAULT_KEY_PREFIX}student_notes`;
  const sensitiveRecord = {
    draftNote: 'ملاحظات خاصة للجلسة الحالية',
    sessionMarker: 'session-only-9876',
  };

  setVaultCustomSecret('TempUserPassphrase!2026');
  const wrote = await writeAesGcmStorage(sessionKey, sensitiveRecord, {
    mode: 'session',
    storage,
  });
  assert.equal(wrote, true);

  // Confirm localStorage contains ONLY opaque AES-GCM envelope (zero keys, zero plaintext)
  const rawStored = storage.getItem(sessionKey);
  assert.ok(rawStored && isAesGcmEnvelope(rawStored));
  assert.equal(rawStored.includes('session-only-9876'), false);
  assert.equal(JSON.stringify(storage.dump()).includes('TempUserPassphrase'), false);

  // Confirm key status reflects active in-memory non-extractable key
  const activeStatus = getActiveEncryptionKeyStatus();
  assert.equal(activeStatus.webCryptoSupported, true);
  assert.equal(activeStatus.algorithm, 'AES-256-GCM');
  assert.equal(activeStatus.extractableKeys, false);
  assert.equal(activeStatus.hasSessionKey, true);
  assert.equal(activeStatus.hasCustomSecret, true);
  assert.ok(activeStatus.cachedKeyCount >= 1);

  // Decrypt succeeds while session is active
  const beforeLogout = await readAesGcmStorage<typeof sensitiveRecord>(sessionKey, {
    storage,
  });
  assert.equal(beforeLogout.ok, true);
  if (beforeLogout.ok) {
    assert.deepEqual(beforeLogout.data, sensitiveRecord);
    assert.equal(beforeLogout.mode, 'session');
  }

  // Snapshot ciphertext BEFORE logout wipe to verify cryptographic unrecoverability
  const ciphertextBeforeLogout = rawStored;

  // LOGOUT: wipe all encryption keys and purge session-bound localStorage entries
  const wipeReport = wipeAllEncryptionKeys({
    purgeSessionVaultKeys: true,
    storage,
  });
  assert.ok(wipeReport.wipedKeyCount >= 1);
  assert.ok(wipeReport.purgedStorageKeys.includes(sessionKey));

  // Verify ALL in-memory key handles & custom secret are completely erased
  const afterStatus = getActiveEncryptionKeyStatus();
  assert.equal(afterStatus.cachedKeyCount, 0);
  assert.equal(afterStatus.hasSessionKey, false);
  assert.equal(afterStatus.hasCustomSecret, false);
  assert.ok(afterStatus.lastWipedAtIso);

  // Session ciphertext is permanently undecryptable even if an attacker saved a copy!
  const decryptAfterWipe = await decryptWithAesGcm(sessionKey, ciphertextBeforeLogout);
  assert.equal(decryptAfterWipe.ok, false);
  if (!decryptAfterWipe.ok) {
    assert.equal(decryptAfterWipe.reason, 'key_wiped');
  }

  // And non-session legitimate keys remain untouched
  assert.equal(storage.getItem('kunz_bac_svt_theme'), 'light');
  assert.equal(storage.getItem(sessionKey), null);
});

test('writeAesGcmStorage + readAesGcmStorage detect tampered localStorage entry and remove it safely', async () => {
  wipeAllEncryptionKeys();
  const storage = createMemoryStorage();

  await writeAesGcmStorage(
    'meftah_genz_dz_v2',
    { current_day: 3, streak_days: 2 },
    { deviceFingerprint: FP_A, storage },
  );

  // Corrupt stored value directly in localStorage
  const raw = storage.getItem('meftah_genz_dz_v2')!;
  storage.setItem('meftah_genz_dz_v2', `${raw.slice(0, -4)}XXXX`);

  const readRes = await readAesGcmStorage('meftah_genz_dz_v2', {
    deviceFingerprint: FP_A,
    storage,
  });
  assert.equal(readRes.ok, false);
  if (!readRes.ok) {
    assert.equal(readRes.reason, 'tampered');
  }
  // Corrupted entry must be scrubbed from storage
  assert.equal(storage.getItem('meftah_genz_dz_v2'), null);
});
