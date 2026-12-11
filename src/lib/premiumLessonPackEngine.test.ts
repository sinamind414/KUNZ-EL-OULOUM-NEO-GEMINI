// src/lib/premiumLessonPackEngine.test.ts
// Unit tests for:
//   1. Modular Premium Lesson Pack partitioning (u4..u11, strictly < 1 MB, zero free chapters)
//   2. Chunked HTTP `Range` downloader (`fetch` + `Range: bytes=start-end` -> 206) with mid-transfer
//      network drop & exact-byte resume + SHA-256 verification
//   3. Device-bound Android Keystore + HKDF-SHA256 + Web Crypto AES-256-GCM encryption rejecting
//      decryption outside the licensed device (`device_mismatch` & GCM AAD authentication failure)

import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  PREMIUM_LESSON_PACK_DESCRIPTORS,
  PREMIUM_LESSON_PACK_MAX_BYTES,
  buildPremiumLessonPackPayload,
  serializePremiumLessonPackPayload,
} from './premiumLessonPackEngine';
import { FREE_CORE_CHAPTER_IDS, PREMIUM_CORE_CHAPTER_IDS } from './threeLayerContent';
import { executeChunkedRangeFetch } from './chunkedRangeDownloader';
import {
  ANDROID_KEYSTORE_LESSON_ALIAS,
  acquireLessonEncryptionKey,
  computeSha256Hex,
  decryptLessonPayloadWithSubtle,
  encryptLessonPayloadWithSubtle,
  type CapacitorKunzKeystorePlugin,
} from './keystoreCryptoLayer';

test('modular premium lesson packs cover all 8 premium chapters (u4..u11), zero free chapters, and stay strictly under 1 MB', () => {
  assert.equal(PREMIUM_LESSON_PACK_DESCRIPTORS.length, 4);

  const covered = new Set<string>();
  for (const desc of PREMIUM_LESSON_PACK_DESCRIPTORS) {
    const payload = buildPremiumLessonPackPayload(desc.id);
    const json = serializePremiumLessonPackPayload(desc.id);
    const bytes = Buffer.byteLength(json, 'utf8');

    assert.ok(bytes > 0, `${desc.id} should not be empty`);
    assert.ok(
      bytes < PREMIUM_LESSON_PACK_MAX_BYTES,
      `${desc.id} (${bytes} bytes) must be strictly under 1 MB`,
    );
    assert.equal(payload.chapterCount, desc.chapterIds.length);

    for (const chId of Object.keys(payload.chapters)) {
      assert.ok(
        !FREE_CORE_CHAPTER_IDS.includes(chId as never),
        `Free chapter ${chId} must never appear inside premium lesson pack ${desc.id}`,
      );
      covered.add(chId);
    }
  }

  for (const premiumId of PREMIUM_CORE_CHAPTER_IDS) {
    assert.ok(covered.has(premiumId), `Premium chapter ${premiumId} must be covered`);
  }
});

