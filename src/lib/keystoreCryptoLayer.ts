// src/lib/keystoreCryptoLayer.ts
// Web Crypto (`crypto.subtle` AES-256-GCM) encryption layer bound to a key retrieved
// from Android Keystore via Capacitor bridge after activation (with non-extractable
// SubtleCrypto PBKDF2 fallback in Web/PWA preview), plus IndexedDB storage for
// encrypted offline lessons/methodology units and resumable HTTP Range partial buffers.

export const ANDROID_KEYSTORE_LESSON_ALIAS = 'kunz_svt_lesson_aes256_master';

export interface CapacitorKunzKeystorePlugin {
  /**
   * Retrieves the 256-bit lesson encryption key sealed inside Android Keystore (TEE / StrongBox)
   * bound to the licensed device after license activation completes.
   */
  retrieveActivationKey(options: {
    entitlementId: string;
    deviceId: string;
    keystoreAlias?: string;
  }): Promise<{
    keyHex?: string;
    keyBase64?: string;
    keyId: string;
    hardwareBacked: boolean;
    storageBackend?: 'android_keystore_tee' | 'android_keystore_strongbox';
    deviceAttestationHash?: string;
  }>;
  /** Optional native cleanup hook called on logout or entitlement revocation */
  clearSessionKey?: () => Promise<void>;
}

interface CapacitorGlobalLike {
  isNativePlatform?: () => boolean;
  Plugins?: {
    KunzKeystore?: CapacitorKunzKeystorePlugin;
  };
}

declare global {
  interface Window {
    Capacitor?: CapacitorGlobalLike;
    KunzKeystoreBridge?: CapacitorKunzKeystorePlugin;
  }
}

export type KeystoreKeySource =
  | 'android_keystore_capacitor'
  | 'web_subtle_pbkdf2'
  | 'locked';

export interface ActiveLessonCryptoKeyState {
  ready: boolean;
  source: KeystoreKeySource;
  keyId: string | null;
  keystoreAlias: string;
  deviceFingerprint: string | null;
  hardwareBacked: boolean;
  algorithm: 'AES-256-GCM';
  extractable: false;
  activatedAtIso: string | null;
}

export interface EncryptedLessonEnvelope {
  version: 1 | 2;
  alg: 'AES-256-GCM';
  resourceId: string;
  keyId: string;
  keySource: KeystoreKeySource;
  deviceFingerprint?: string;
  ivBase64: string;
  ciphertextBase64: string;
  sha256Hex: string;
  plainBytes: number;
  encryptedAtIso: string;
}

export interface StoredPartialRangeBuffer {
  resourceId: string;
  bytes: Uint8Array;
  totalBytes: number;
  expectedSha256Hex: string;
  etag: string | null;
  updatedAtIso: string;
}

const VAULT_DB_NAME = 'kunz_session_encrypted_lessons_v1';
const ENCRYPTED_STORE = 'encrypted_units';
const PARTIAL_STORE = 'partial_ranges';
const IV_LENGTH_BYTES = 12;
const GCM_TAG_BITS = 128;
const PBKDF2_ITERATIONS = 100_000;
const WEB_FALLBACK_SALT = 'kunz-svt-keystore-web-fallback-v1';

const utf8Encoder = new TextEncoder();
const utf8Decoder = new TextDecoder();

/* ============================================================================
 * BINARY ENCODING & SUBTLE CRYPTO HELPERS
 * ========================================================================== */

function toStrictArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buf = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buf).set(bytes);
  return buf;
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(b64, 'base64'));
  }
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim().replace(/^0x/i, '');
  if (clean.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(clean)) {
    throw new Error('Invalid hex key material from Keystore bridge');
  }
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function getSubtleCryptoOrThrow(override?: SubtleCrypto): SubtleCrypto {
  const subtle = override ?? globalThis.crypto?.subtle;
  if (!subtle || typeof subtle.encrypt !== 'function' || typeof subtle.decrypt !== 'function') {
    throw new Error('Web Crypto API (crypto.subtle) is unavailable in this environment');
  }
  return subtle;
}

