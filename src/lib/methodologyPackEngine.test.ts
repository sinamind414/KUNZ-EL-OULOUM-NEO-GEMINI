import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import {
  DEFAULT_RANGE_CHUNK_BYTES,
  METHODOLOGY_UNIT_DESCRIPTORS,
  METHODOLOGY_UNIT_MAX_BYTES,
  buildMethodologyUnitPayload,
  computeNextRangeWindow,
  isValidMethodologyUnitId,
  parseContentRangeHeader,
  serializeMethodologyUnitPayload,
} from './methodologyPackEngine';
import {
  acquireLessonEncryptionKey,
  computeSha256Hex,
  decryptLessonPayloadWithSubtle,
  encryptLessonPayloadWithSubtle,
  type CapacitorKunzKeystorePlugin,
} from './keystoreCryptoLayer';

test('splits methodology content into 4 modular units, every unit strictly under 1 MB', () => {
  assert.equal(METHODOLOGY_UNIT_DESCRIPTORS.length, 4);

  const freeUnits = METHODOLOGY_UNIT_DESCRIPTORS.filter((u) => u.isFreeTier);
  const premiumUnits = METHODOLOGY_UNIT_DESCRIPTORS.filter((u) => !u.isFreeTier);
  assert.equal(freeUnits.length, 2);
  assert.equal(premiumUnits.length, 2);

  for (const desc of METHODOLOGY_UNIT_DESCRIPTORS) {
    assert.equal(isValidMethodologyUnitId(desc.id), true);
    const payload = buildMethodologyUnitPayload(desc.id);
    assert.equal(payload.unitId, desc.id);
    assert.ok(payload.itemCount > 0, `${desc.id} should contain real items`);

    const serialized = serializeMethodologyUnitPayload(desc.id);
    const rawBytes = Buffer.byteLength(serialized, 'utf8');
    assert.ok(rawBytes > 500, `${desc.id} payload should not be empty`);
    assert.ok(
      rawBytes < METHODOLOGY_UNIT_MAX_BYTES,
      `${desc.id} (${rawBytes} bytes) must stay strictly under 1 MB`,
    );
  }

  assert.equal(isValidMethodologyUnitId('../etc/passwd'), false);
});

test('progressive HTTP Range chunk windowing resumes cleanly across multi-chunk downloads', () => {
  const totalBytes = 100_000;
  const chunkSize = DEFAULT_RANGE_CHUNK_BYTES; // 32,768 B

  const w1 = computeNextRangeWindow(0, null, chunkSize);
  assert.deepEqual(w1, {
    start: 0,
    end: 32767,
    rangeHeader: 'bytes=0-32767',
  });

  // Simulated network drop after 32,768 bytes -> resumes at byte 32,768
  const w2 = computeNextRangeWindow(32768, totalBytes, chunkSize);
  assert.deepEqual(w2, {
    start: 32768,
    end: 65535,
    rangeHeader: 'bytes=32768-65535',
  });

  const w3 = computeNextRangeWindow(65536, totalBytes, chunkSize);
  assert.deepEqual(w3, {
    start: 65536,
    end: 98303,
    rangeHeader: 'bytes=65536-98303',
  });

  // Final clamped window
  const w4 = computeNextRangeWindow(98304, totalBytes, chunkSize);
  assert.deepEqual(w4, {
    start: 98304,
    end: 99999,
    rangeHeader: 'bytes=98304-99999',
  });

  // Finished -> returns null
  assert.equal(computeNextRangeWindow(100_000, totalBytes, chunkSize), null);

  assert.deepEqual(parseContentRangeHeader('bytes 32768-65535/100000'), {
    start: 32768,
    end: 65535,
    total: 100000,
  });
  assert.equal(parseContentRangeHeader('invalid'), null);
});