test('executeChunkedRangeFetch resumes seamlessly from saved partial bytes after mid-download network drop', async () => {
  const fullJson = serializePremiumLessonPackPayload('lesson-pack-d1-immunity');
  const fullBytes = new TextEncoder().encode(fullJson);
  const sha256 = createHash('sha256').update(fullBytes).digest('hex');
  const etag = `"${sha256.slice(0, 24)}"`;
  const chunkSize = 4096;

  let callCount = 0;
  const seenRangeHeaders: string[] = [];
  const seenIfRangeHeaders: Array<string | undefined> = [];

  const mockFetch: typeof fetch = async (_input, init) => {
    callCount += 1;
    const headers = (init?.headers ?? {}) as Record<string, string>;
    const rangeHeader = headers.Range ?? '';
    seenRangeHeaders.push(rangeHeader);
    seenIfRangeHeaders.push(headers['If-Range']);

    // Simulate a sudden Algerian 3G drop on the 2nd chunk
    if (callCount === 2) {
      throw new TypeError('Network connection lost');
    }

    const match = /^bytes=(\d+)-(\d+)$/.exec(rangeHeader);
    assert.ok(match, `Expected bounded Range header, got "${rangeHeader}"`);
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

  const persisted: {
    bytes: Uint8Array | null;
    total: number;
    etag: string | null;
  } = {
    bytes: null,
    total: 0,
    etag: null,
  };

  // Attempt 1: downloads chunk 1 (0..4095), then fails on chunk 2 with maxChunkRetries: 0
  const firstRun = await executeChunkedRangeFetch({
    url: '/api/packs/lessons/lesson-pack-d1-immunity',
    headers: { Authorization: 'Bearer test-token' },
    chunkSizeBytes: chunkSize,
    maxChunkRetries: 0,
    fetchImpl: mockFetch,
    onChunkPersisted: (snap) => {
      persisted.bytes = snap.bytes;
      persisted.total = snap.totalBytes;
      persisted.etag = snap.etag;
    },
  });

  assert.equal(firstRun.ok, false);
  if (!firstRun.ok) {
    assert.equal(firstRun.reason, 'network_error');
    assert.equal(firstRun.partial.bytes.byteLength, chunkSize);
  }
  assert.ok(persisted.bytes !== null && persisted.bytes.byteLength === chunkSize);
  assert.equal(persisted.total, fullBytes.byteLength);
  assert.equal(persisted.etag, etag);

  // Attempt 2: resumes directly from byte 4096 with If-Range: <etag>
  const resumedRun = await executeChunkedRangeFetch({
    url: '/api/packs/lessons/lesson-pack-d1-immunity',
    headers: { Authorization: 'Bearer test-token' },
    chunkSizeBytes: chunkSize,
    initialBuffer: persisted.bytes,
    initialTotalBytes: persisted.total,
    initialExpectedSha256Hex: sha256,
    initialEtag: persisted.etag,
    maxChunkRetries: 0,
    fetchImpl: mockFetch,
  });

  assert.equal(resumedRun.ok, true);
  if (resumedRun.ok) {
    assert.equal(resumedRun.resumedFromBytes, chunkSize);
    assert.equal(resumedRun.bytes.byteLength, fullBytes.byteLength);
    const actualSha = await computeSha256Hex(resumedRun.bytes);
    assert.equal(actualSha, sha256);
    const decoded = JSON.parse(new TextDecoder().decode(resumedRun.bytes));
    assert.equal(decoded.packId, 'lesson-pack-d1-immunity');
  }

  // Verify chunk 1 was bytes=0-4095 and resumed chunk began at bytes=4096-... with If-Range set
  assert.equal(seenRangeHeaders[0], 'bytes=0-4095');
  assert.ok(seenRangeHeaders[2]?.startsWith('bytes=4096-'));
  assert.equal(seenIfRangeHeaders[2], etag);
});

test('Android Keystore AES-256-GCM encryption binds lesson files to the licensed device and blocks foreign-device decryption', async () => {
  const keystoreMasterHex =
    '8f2c1b4e90a1d3f56789abcdef0123456789abcdef0123456789abcdef012345';
  let observedAlias = '';

  const mockKeystorePlugin: CapacitorKunzKeystorePlugin = {
    async retrieveActivationKey(opts) {
      observedAlias = opts.keystoreAlias ?? '';
      return {
        keyHex: keystoreMasterHex,
        keyId: `ks-hw-${opts.deviceId}`,
        hardwareBacked: true,
        storageBackend: 'android_keystore_strongbox',
      };
    },
  };

  // Licensed student phone A
  const licensedKeyHandle = await acquireLessonEncryptionKey({
    entitlementId: 'ent-bac-2027-001',
    validationSeal: 'seal-verified',
    deviceId: 'android-licensed-phone-A',
    isSubscriptionActive: true,
    keystorePluginOverride: mockKeystorePlugin,
  });

  assert.equal(observedAlias, ANDROID_KEYSTORE_LESSON_ALIAS);
  assert.equal(licensedKeyHandle.state.source, 'android_keystore_capacitor');
  assert.equal(licensedKeyHandle.state.hardwareBacked, true);
  assert.equal(licensedKeyHandle.cryptoKey.extractable, false);
  assert.ok(licensedKeyHandle.state.deviceFingerprint);

  const plaintext = serializePremiumLessonPackPayload('lesson-pack-d1-nervous');
  const envelope = await encryptLessonPayloadWithSubtle({
    resourceId: 'lesson-pack-d1-nervous',
    plaintextJson: plaintext,
    keyHandle: licensedKeyHandle,
  });

  assert.equal(envelope.version, 2);
  assert.equal(envelope.alg, 'AES-256-GCM');
  assert.equal(envelope.deviceFingerprint, licensedKeyHandle.state.deviceFingerprint);

  // Decrypting on licensed phone A succeeds
  const okResult = await decryptLessonPayloadWithSubtle({
    envelope,
    keyHandle: licensedKeyHandle,
    expectedResourceId: 'lesson-pack-d1-nervous',
  });
  assert.equal(okResult.ok, true);
  if (okResult.ok) {
    assert.equal(okResult.plaintextJson, plaintext);
  }

  // Copying the encrypted file to an unauthorized phone B (even with the same master hex!) fails!
  const foreignPhoneKeyHandle = await acquireLessonEncryptionKey({
    entitlementId: 'ent-bac-2027-001',
    validationSeal: 'seal-verified',
    deviceId: 'android-telegram-pirate-phone-B',
    isSubscriptionActive: true,
    keystorePluginOverride: mockKeystorePlugin,
  });

  const deniedDirect = await decryptLessonPayloadWithSubtle({
    envelope,
    keyHandle: foreignPhoneKeyHandle,
    expectedResourceId: 'lesson-pack-d1-nervous',
  });
  assert.equal(deniedDirect.ok, false);
  if (!deniedDirect.ok) {
    assert.equal(deniedDirect.reason, 'device_mismatch');
  }

  // Even if the attacker spoofs `deviceFingerprint` inside the JSON envelope, AES-GCM AAD & HKDF subkey reject it!
  const spoofedEnvelope = {
    ...envelope,
    deviceFingerprint: foreignPhoneKeyHandle.state.deviceFingerprint ?? undefined,
  };
  const deniedSpoofed = await decryptLessonPayloadWithSubtle({
    envelope: spoofedEnvelope,
    keyHandle: foreignPhoneKeyHandle,
    expectedResourceId: 'lesson-pack-d1-nervous',
  });
  assert.equal(deniedSpoofed.ok, false);
  if (!deniedSpoofed.ok) {
    assert.equal(deniedSpoofed.reason, 'auth_failed');
  }
});
