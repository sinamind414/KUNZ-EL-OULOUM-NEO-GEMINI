// src/lib/webCryptoVault.ts
// Web Crypto API AES-256-GCM encryption layer for securing sensitive localStorage payloads
// with non-extractable in-memory CryptoKey management, PBKDF2-SHA256 derivation,
// ephemeral session-scoped keys, AAD key-binding, and complete key erasure on logout.

import { purgeUnsafePaymentDataFromStorage } from './sensitivePaymentMasker.ts';

export const AES_GCM_ENVELOPE_PREFIX = 'kunz_gcm_v2:';
export const SESSION_VAULT_KEY_PREFIX = 'kunz_gcm_session_';

const ENVELOPE_VERSION = 2;
const MODE_DEVICE_PBKDF2 = 1;
const MODE_EPHEMERAL_SESSION = 2;
const SALT_BYTES = 16;
const IV_BYTES = 12;
const GCM_TAG_BITS = 128;
const PBKDF2_ITERATIONS = 100_000;
const MAX_CACHED_KEYS = 24;
const MAX_ENVELOPE_BASE64_LEN = 2_500_000;

export type VaultKeyMode = 'device' | 'session';

export interface AesGcmOptions {
  mode?: VaultKeyMode;
  deviceFingerprint?: string;
  customSecret?: string | null;
  storage?: StorageLike | null;
  subtle?: SubtleCrypto | null;
}