export async function computeSha256Hex(
  bytes: Uint8Array,
  subtleOverride?: SubtleCrypto,
): Promise<string> {
  const subtle = getSubtleCryptoOrThrow(subtleOverride);
  const digest = await subtle.digest('SHA-256', toStrictArrayBuffer(bytes));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function computeDeviceFingerprint(
  deviceId: string,
  subtleOverride?: SubtleCrypto,
): Promise<string> {
  const fullHash = await computeSha256Hex(
    utf8Encoder.encode(`kunz-device-fp-v1::${deviceId || 'unknown-device'}`),
    subtleOverride,
  );
  return fullHash.slice(0, 24);
}

function buildLessonAadV1(resourceId: string): ArrayBuffer {
  return toStrictArrayBuffer(utf8Encoder.encode(`kunz-lesson-aesgcm-v1::${resourceId}`));
}

function buildLessonAadV2(resourceId: string, deviceFingerprint: string): ArrayBuffer {
  return toStrictArrayBuffer(
    utf8Encoder.encode(`kunz-lesson-aesgcm-v2::${resourceId}::${deviceFingerprint}`),
  );
}

/* ============================================================================
 * CAPACITOR ANDROID KEYSTORE BRIDGE RESOLUTION & KEY IMPORT
 * ========================================================================== */

export function resolveCapacitorKeystorePlugin(
  override?: CapacitorKunzKeystorePlugin | null,
): CapacitorKunzKeystorePlugin | null {
  if (override !== undefined) return override;
  if (typeof window === 'undefined') return null;
  return window.Capacitor?.Plugins?.KunzKeystore ?? window.KunzKeystoreBridge ?? null;
}

export interface ImportedLessonKeyHandle {
  cryptoKey: CryptoKey;
  state: ActiveLessonCryptoKeyState;
}

/**
 * Retrieves the active 256-bit lesson encryption key from Android Keystore via Capacitor
 * (when running inside the Android APK after activation) and imports it as a non-extractable
 * `CryptoKey` in `crypto.subtle`, immediately zeroizing raw key bytes from JS RAM.
 * Falls back cleanly to a non-extractable `crypto.subtle` PBKDF2-SHA256 derived key on Web/PWA.
 */
export async function acquireLessonEncryptionKey(params: {
  entitlementId: string | null;
  validationSeal: string | null;
  deviceId: string;
  isSubscriptionActive: boolean;
  keystorePluginOverride?: CapacitorKunzKeystorePlugin | null;
  subtleOverride?: SubtleCrypto;
}): Promise<ImportedLessonKeyHandle> {
  const subtle = getSubtleCryptoOrThrow(params.subtleOverride);
  const plugin = resolveCapacitorKeystorePlugin(params.keystorePluginOverride);
  const nowIso = new Date().toISOString();
  const deviceFingerprint = await computeDeviceFingerprint(params.deviceId, subtle);

  // 1. Native Android APK path: pull hardware-backed activation key from Android Keystore via Capacitor
  //    and derive a device-bound non-extractable AES-256-GCM key via HKDF-SHA256 in crypto.subtle.
  if (plugin && params.isSubscriptionActive && params.entitlementId) {
    const response = await plugin.retrieveActivationKey({
      entitlementId: params.entitlementId,
      deviceId: params.deviceId,
      keystoreAlias: ANDROID_KEYSTORE_LESSON_ALIAS,
    });

    let rawKeyBytes: Uint8Array;
    if (response.keyHex) {
      rawKeyBytes = hexToBytes(response.keyHex);
    } else if (response.keyBase64) {
      rawKeyBytes = base64ToBytes(response.keyBase64);
    } else {
      throw new Error('Android Keystore bridge returned an empty activation key');
    }

    if (rawKeyBytes.byteLength !== 32) {
      rawKeyBytes.fill(0);
      throw new Error(
        `Expected 256-bit (32-byte) Keystore key, received ${rawKeyBytes.byteLength} bytes`,
      );
    }

    try {
      // HKDF-SHA256 binds the Android Keystore hardware secret to the licensed deviceId & entitlementId
      const hkdfBaseKey = await subtle.importKey(
        'raw',
        toStrictArrayBuffer(rawKeyBytes),
        'HKDF',
        false,
        ['deriveKey'],
      );
      const cryptoKey = await subtle.deriveKey(
        {
          name: 'HKDF',
          hash: 'SHA-256',
          salt: toStrictArrayBuffer(
            utf8Encoder.encode(`kunz-android-keystore-salt::${deviceFingerprint}`),
          ),
          info: toStrictArrayBuffer(
            utf8Encoder.encode(
              `kunz-device-bound-lesson-aes256::${params.entitlementId}::${params.deviceId}`,
            ),
          ),
        },
        hkdfBaseKey,
        { name: 'AES-GCM', length: 256 },
        false, // Strictly non-extractable in Web Crypto
        ['encrypt', 'decrypt'],
      );
      return {
        cryptoKey,
        state: {
          ready: true,
          source: 'android_keystore_capacitor',
          keyId: response.keyId || `keystore-${params.entitlementId.slice(0, 8)}`,
          keystoreAlias: ANDROID_KEYSTORE_LESSON_ALIAS,
          deviceFingerprint,
          hardwareBacked: Boolean(response.hardwareBacked),
          algorithm: 'AES-256-GCM',
          extractable: false,
          activatedAtIso: nowIso,
        },
      };
    } finally {
      // Zeroize raw key material immediately after SubtleCrypto derivation
      rawKeyBytes.fill(0);
    }
  }

  // 2. Web / PWA fallback path: derive a device-bound non-extractable 256-bit AES-GCM CryptoKey via PBKDF2-SHA256
  const seedMaterial = [
    params.deviceId || 'kunz-web-device',
    deviceFingerprint,
    params.isSubscriptionActive ? params.entitlementId ?? 'active' : 'free-tier-core',
    params.isSubscriptionActive ? params.validationSeal ?? 'verified' : 'local-free',
  ].join('::');

  const seedBytes = utf8Encoder.encode(seedMaterial);
  try {
    const baseKey = await subtle.importKey(
      'raw',
      toStrictArrayBuffer(seedBytes),
      'PBKDF2',
      false,
      ['deriveKey'],
    );
    const cryptoKey = await subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: toStrictArrayBuffer(
          utf8Encoder.encode(`${WEB_FALLBACK_SALT}::${deviceFingerprint}`),
        ),
        iterations: PBKDF2_ITERATIONS,
        hash: 'SHA-256',
      },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false, // Strictly non-extractable
      ['encrypt', 'decrypt'],
    );

    const keyId = params.isSubscriptionActive
      ? `web-subtle-${(params.entitlementId ?? 'pro').slice(0, 8)}`
      : 'web-subtle-free-core';

    return {
      cryptoKey,
      state: {
        ready: true,
        source: 'web_subtle_pbkdf2',
        keyId,
        keystoreAlias: ANDROID_KEYSTORE_LESSON_ALIAS,
        deviceFingerprint,
        hardwareBacked: false,
        algorithm: 'AES-256-GCM',
        extractable: false,
        activatedAtIso: nowIso,
      },
    };
  } finally {
    seedBytes.fill(0);
  }
}

