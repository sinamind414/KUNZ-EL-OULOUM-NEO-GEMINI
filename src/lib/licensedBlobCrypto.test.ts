// src/lib/licensedBlobCrypto.test.ts
// Unit tests for:
//   1. Strict `< 1 MB` chunk size clamping (`clampChunkSizeUnder1MB`)
//   2. Server-gated `crypto.subtle` blob decryption via Android Keystore bridge:
//      - Strictly blocks Android Keystore lookup & `crypto.subtle.decrypt` if server rejects license
//      - Succeeds and returns intact Blob + JSON once server validates activation license
//   3. Resumable chunked download + `localStorage` checkpoint recovery after network drop

import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  MAX_SAFE_CHUNK_BYTES,
  ONE_MEGABYTE_BYTES,
  clampChunkSizeUnder1MB,
  clearAllResumableUnitCheckpoints,
  clearServerLicenseValidationCache,
  decryptBlobAfterServerValidation,
  deleteResumableUnitCheckpoint,
  encryptBlobWithSubtle,
  readResumableUnitCheckpoint,
  saveResumableUnitCheckpoint,
  type StorageLike,
} from './licensedBlobCrypto';
import {
  acquireLessonEncryptionKey,
  computeSha256Hex,
  type CapacitorKunzKeystorePlugin,
} from './keystoreCryptoLayer';
import { executeChunkedRangeFetch } from './chunkedRangeDownloader';
import { serializePremiumLessonPackPayload } from './premiumLessonPackEngine';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

test('clampChunkSizeUnder1MB strictly enforces chunks smaller than 1 MB', () => {
  assert.ok(clampChunkSizeUnder1MB(2 * ONE_MEGABYTE_BYTES) < ONE_MEGABYTE_BYTES);
  assert.equal(clampChunkSizeUnder1MB(2 * ONE_MEGABYTE_BYTES), MAX_SAFE_CHUNK_BYTES);
  assert.equal(clampChunkSizeUnder1MB(ONE_MEGABYTE_BYTES), MAX_SAFE_CHUNK_BYTES);
  assert.equal(clampChunkSizeUnder1MB(64 * 1024), 64 * 1024);
  assert.equal(clampChunkSizeUnder1MB(512), 4 * 1024);
  assert.equal(clampChunkSizeUnder1MB(undefined), 32 * 1024);
});