export interface StorageLike {
  readonly length: number;
  key(index: number): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type AesGcmDecryptResult =
  | { ok: true; plaintext: string; mode: VaultKeyMode }
  | {
      ok: false;
      reason:
        | 'invalid_format'
        | 'crypto_unavailable'
        | 'key_wiped'
        | 'auth_failed';
    };

export type AesGcmReadResult<T> =
  | { ok: true; data: T; mode: VaultKeyMode }
  | {
      ok: false;
      reason:
        | 'missing'
        | 'tampered'
        | 'key_wiped'
        | 'crypto_unavailable'
        | 'storage_error';
    };

export interface EncryptionKeyStatus {
  webCryptoSupported: boolean;
  algorithm: 'AES-256-GCM';
  extractableKeys: false;
  cachedKeyCount: number;
  hasSessionKey: boolean;
  hasCustomSecret: boolean;
  keyEpoch: number;
  lastWipedAtIso: string | null;
}

export interface KeyWipeReport {
  wipedKeyCount: number;
  purgedStorageKeys: string[];
  keyEpoch: number;
  wipedAtIso: string;
}

/* --------------------------------------------------------------------------
 * Private Module-Scoped Key Vault (Strictly RAM-only — NEVER persisted)
 * ------------------------------------------------------------------------ */

const utf8Encoder = new TextEncoder();
const utf8Decoder = new TextDecoder();

// Non-extractable CryptoKey handles cached strictly in closure memory
const derivedCryptoKeyCache = new Map<string, CryptoKey>();
let ephemeralSessionKey: CryptoKey | null = null;
let sessionWriteSalt: Uint8Array | null = null;
let inMemoryVaultSecret: string | null = null;
let keyEpoch = 0;
let lastWipedAtIso: string | null = null;

// Optional wipe callbacks registered by sibling modules (e.g. legacy subkey zeroizer)
const keyWipeListeners = new Set<() => void>();

// Fingerprint provider injected by secureLocalStorage (avoids circular dependency)
let deviceFingerprintProvider: () => string = () => 'kunz-ssr-fingerprint-v1';

export function registerVaultFingerprintProvider(provider: () => string): void {
  deviceFingerprintProvider = provider;
}

export function registerKeyWipeListener(listener: () => void): () => void {
  keyWipeListeners.add(listener);
  return () => {
    keyWipeListeners.delete(listener);
  };
}

export function setVaultCustomSecret(secret: string): void {
  const trimmed = secret.trim();
  inMemoryVaultSecret = trimmed.length > 0 ? trimmed : null;
}

export function clearVaultCustomSecret(): void {
  inMemoryVaultSecret = null;
}

export function hasVaultCustomSecret(): boolean {
  return Boolean(inMemoryVaultSecret);
}

export function getCurrentKeyEpoch(): number {
  return keyEpoch;
}

function getSubtleCrypto(override?: SubtleCrypto | null): SubtleCrypto | null {
  if (override !== undefined) return override;
  const gCrypto = globalThis.crypto;
  if (gCrypto && gCrypto.subtle && typeof gCrypto.subtle.encrypt === 'function') {
    return gCrypto.subtle;
  }
  return null;
}

export function isWebCryptoAesGcmSupported(override?: SubtleCrypto | null): boolean {
  return getSubtleCrypto(override) !== null;
}

function getCryptoRandomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
    return bytes;
  }
  throw new Error('Cryptographically secure randomness (crypto.getRandomValues) is unavailable');
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(copy).set(bytes);
  return copy;
}

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array | null {
  try {
    if (typeof Buffer !== 'undefined') {
      const buf = Buffer.from(base64, 'base64');
      // Reject empty/corrupted base64 strings
      if (buf.length === 0 && base64.length > 0) return null;
      return new Uint8Array(buf);
    }
    const binary = atob(base64);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

function getOrCreateWriteSalt(): Uint8Array {
  if (!sessionWriteSalt) {
    sessionWriteSalt = getCryptoRandomBytes(SALT_BYTES);
  }
  return sessionWriteSalt;
}

function buildAadBytes(storageKey: string, modeByte: number): ArrayBuffer {
  return toArrayBuffer(
    utf8Encoder.encode(`kunz_gcm_v2|${storageKey}|mode:${modeByte}`),
  );
}

/* --------------------------------------------------------------------------
 * Secure Non-Extractable CryptoKey Derivation & Ephemeral Session Key Gen
 * ------------------------------------------------------------------------ */

async function getOrCreateEphemeralSessionKey(
  subtle: SubtleCrypto,
  expectedEpoch: number,
): Promise<CryptoKey | null> {
  if (keyEpoch !== expectedEpoch) return null;
  if (ephemeralSessionKey) return ephemeralSessionKey;

  const generated = await subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    false, // NON-EXTRACTABLE: raw key bytes can never be exported
    ['encrypt', 'decrypt'],
  );

  // If logout wiped keys while generateKey was in-flight, discard immediately
  if (keyEpoch !== expectedEpoch) return null;
  ephemeralSessionKey = generated;
  return generated;
}

async function deriveNonExtractableDeviceKey(
  subtle: SubtleCrypto,
  salt: Uint8Array,
  expectedEpoch: number,
  options?: AesGcmOptions,
): Promise<CryptoKey | null> {
  if (keyEpoch !== expectedEpoch) return null;

  const fingerprint = options?.deviceFingerprint ?? deviceFingerprintProvider();
  const customSecret =
    options?.customSecret !== undefined ? options.customSecret : inMemoryVaultSecret;
  const materialString = customSecret
    ? `kunz-aesgcm-v2|${fingerprint}|secret:${customSecret}`
    : `kunz-aesgcm-v2|${fingerprint}|device-only`;

  // Hash-like compact cache identifier without storing plaintext secret in Map key
  const saltHex = bytesToHex(salt);
  const cacheId = `${saltHex}|${fingerprint.length}|${customSecret ? `s:${customSecret.length}` : 'd'}`;

  // Only use in-memory cache when using default runtime secret (never cross-contaminate explicit test secrets)
  const useCache =
    options?.deviceFingerprint === undefined && options?.customSecret === undefined;
  if (useCache) {
    const cached = derivedCryptoKeyCache.get(cacheId);
    if (cached) return cached;
  }

  const rawMaterialBytes = utf8Encoder.encode(materialString);
  let baseKey: CryptoKey;
  try {
    baseKey = await subtle.importKey(
      'raw',
      toArrayBuffer(rawMaterialBytes),
      'PBKDF2',
      false, // NON-EXTRACTABLE
      ['deriveKey'],
    );
  } finally {
    // Immediately zeroize raw key material from JS memory
    rawMaterialBytes.fill(0);
  }

  if (keyEpoch !== expectedEpoch) return null;

  const aesKey = await subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: toArrayBuffer(salt),
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false, // NON-EXTRACTABLE: prevents crypto.subtle.exportKey()
    ['encrypt', 'decrypt'],
  );

  if (keyEpoch !== expectedEpoch) return null;

  if (useCache) {
    if (derivedCryptoKeyCache.size >= MAX_CACHED_KEYS) {
      const oldest = derivedCryptoKeyCache.keys().next().value;
      if (oldest) derivedCryptoKeyCache.delete(oldest);
    }
    derivedCryptoKeyCache.set(cacheId, aesKey);
  }

  return aesKey;
}