/* ============================================================================
 * AES-256-GCM ENCRYPT / DECRYPT VIA `crypto.subtle`
 * ========================================================================== */

export async function encryptLessonPayloadWithSubtle(params: {
  resourceId: string;
  plaintextJson: string;
  keyHandle: ImportedLessonKeyHandle;
  sha256Hex?: string;
  subtleOverride?: SubtleCrypto;
}): Promise<EncryptedLessonEnvelope> {
  const subtle = getSubtleCryptoOrThrow(params.subtleOverride);
  const iv = new Uint8Array(IV_LENGTH_BYTES);
  globalThis.crypto.getRandomValues(iv);

  const plainBytes = utf8Encoder.encode(params.plaintextJson);
  const plainByteLength = plainBytes.byteLength;
  const sha256Hex =
    params.sha256Hex ?? (await computeSha256Hex(plainBytes, subtle));
  const deviceFingerprint = params.keyHandle.state.deviceFingerprint ?? 'unbound';

  let cipherBuffer: ArrayBuffer;
  try {
    cipherBuffer = await subtle.encrypt(
      {
        name: 'AES-GCM',
        iv: toStrictArrayBuffer(iv),
        additionalData: buildLessonAadV2(params.resourceId, deviceFingerprint),
        tagLength: GCM_TAG_BITS,
      },
      params.keyHandle.cryptoKey,
      toStrictArrayBuffer(plainBytes),
    );
  } finally {
    plainBytes.fill(0);
  }

  const cipherView = new Uint8Array(cipherBuffer);
  let ivBase64: string;
  let ciphertextBase64: string;
  try {
    ivBase64 = bytesToBase64(iv);
    ciphertextBase64 = bytesToBase64(cipherView);
  } finally {
    iv.fill(0);
    cipherView.fill(0);
  }

  return {
    version: 2,
    alg: 'AES-256-GCM',
    resourceId: params.resourceId,
    keyId: params.keyHandle.state.keyId ?? 'unknown',
    keySource: params.keyHandle.state.source,
    deviceFingerprint,
    ivBase64,
    ciphertextBase64,
    sha256Hex,
    plainBytes: plainByteLength,
    encryptedAtIso: new Date().toISOString(),
  };
}