test('crypto.subtle blob wrapper refuses local decryption until server validates device activation license via Android Keystore bridge', async () => {
  clearServerLicenseValidationCache();

  const keystoreMasterHex =
    '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
  let keystoreCallCount = 0;

  const mockKeystorePlugin: CapacitorKunzKeystorePlugin = {
    async retrieveActivationKey(opts) {
      keystoreCallCount += 1;
      return {
        keyHex: keystoreMasterHex,
        keyId: `ks-${opts.entitlementId}`,
        hardwareBacked: true,
        storageBackend: 'android_keystore_strongbox',
      };
    },
  };

  // Pre-encrypt a premium lesson blob on the licensed device
  const encryptKey = await acquireLessonEncryptionKey({
    entitlementId: 'lic-bac-2027-42',
    validationSeal: 'server-seal-abc',
    deviceId: 'android-device-licensed-01',
    isSubscriptionActive: true,
    keystorePluginOverride: mockKeystorePlugin,
  });
  const payloadJson = serializePremiumLessonPackPayload('lesson-pack-d1-immunity');
  const envelope = await encryptBlobWithSubtle({
    resourceId: 'lesson-pack-d1-immunity',
    blob: new Blob([payloadJson], { type: 'application/json' }),
    keyHandle: encryptKey,
  });

  // Reset call count before testing decryption gate
  keystoreCallCount = 0;

  // Case 1: Server rejects activation license (401) -> MUST NOT invoke Android Keystore or decrypt!
  const rejectedFetch: typeof fetch = async () =>
    new Response(
      JSON.stringify({ valid: false, error: 'License revoked or invalid device' }),
      { status: 401, headers: { 'Content-Type': 'application/json' } },
    );

  const blocked = await decryptBlobAfterServerValidation({
    envelope,
    expectedResourceId: 'lesson-pack-d1-immunity',
    requiresServerLicenseValidation: true,
    token: 'forged-or-revoked-token',
    deviceId: 'android-device-licensed-01',
    forceServerRevalidation: true,
    keystorePluginOverride: mockKeystorePlugin,
    fetchImpl: rejectedFetch,
  });

  assert.equal(blocked.ok, false);
  if (!blocked.ok) {
    assert.equal(blocked.reason, 'license_not_validated');
  }
  assert.equal(
    keystoreCallCount,
    0,
    'Android Keystore bridge must never be invoked when server rejects license',
  );

  // Case 2: Server validates device activation license (200 valid: true) -> Keystore + crypto.subtle decrypt succeeds!
  let sawKeystoreAliasHeader = '';
  const approvedFetch: typeof fetch = async (_url, init) => {
    const hdrs = (init?.headers ?? {}) as Record<string, string>;
    sawKeystoreAliasHeader = hdrs['X-Kunz-Keystore-Alias'] ?? '';
    return new Response(
      JSON.stringify({
        valid: true,
        domains: ['d1', 'd2', 'd3'],
        validatedAtIso: new Date().toISOString(),
        validationSeal: 'server-seal-abc',
        license: { id: 'lic-bac-2027-42' },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  };

  const decrypted = await decryptBlobAfterServerValidation({
    envelope,
    expectedResourceId: 'lesson-pack-d1-immunity',
    requiresServerLicenseValidation: true,
    token: 'valid-server-signed-token',
    deviceId: 'android-device-licensed-01',
    forceServerRevalidation: true,
    keystorePluginOverride: mockKeystorePlugin,
    fetchImpl: approvedFetch,
  });

  assert.equal(sawKeystoreAliasHeader, 'kunz_svt_lesson_aes256_master');
  assert.equal(keystoreCallCount, 1);
  assert.equal(decrypted.ok, true);
  if (decrypted.ok) {
    assert.equal(decrypted.validatedByServer, true);
    assert.equal(decrypted.hardwareBacked, true);
    assert.equal(decrypted.keySource, 'android_keystore_capacitor');
    assert.equal(decrypted.text, payloadJson);
    assert.equal(await decrypted.blob.text(), payloadJson);
  }
});

test('localStorage checkpoint persistence recovers chunked <1MB download after interruption without restarting from byte 0', async () => {
  const storage = createMemoryStorage();
  clearAllResumableUnitCheckpoints(storage);

  const unitId = 'lesson-pack-d2-energy';
  const fullJson = serializePremiumLessonPackPayload(unitId);
  const fullBytes = new TextEncoder().encode(fullJson);
  const sha256 = createHash('sha256').update(fullBytes).digest('hex');
  const etag = `"${sha256.slice(0, 24)}"`;
  const chunkSize = clampChunkSizeUnder1MB(4096); // strictly < 1 MB

  let requestNum = 0;
  const rangeRequests: string[] = [];
  const savedIdb: { bytes: Uint8Array | null } = { bytes: null };

  const mockFetch: typeof fetch = async (_url, init) => {
    requestNum += 1;
    const headers = (init?.headers ?? {}) as Record<string, string>;
    rangeRequests.push(headers.Range ?? '');

    // Drop network on chunk 2
    if (requestNum === 2) {
      throw new TypeError('Simulated offline drop');
    }

    const match = /^bytes=(\d+)-(\d+)$/.exec(headers.Range ?? '');
    assert.ok(match);
    const start = Number.parseInt(match[1], 10);
    const end = Math.min(Number.parseInt(match[2], 10), fullBytes.byteLength - 1);
    const slice = fullBytes.slice(start, end + 1);

    return new Response(slice, {
      status: 206,
      headers: {
        'Content-Range': `bytes ${start}-${end}/${fullBytes.byteLength}`,
        'Content-Length': String(slice.byteLength),
        'Accept-Ranges': 'bytes',
        ETag: etag,
        'X-Kunz-Pack-Sha256': sha256,
      },
    });
  };

  // Run 1: interrupted after chunk 1
  const interrupted = await executeChunkedRangeFetch({
    url: `/api/packs/lessons/${unitId}`,
    headers: { Authorization: 'Bearer valid' },
    chunkSizeBytes: chunkSize,
    maxChunkRetries: 0,
    fetchImpl: mockFetch,
    onChunkPersisted: (snap) => {
      savedIdb.bytes = snap.bytes;
      saveResumableUnitCheckpoint(
        {
          unitId,
          endpoint: `/api/packs/lessons/${unitId}`,
          receivedBytes: snap.bytes.byteLength,
          totalBytes: snap.totalBytes,
          chunksCompleted: Math.ceil(snap.bytes.byteLength / chunkSize),
          chunkSizeBytes: chunkSize,
          etag: snap.etag,
          expectedSha256Hex: snap.expectedSha256Hex,
          status: 'paused',
          updatedAtIso: new Date().toISOString(),
        },
        storage,
      );
    },
  });

  assert.equal(interrupted.ok, false);

  // Verify checkpoint persisted in localStorage across reload
  const checkpoint = readResumableUnitCheckpoint(unitId, storage);
  assert.ok(checkpoint);
  assert.equal(checkpoint.receivedBytes, chunkSize);
  assert.equal(checkpoint.totalBytes, fullBytes.byteLength);
  assert.equal(checkpoint.etag, etag);

  // Run 2: recover from checkpoint without restarting from byte 0
  const recovered = await executeChunkedRangeFetch({
    url: checkpoint.endpoint,
    headers: { Authorization: 'Bearer valid' },
    chunkSizeBytes: checkpoint.chunkSizeBytes,
    initialBuffer: savedIdb.bytes,
    initialTotalBytes: checkpoint.totalBytes,
    initialExpectedSha256Hex: checkpoint.expectedSha256Hex,
    initialEtag: checkpoint.etag,
    maxChunkRetries: 0,
    fetchImpl: mockFetch,
  });

  assert.equal(recovered.ok, true);
  if (recovered.ok) {
    assert.equal(recovered.resumedFromBytes, chunkSize);
    assert.equal(await computeSha256Hex(recovered.bytes), sha256);
    deleteResumableUnitCheckpoint(unitId, storage);
  }

  assert.equal(readResumableUnitCheckpoint(unitId, storage), null);
  assert.equal(rangeRequests[0], 'bytes=0-4095');
  assert.ok(
    rangeRequests[2]?.startsWith('bytes=4096-'),
    `Expected recovery Range request starting at 4096, got ${rangeRequests[2]}`,
  );
});