/* --------------------------------------------------------------------------
 * Public AES-256-GCM Encrypt / Decrypt Primitives
 * ------------------------------------------------------------------------ */

export function isAesGcmEnvelope(raw: string | null | undefined): boolean {
  return typeof raw === 'string' && raw.startsWith(AES_GCM_ENVELOPE_PREFIX);
}

/**
 * Encrypts a UTF-8 plaintext string using Web Crypto API AES-256-GCM with:
 * - Fresh 96-bit CSPRNG IV per call
 * - 128-bit GCM authentication tag
 * - Additional Authenticated Data (AAD) bound to storageKey + mode
 * - Non-extractable 256-bit CryptoKey (device PBKDF2-SHA256 or RAM-only session key)
 */
export async function encryptWithAesGcm(
  storageKey: string,
  plaintext: string,
  options?: AesGcmOptions,
): Promise<string> {
  const subtle = getSubtleCrypto(options?.subtle);
  if (!subtle) {
    throw new Error('Web Crypto API (SubtleCrypto) is not available in this runtime');
  }

  const mode: VaultKeyMode = options?.mode ?? 'device';
  const modeByte = mode === 'session' ? MODE_EPHEMERAL_SESSION : MODE_DEVICE_PBKDF2;
  const epochSnapshot = keyEpoch;

  const salt = mode === 'session' ? new Uint8Array(SALT_BYTES) : getOrCreateWriteSalt();
  const key =
    mode === 'session'
      ? await getOrCreateEphemeralSessionKey(subtle, epochSnapshot)
      : await deriveNonExtractableDeviceKey(subtle, salt, epochSnapshot, options);

  if (!key || keyEpoch !== epochSnapshot) {
    throw new Error('Encryption aborted because encryption keys were wiped during logout');
  }

  const iv = getCryptoRandomBytes(IV_BYTES);
  const plaintextBytes = utf8Encoder.encode(plaintext);

  let cipherBuffer: ArrayBuffer;
  try {
    cipherBuffer = await subtle.encrypt(
      {
        name: 'AES-GCM',
        iv: toArrayBuffer(iv),
        additionalData: buildAadBytes(storageKey, modeByte),
        tagLength: GCM_TAG_BITS,
      },
      key,
      toArrayBuffer(plaintextBytes),
    );
  } finally {
    plaintextBytes.fill(0);
  }

  if (keyEpoch !== epochSnapshot) {
    throw new Error('Encryption aborted because encryption keys were wiped during logout');
  }

  const cipherBytes = new Uint8Array(cipherBuffer);
  const packed = new Uint8Array(2 + SALT_BYTES + IV_BYTES + cipherBytes.length);
  packed[0] = ENVELOPE_VERSION;
  packed[1] = modeByte;
  packed.set(salt, 2);
  packed.set(iv, 2 + SALT_BYTES);
  packed.set(cipherBytes, 2 + SALT_BYTES + IV_BYTES);

  return `${AES_GCM_ENVELOPE_PREFIX}${bytesToBase64(packed)}`;
}

/**
 * Decrypts and verifies a `kunz_gcm_v2:` Web Crypto AES-256-GCM envelope.
 * Rejects tampered ciphertext, modified IV/salt, wrong AAD (cross-key swap),
 * wrong device/secret, or wiped session keys.
 */