export async function decryptLessonPayloadWithSubtle(params: {
  envelope: EncryptedLessonEnvelope;
  keyHandle: ImportedLessonKeyHandle;
  expectedResourceId?: string;
  subtleOverride?: SubtleCrypto;
}): Promise<
  | { ok: true; plaintextJson: string }
  | {
      ok: false;
      reason:
        | 'resource_mismatch'
        | 'device_mismatch'
        | 'auth_failed'
        | 'invalid_envelope';
    }
> {
  const { envelope, keyHandle, expectedResourceId } = params;
  if (
    !envelope ||
    (envelope.version !== 1 && envelope.version !== 2) ||
    envelope.alg !== 'AES-256-GCM' ||
    !envelope.ivBase64 ||
    !envelope.ciphertextBase64
  ) {
    return { ok: false, reason: 'invalid_envelope' };
  }

  const aadResourceId = expectedResourceId ?? envelope.resourceId;
  if (expectedResourceId && expectedResourceId !== envelope.resourceId) {
    return { ok: false, reason: 'resource_mismatch' };
  }

  const activeDeviceFp = keyHandle.state.deviceFingerprint ?? 'unbound';
  if (
    envelope.version === 2 &&
    envelope.deviceFingerprint &&
    envelope.deviceFingerprint !== activeDeviceFp
  ) {
    return { ok: false, reason: 'device_mismatch' };
  }

  const subtle = getSubtleCryptoOrThrow(params.subtleOverride);
  let iv: Uint8Array | null = null;
  let cipherBytes: Uint8Array | null = null;
  let plainView: Uint8Array | null = null;
  try {
    iv = base64ToBytes(envelope.ivBase64);
    cipherBytes = base64ToBytes(envelope.ciphertextBase64);
    const additionalData =
      envelope.version === 2
        ? buildLessonAadV2(aadResourceId, activeDeviceFp)
        : buildLessonAadV1(aadResourceId);
    const plainBuffer = await subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: toStrictArrayBuffer(iv),
        additionalData,
        tagLength: GCM_TAG_BITS,
      },
      keyHandle.cryptoKey,
      toStrictArrayBuffer(cipherBytes),
    );
    plainView = new Uint8Array(plainBuffer);
    const plaintextJson = utf8Decoder.decode(plainView);
    return { ok: true, plaintextJson };
  } catch {
    return { ok: false, reason: 'auth_failed' };
  } finally {
    iv?.fill(0);
    cipherBytes?.fill(0);
    plainView?.fill(0);
  }
}