test('crypto.subtle imports Capacitor Android Keystore key as non-extractable AES-256-GCM and enforces AAD & integrity', async () => {
  const raw256BitHex = randomBytes(32).toString('hex');
  let requestedEntitlement = '';

  const mockCapacitorKeystore: CapacitorKunzKeystorePlugin = {
    async retrieveActivationKey({ entitlementId }) {
      requestedEntitlement = entitlementId;
      return {
        keyHex: raw256BitHex,
        keyId: 'keystore-tee-key-01',
        hardwareBacked: true,
        storageBackend: 'android_keystore_strongbox',
      };
    },
  };

  const keyHandle = await acquireLessonEncryptionKey({
    entitlementId: 'lic_bac_2027_test',
    validationSeal: 'seal_abc',
    deviceId: 'dev_android_pixel',
    isSubscriptionActive: true,
    keystorePluginOverride: mockCapacitorKeystore,
  });

  assert.equal(requestedEntitlement, 'lic_bac_2027_test');
  assert.equal(keyHandle.state.ready, true);
  assert.equal(keyHandle.state.source, 'android_keystore_capacitor');
  assert.equal(keyHandle.state.hardwareBacked, true);
  assert.equal(keyHandle.state.keyId, 'keystore-tee-key-01');
  assert.equal(keyHandle.cryptoKey.extractable, false);

  const plaintextJson = serializeMethodologyUnitPayload('methodo-core-verbs');
  const expectedHash = await computeSha256Hex(new TextEncoder().encode(plaintextJson));

  const envelope = await encryptLessonPayloadWithSubtle({
    resourceId: 'methodo-core-verbs',
    plaintextJson,
    keyHandle,
    sha256Hex: expectedHash,
  });

  assert.equal(envelope.alg, 'AES-256-GCM');
  assert.equal(envelope.keySource, 'android_keystore_capacitor');
  assert.equal(envelope.sha256Hex, expectedHash);
  assert.notEqual(envelope.ciphertextBase64, plaintextJson);

  // Round-trip decryption succeeds
  const decrypted = await decryptLessonPayloadWithSubtle({
    envelope,
    keyHandle,
    expectedResourceId: 'methodo-core-verbs',
  });
  assert.equal(decrypted.ok, true);
  if (decrypted.ok) {
    assert.equal(decrypted.plaintextJson, plaintextJson);
  }

  // Cross-unit swap (wrong AAD resourceId) is rejected
  const wrongUnit = await decryptLessonPayloadWithSubtle({
    envelope,
    keyHandle,
    expectedResourceId: 'methodo-silver-drills',
  });
  assert.equal(wrongUnit.ok, false);

  // Tampering ciphertext fails GCM authentication tag
  const tamperedCipher =
    envelope.ciphertextBase64.slice(0, -4) +
    (envelope.ciphertextBase64.endsWith('AAAA') ? 'BBBB' : 'AAAA');
  const tamperedRes = await decryptLessonPayloadWithSubtle({
    envelope: { ...envelope, ciphertextBase64: tamperedCipher },
    keyHandle,
  });
  assert.equal(tamperedRes.ok, false);
});

test('Web SubtleCrypto fallback derives non-extractable AES-256-GCM key when Capacitor bridge is absent', async () => {
  const webHandle = await acquireLessonEncryptionKey({
    entitlementId: null,
    validationSeal: null,
    deviceId: 'web_device_xyz',
    isSubscriptionActive: false,
    keystorePluginOverride: null,
  });

  assert.equal(webHandle.state.ready, true);
  assert.equal(webHandle.state.source, 'web_subtle_pbkdf2');
  assert.equal(webHandle.state.hardwareBacked, false);
  assert.equal(webHandle.cryptoKey.extractable, false);

  const envelope = await encryptLessonPayloadWithSubtle({
    resourceId: 'lesson-u1-transcription',
    plaintextJson: JSON.stringify({ unit: 'u1', title: 'الاستنساخ' }),
    keyHandle: webHandle,
  });
  const dec = await decryptLessonPayloadWithSubtle({
    envelope,
    keyHandle: webHandle,
    expectedResourceId: 'lesson-u1-transcription',
  });
  assert.equal(dec.ok, true);
  if (dec.ok) {
    assert.deepEqual(JSON.parse(dec.plaintextJson), {
      unit: 'u1',
      title: 'الاستنساخ',
    });
  }
});