export async function decryptWithAesGcm(
  storageKey: string,
  rawEnvelope: string,
  options?: AesGcmOptions,
): Promise<AesGcmDecryptResult> {
  if (!isAesGcmEnvelope(rawEnvelope)) {
    return { ok: false, reason: 'invalid_format' };
  }

  const subtle = getSubtleCrypto(options?.subtle);
  if (!subtle) {
    return { ok: false, reason: 'crypto_unavailable' };
  }

  const b64 = rawEnvelope.slice(AES_GCM_ENVELOPE_PREFIX.length);
  if (!b64 || b64.length > MAX_ENVELOPE_BASE64_LEN) {
    return { ok: false, reason: 'invalid_format' };
  }

  const packed = base64ToBytes(b64);
  const headerLen = 2 + SALT_BYTES + IV_BYTES;
  // Minimum valid AES-GCM payload includes at least the 16-byte authentication tag
  if (!packed || packed.length < headerLen + 16) {
    return { ok: false, reason: 'invalid_format' };
  }

  const version = packed[0];
  const modeByte = packed[1];
  if (
    version !== ENVELOPE_VERSION ||
    (modeByte !== MODE_DEVICE_PBKDF2 && modeByte !== MODE_EPHEMERAL_SESSION)
  ) {
    return { ok: false, reason: 'invalid_format' };
  }

  const mode: VaultKeyMode = modeByte === MODE_EPHEMERAL_SESSION ? 'session' : 'device';
  const salt = packed.subarray(2, 2 + SALT_BYTES);
  const iv = packed.subarray(2 + SALT_BYTES, headerLen);
  const ciphertext = packed.subarray(headerLen);
  const epochSnapshot = keyEpoch;

  let key: CryptoKey | null;
  if (mode === 'session') {
    // Ephemeral session data CANNOT be decrypted once the RAM key is wiped on logout
    if (!ephemeralSessionKey) {
      return { ok: false, reason: 'key_wiped' };
    }
    key = ephemeralSessionKey;
  } else {
    key = await deriveNonExtractableDeviceKey(subtle, salt, epochSnapshot, options);
  }

  if (!key || keyEpoch !== epochSnapshot) {
    return { ok: false, reason: 'key_wiped' };
  }

  try {
    const plainBuffer = await subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: toArrayBuffer(iv),
        additionalData: buildAadBytes(storageKey, modeByte),
        tagLength: GCM_TAG_BITS,
      },
      key,
      toArrayBuffer(ciphertext),
    );
    const plainBytes = new Uint8Array(plainBuffer);
    try {
      return { ok: true, plaintext: utf8Decoder.decode(plainBytes), mode };
    } finally {
      plainBytes.fill(0);
    }
  } catch {
    return { ok: false, reason: 'auth_failed' };
  }
}

/* --------------------------------------------------------------------------
 * High-Level Async localStorage Read / Write Helpers (AES-256-GCM)
 * ------------------------------------------------------------------------ */