/* ============================================================================
 * INDEXEDDB PERSISTENCE FOR ENCRYPTED UNITS & PARTIAL RANGE BUFFERS
 * ========================================================================== */

let sessionVaultDbPromise: Promise<IDBDatabase | null> | null = null;

function openSessionVaultDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  if (sessionVaultDbPromise) return sessionVaultDbPromise;

  sessionVaultDbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = window.indexedDB.open(VAULT_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(ENCRYPTED_STORE)) {
          db.createObjectStore(ENCRYPTED_STORE, { keyPath: 'resourceId' });
        }
        if (!db.objectStoreNames.contains(PARTIAL_STORE)) {
          db.createObjectStore(PARTIAL_STORE, { keyPath: 'resourceId' });
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => {
          try {
            db.close();
          } catch {
            // Ignore
          }
          sessionVaultDbPromise = null;
        };
        resolve(db);
      };
      req.onerror = () => {
        sessionVaultDbPromise = null;
        resolve(null);
      };
      req.onblocked = () => {
        sessionVaultDbPromise = null;
        resolve(null);
      };
    } catch {
      sessionVaultDbPromise = null;
      resolve(null);
    }
  });

  return sessionVaultDbPromise;
}

export async function saveEncryptedLessonEnvelope(
  envelope: EncryptedLessonEnvelope,
): Promise<void> {
  const db = await openSessionVaultDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(ENCRYPTED_STORE, 'readwrite');
      tx.objectStore(ENCRYPTED_STORE).put(envelope);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function readEncryptedLessonEnvelope(
  resourceId: string,
): Promise<EncryptedLessonEnvelope | null> {
  const db = await openSessionVaultDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(ENCRYPTED_STORE, 'readonly');
      const req = tx.objectStore(ENCRYPTED_STORE).get(resourceId);
      req.onsuccess = () =>
        resolve((req.result as EncryptedLessonEnvelope | undefined) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function listEncryptedLessonEnvelopes(): Promise<
  EncryptedLessonEnvelope[]
> {
  const db = await openSessionVaultDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(ENCRYPTED_STORE, 'readonly');
      const req = tx.objectStore(ENCRYPTED_STORE).getAll();
      req.onsuccess = () =>
        resolve((req.result as EncryptedLessonEnvelope[] | undefined) ?? []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function deleteEncryptedLessonEnvelope(
  resourceId: string,
): Promise<void> {
  const db = await openSessionVaultDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(ENCRYPTED_STORE, 'readwrite');
      tx.objectStore(ENCRYPTED_STORE).delete(resourceId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function savePartialRangeBuffer(
  record: StoredPartialRangeBuffer,
): Promise<void> {
  const db = await openSessionVaultDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(PARTIAL_STORE, 'readwrite');
      tx.objectStore(PARTIAL_STORE).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function readPartialRangeBuffer(
  resourceId: string,
): Promise<StoredPartialRangeBuffer | null> {
  const db = await openSessionVaultDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(PARTIAL_STORE, 'readonly');
      const req = tx.objectStore(PARTIAL_STORE).get(resourceId);
      req.onsuccess = () =>
        resolve((req.result as StoredPartialRangeBuffer | undefined) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function listPartialRangeBuffers(): Promise<
  StoredPartialRangeBuffer[]
> {
  const db = await openSessionVaultDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(PARTIAL_STORE, 'readonly');
      const req = tx.objectStore(PARTIAL_STORE).getAll();
      req.onsuccess = () =>
        resolve((req.result as StoredPartialRangeBuffer[] | undefined) ?? []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function deletePartialRangeBuffer(resourceId: string): Promise<void> {
  const db = await openSessionVaultDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(PARTIAL_STORE, 'readwrite');
      tx.objectStore(PARTIAL_STORE).delete(resourceId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function clearAllEncryptedSessionVaultData(): Promise<void> {
  const db = await openSessionVaultDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction([ENCRYPTED_STORE, PARTIAL_STORE], 'readwrite');
      tx.objectStore(ENCRYPTED_STORE).clear();
      tx.objectStore(PARTIAL_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