function resolveStorage(override?: StorageLike | null): StorageLike | null {
  if (override !== undefined) return override;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export async function writeAesGcmStorage<T>(
  storageKey: string,
  value: T,
  options?: AesGcmOptions,
): Promise<boolean> {
  const storage = resolveStorage(options?.storage);
  if (!storage) return false;
  const epochSnapshot = keyEpoch;
  try {
    const serialized = JSON.stringify(value);
    const envelope = await encryptWithAesGcm(storageKey, serialized, options);
    // Guard against late write completing after a logout key-wipe
    if (keyEpoch !== epochSnapshot) return false;
    storage.setItem(storageKey, envelope);
    return true;
  } catch {
    return false;
  }
}

export async function readAesGcmStorage<T>(
  storageKey: string,
  options?: AesGcmOptions,
): Promise<AesGcmReadResult<T>> {
  const storage = resolveStorage(options?.storage);
  if (!storage) {
    return { ok: false, reason: 'missing' };
  }

  let raw: string | null = null;
  try {
    raw = storage.getItem(storageKey);
  } catch {
    return { ok: false, reason: 'storage_error' };
  }

  if (!raw) {
    return { ok: false, reason: 'missing' };
  }

  const decrypted = await decryptWithAesGcm(storageKey, raw, options);
  if (!decrypted.ok) {
    if (decrypted.reason === 'crypto_unavailable') {
      return { ok: false, reason: 'crypto_unavailable' };
    }
    if (decrypted.reason === 'key_wiped') {
      return { ok: false, reason: 'key_wiped' };
    }
    try {
      storage.removeItem(storageKey);
    } catch {
      // Ignore cleanup failure
    }
    return { ok: false, reason: 'tampered' };
  }

  try {
    const parsed = JSON.parse(decrypted.plaintext) as T;
    return { ok: true, data: parsed, mode: decrypted.mode };
  } catch {
    try {
      storage.removeItem(storageKey);
    } catch {
      // Ignore cleanup failure
    }
    return { ok: false, reason: 'tampered' };
  }
}

/* --------------------------------------------------------------------------
 * Key Status & Complete Logout Key Erasure
 * ------------------------------------------------------------------------ */

export function getActiveEncryptionKeyStatus(
  subtleOverride?: SubtleCrypto | null,
): EncryptionKeyStatus {
  return {
    webCryptoSupported: isWebCryptoAesGcmSupported(subtleOverride),
    algorithm: 'AES-256-GCM',
    extractableKeys: false,
    cachedKeyCount: derivedCryptoKeyCache.size + (ephemeralSessionKey ? 1 : 0),
    hasSessionKey: Boolean(ephemeralSessionKey),
    hasCustomSecret: Boolean(inMemoryVaultSecret),
    keyEpoch,
    lastWipedAtIso,
  };
}

/**
 * Securely wipes ALL in-memory Web Crypto API encryption keys, zeroizes cached salts
 * and sibling legacy key buffers, increments keyEpoch to abort any in-flight crypto
 * writes, and scrubs session-scoped encrypted vault entries & unsafe payment artifacts
 * from browser storage. Must be invoked on logout / session termination.
 */
export function wipeAllEncryptionKeys(options?: {
  purgeSessionVaultKeys?: boolean;
  storage?: StorageLike | null;
}): KeyWipeReport {
  const wipedKeyCount =
    derivedCryptoKeyCache.size + (ephemeralSessionKey ? 1 : 0);

  // 1. Advance epoch FIRST so in-flight async crypto promises immediately abort
  keyEpoch += 1;

  // 2. Release all non-extractable CryptoKey handles from RAM
  derivedCryptoKeyCache.clear();
  ephemeralSessionKey = null;

  // 3. Zeroize salt bytes and clear in-memory custom secret
  if (sessionWriteSalt) {
    sessionWriteSalt.fill(0);
    sessionWriteSalt = null;
  }
  inMemoryVaultSecret = null;

  // 4. Notify sibling modules (e.g. secureLocalStorage legacy subkey Uint8Arrays)
  for (const listener of keyWipeListeners) {
    try {
      listener();
    } catch {
      // Keep wiping even if one listener fails
    }
  }

  // 5. Purge session-bound encrypted localStorage entries and any unsafe payment entries
  const purgedStorageKeys: string[] = [];
  const shouldPurgeSession = options?.purgeSessionVaultKeys !== false;
  const storage = resolveStorage(options?.storage);

  if (shouldPurgeSession && storage) {
    try {
      const snapshot: string[] = [];
      for (let i = 0; i < storage.length; i += 1) {
        const k = storage.key(i);
        if (k) snapshot.push(k);
      }
      for (const key of snapshot) {
        const val = storage.getItem(key) ?? '';
        if (
          key.startsWith(SESSION_VAULT_KEY_PREFIX) ||
          (isAesGcmEnvelope(val) && isSessionModeEnvelope(val))
        ) {
          storage.removeItem(key);
          purgedStorageKeys.push(key);
        }
      }
    } catch {
      // Ignore storage access errors
    }
  }

  const paymentPurge = purgeUnsafePaymentDataFromStorage(
    options?.storage !== undefined ? [options.storage] : undefined,
  );
  for (const k of paymentPurge.removedKeys) {
    if (!purgedStorageKeys.includes(k)) purgedStorageKeys.push(k);
  }

  lastWipedAtIso = new Date().toISOString();

  return {
    wipedKeyCount,
    purgedStorageKeys,
    keyEpoch,
    wipedAtIso: lastWipedAtIso,
  };
}

function isSessionModeEnvelope(rawEnvelope: string): boolean {
  if (!isAesGcmEnvelope(rawEnvelope)) return false;
  const packed = base64ToBytes(rawEnvelope.slice(AES_GCM_ENVELOPE_PREFIX.length));
  return Boolean(
    packed && packed.length >= 2 && packed[0] === ENVELOPE_VERSION && packed[1] === MODE_EPHEMERAL_SESSION,
  );
}
