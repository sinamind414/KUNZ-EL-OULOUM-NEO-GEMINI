// src/lib/secureLocalStorage.ts
// Lightweight authenticated localStorage encryption layer (Encrypt-then-MAC:
// PBKDF2-HMAC-SHA256 key derivation + SHA-256-CTR stream cipher + HMAC-SHA256 integrity tag)
// bound to the user's device fingerprint and an optional in-memory custom user secret.
// Protects UserMethodoState and CurriculumProgress against local DevTools tampering.

import {
  clearVaultCustomSecret,
  getActiveEncryptionKeyStatus,
  getCurrentKeyEpoch,
  isAesGcmEnvelope,
  isWebCryptoAesGcmSupported,
  readAesGcmStorage,
  registerKeyWipeListener,
  registerVaultFingerprintProvider,
  setVaultCustomSecret,
  wipeAllEncryptionKeys,
  writeAesGcmStorage,
  type AesGcmOptions,
  type EncryptionKeyStatus,
  type KeyWipeReport,
} from './webCryptoVault.ts';

const ENVELOPE_PREFIX = 'kunz_enc_v1:';
const DEVICE_ANCHOR_KEY = 'kunz_device_anchor_v1';
const SALT_BYTES = 16;
const NONCE_BYTES = 12;
const TAG_BYTES = 32;
const KDF_ITERATIONS = 1000;

// Optional custom user secret kept strictly in module memory (never written to localStorage)
let inMemoryCustomSecret: string | null = null;
let tamperEventsDetected = 0;

export {
  getActiveEncryptionKeyStatus,
  isAesGcmEnvelope,
  isWebCryptoAesGcmSupported,
  readAesGcmStorage,
  wipeAllEncryptionKeys,
  writeAesGcmStorage,
  type AesGcmOptions,
  type EncryptionKeyStatus,
  type KeyWipeReport,
};

export interface EncryptionKeyOptions {
  deviceFingerprint?: string;
  customSecret?: string | null;
}

export type SecureReadResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      reason: 'missing' | 'tampered' | 'storage_error' | 'async_required';
    };

/* --------------------------------------------------------------------------
 * Pure-TS Cryptographic Primitives (FIPS 180-4 SHA-256, RFC 2104 HMAC-SHA256)
 * Works synchronously in both Browser and Node.js with zero dependencies.
 * ------------------------------------------------------------------------ */

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
  0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
  0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function rotr(x: number, n: number): number {
  return (x >>> n) | (x << (32 - n));
}

function sha256Bytes(message: Uint8Array): Uint8Array {
  const bitLen = message.length * 8;
  const paddedLen = Math.ceil((message.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(message);
  padded[message.length] = 0x80;

  const view = new DataView(padded.buffer);
  const hi = Math.floor(bitLen / 0x100000000);
  const lo = bitLen >>> 0;
  view.setUint32(paddedLen - 8, hi, false);
  view.setUint32(paddedLen - 4, lo, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, h0, false);
  outView.setUint32(4, h1, false);
  outView.setUint32(8, h2, false);
  outView.setUint32(12, h3, false);
  outView.setUint32(16, h4, false);
  outView.setUint32(20, h5, false);
  outView.setUint32(24, h6, false);
  outView.setUint32(28, h7, false);
  return out;
}

export function sha256Hex(input: string): string {
  const digest = sha256Bytes(utf8Encoder.encode(input));
  let hex = '';
  for (let i = 0; i < digest.length; i++) {
    hex += digest[i].toString(16).padStart(2, '0');
  }
  return hex;
}

function concatBytes(...chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((acc, c) => acc + c.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

function hmacSha256(key: Uint8Array, data: Uint8Array): Uint8Array {
  const blockSize = 64;
  const k = key.length > blockSize ? sha256Bytes(key) : key;
  const keyBlock = new Uint8Array(blockSize);
  keyBlock.set(k);

  const ipad = new Uint8Array(blockSize);
  const opad = new Uint8Array(blockSize);
  for (let i = 0; i < blockSize; i++) {
    ipad[i] = keyBlock[i] ^ 0x36;
    opad[i] = keyBlock[i] ^ 0x5c;
  }

  const inner = sha256Bytes(concatBytes(ipad, data));
  return sha256Bytes(concatBytes(opad, inner));
}

function pbkdf2Sha256(
  password: Uint8Array,
  salt: Uint8Array,
  iterations: number,
): Uint8Array {
  const block1Salt = new Uint8Array(salt.length + 4);
  block1Salt.set(salt);
  block1Salt[salt.length + 3] = 1;

  let u = hmacSha256(password, block1Salt);
  const result = new Uint8Array(u);
  for (let i = 1; i < iterations; i++) {
    u = hmacSha256(password, u);
    for (let j = 0; j < 32; j++) {
      result[j] ^= u[j];
    }
  }
  return result;
}

function timingSafeBytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

function getRandomBytes(length: number): Uint8Array {
  const buf = new Uint8Array(length);
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(buf);
    return buf;
  }
  for (let i = 0; i < length; i++) {
    buf[i] = Math.floor(Math.random() * 256);
  }
  return buf;
}

const utf8Encoder = new TextEncoder();
const utf8Decoder = new TextDecoder();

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
      return new Uint8Array(Buffer.from(base64, 'base64'));
    }
    const binary = atob(base64);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

/* --------------------------------------------------------------------------
 * Device Fingerprint & Custom User Secret Management
 * ------------------------------------------------------------------------ */

function getOrCreateDeviceAnchor(): string {
  if (typeof window === 'undefined') return 'node-runtime-anchor';
  try {
    const existing = window.localStorage.getItem(DEVICE_ANCHOR_KEY);
    if (existing && /^[a-zA-Z0-9_-]{16,64}$/.test(existing)) {
      return existing;
    }
    const rand = getRandomBytes(16);
    const created = Array.from(rand, (b) => b.toString(16).padStart(2, '0')).join('');
    window.localStorage.setItem(DEVICE_ANCHOR_KEY, created);
    return created;
  } catch {
    return 'ephemeral-device-anchor';
  }
}

/**
 * Collects a stable, deterministic device fingerprint from the per-browser
 * anchor and non-volatile runtime environment characteristics.
 */
export function collectDeviceFingerprint(): string {
  if (typeof window === 'undefined') {
    return 'kunz-ssr-fingerprint-v1';
  }
  const anchor = getOrCreateDeviceAnchor();
  const ua = (navigator.userAgent || '')
    .toLowerCase()
    .replace(/\d+(\.\d+)*/g, 'x')
    .slice(0, 80);
  const lang = (navigator.language || 'ar').toLowerCase();
  const tz = (() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    } catch {
      return 'UTC';
    }
  })();
  const depth = typeof screen !== 'undefined' ? String(screen.colorDepth || 24) : '24';
  const cores =
    typeof navigator.hardwareConcurrency === 'number'
      ? String(navigator.hardwareConcurrency)
      : '4';

  return `fp1|${anchor}|${ua}|${lang}|${tz}|${depth}|${cores}`;
}

export function setCustomStorageSecret(secret: string): void {
  const normalized = secret.trim();
  inMemoryCustomSecret = normalized.length > 0 ? normalized : null;
  setVaultCustomSecret(secret);
}

export function clearCustomStorageSecret(): void {
  inMemoryCustomSecret = null;
  clearVaultCustomSecret();
}

export function hasCustomStorageSecret(): boolean {
  return Boolean(inMemoryCustomSecret);
}

export function getStorageTamperEventsCount(): number {
  return tamperEventsDetected;
}

export function resetStorageTamperEventsCount(): void {
  tamperEventsDetected = 0;
}

const MAX_SUBKEY_CACHE_ENTRIES = 24;
const derivedSubkeyCache = new Map<string, { encKey: Uint8Array; macKey: Uint8Array }>();
let sessionWriteSalt: Uint8Array | null = null;
const pendingAesGcmQueues = new Map<string, Promise<void>>();

/**
 * Zeroizes every derived Uint8Array subkey and salt in JS memory and clears
 * any in-memory custom secret. Registered automatically with webCryptoVault's
 * wipeAllEncryptionKeys() so logout erases both Web Crypto handles and legacy buffers.
 */
export function wipeLegacySubkeyCache(): void {
  for (const pair of derivedSubkeyCache.values()) {
    pair.encKey.fill(0);
    pair.macKey.fill(0);
  }
  derivedSubkeyCache.clear();
  if (sessionWriteSalt) {
    sessionWriteSalt.fill(0);
    sessionWriteSalt = null;
  }
  inMemoryCustomSecret = null;
  pendingAesGcmQueues.clear();
}

registerVaultFingerprintProvider(collectDeviceFingerprint);
registerKeyWipeListener(wipeLegacySubkeyCache);

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function getSessionWriteSalt(): Uint8Array {
  if (!sessionWriteSalt) {
    sessionWriteSalt = getRandomBytes(SALT_BYTES);
  }
  return sessionWriteSalt;
}

function deriveSubkeys(
  salt: Uint8Array,
  options?: EncryptionKeyOptions,
): { encKey: Uint8Array; macKey: Uint8Array } {
  const fingerprint = options?.deviceFingerprint ?? collectDeviceFingerprint();
  const customSecret =
    options?.customSecret !== undefined ? options.customSecret : inMemoryCustomSecret;
  const secretMaterial = customSecret
    ? `kunz-vault-v1|${fingerprint}|secret:${customSecret}`
    : `kunz-vault-v1|${fingerprint}|device-only`;

  const cacheKey = `${secretMaterial}|${bytesToHex(salt)}`;
  const cached = derivedSubkeyCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const masterKey = pbkdf2Sha256(
    utf8Encoder.encode(secretMaterial),
    salt,
    KDF_ITERATIONS,
  );
  const encKey = hmacSha256(masterKey, utf8Encoder.encode('kunz-enc-key'));
  const macKey = hmacSha256(masterKey, utf8Encoder.encode('kunz-mac-key'));
  const pair = { encKey, macKey };

  if (derivedSubkeyCache.size >= MAX_SUBKEY_CACHE_ENTRIES) {
    const oldest = derivedSubkeyCache.keys().next().value;
    if (oldest) derivedSubkeyCache.delete(oldest);
  }
  derivedSubkeyCache.set(cacheKey, pair);
  return pair;
}

function xorCtrKeystream(
  encKey: Uint8Array,
  nonce: Uint8Array,
  input: Uint8Array,
): Uint8Array {
  const output = new Uint8Array(input.length);
  const counterBlock = new Uint8Array(nonce.length + 4);
  counterBlock.set(nonce);
  const counterView = new DataView(counterBlock.buffer);

  let offset = 0;
  let blockIndex = 0;
  while (offset < input.length) {
    counterView.setUint32(nonce.length, blockIndex, false);
    const keystream = hmacSha256(encKey, counterBlock);
    const take = Math.min(32, input.length - offset);
    for (let i = 0; i < take; i++) {
      output[offset + i] = input[offset + i] ^ keystream[i];
    }
    offset += take;
    blockIndex += 1;
  }
  return output;
}

function computeEnvelopeMac(
  macKey: Uint8Array,
  storageKey: string,
  salt: Uint8Array,
  nonce: Uint8Array,
  ciphertext: Uint8Array,
): Uint8Array {
  const aad = utf8Encoder.encode(`kunz_enc_v1|${storageKey}|`);
  return hmacSha256(macKey, concatBytes(aad, salt, nonce, ciphertext));
}

/* --------------------------------------------------------------------------
 * Public Encrypt / Decrypt & localStorage Helpers
 * ------------------------------------------------------------------------ */

export function encryptLocalPayload(
  storageKey: string,
  plaintextJson: string,
  options?: EncryptionKeyOptions,
): string {
  const salt = getSessionWriteSalt();
  const nonce = getRandomBytes(NONCE_BYTES);
  const { encKey, macKey } = deriveSubkeys(salt, options);
  const plaintextBytes = utf8Encoder.encode(plaintextJson);
  const ciphertext = xorCtrKeystream(encKey, nonce, plaintextBytes);
  const tag = computeEnvelopeMac(macKey, storageKey, salt, nonce, ciphertext);
  const packed = concatBytes(salt, nonce, tag, ciphertext);
  return `${ENVELOPE_PREFIX}${bytesToBase64(packed)}`;
}

export function decryptLocalPayload(
  storageKey: string,
  rawEnvelope: string,
  options?: EncryptionKeyOptions,
): { ok: true; plaintext: string } | { ok: false } {
  if (typeof rawEnvelope !== 'string' || !rawEnvelope.startsWith(ENVELOPE_PREFIX)) {
    return { ok: false };
  }
  const b64 = rawEnvelope.slice(ENVELOPE_PREFIX.length);
  if (!b64 || b64.length > 2_000_000) {
    return { ok: false };
  }

  const packed = base64ToBytes(b64);
  const minBytes = SALT_BYTES + NONCE_BYTES + TAG_BYTES;
  if (!packed || packed.length < minBytes) {
    return { ok: false };
  }

  const salt = packed.subarray(0, SALT_BYTES);
  const nonce = packed.subarray(SALT_BYTES, SALT_BYTES + NONCE_BYTES);
  const providedTag = packed.subarray(SALT_BYTES + NONCE_BYTES, minBytes);
  const ciphertext = packed.subarray(minBytes);

  const { encKey, macKey } = deriveSubkeys(salt, options);
  const expectedTag = computeEnvelopeMac(macKey, storageKey, salt, nonce, ciphertext);

  if (!timingSafeBytesEqual(providedTag, expectedTag)) {
    return { ok: false };
  }

  const plaintextBytes = xorCtrKeystream(encKey, nonce, ciphertext);
  try {
    return { ok: true, plaintext: utf8Decoder.decode(plaintextBytes) };
  } catch {
    return { ok: false };
  }
}

export function isEncryptedEnvelope(raw: string | null | undefined): boolean {
  return (
    isAesGcmEnvelope(raw) ||
    (typeof raw === 'string' && raw.startsWith(ENVELOPE_PREFIX))
  );
}

function hasBrowserWindowSubtleCrypto(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.crypto?.subtle?.encrypt === 'function' &&
    typeof window.crypto?.subtle?.decrypt === 'function'
  );
}

/**
 * Queues a serialized Web Crypto API AES-256-GCM upgrade write for a localStorage key.
 * Guarded by keyEpoch so if the user logs out and wipes encryption keys while a write
 * is in flight, the upgrade aborts cleanly without re-deriving keys or overwriting storage.
 */
function enqueueBrowserAesGcmUpgrade<T>(
  storageKey: string,
  value: T,
  options?: EncryptionKeyOptions,
): void {
  if (!hasBrowserWindowSubtleCrypto()) return;
  const epochAtSchedule = getCurrentKeyEpoch();
  const prev = pendingAesGcmQueues.get(storageKey) ?? Promise.resolve();
  const next = prev
    .catch(() => undefined)
    .then(async () => {
      if (getCurrentKeyEpoch() !== epochAtSchedule) return;
      await writeAesGcmStorage(storageKey, value, {
        mode: 'device',
        deviceFingerprint: options?.deviceFingerprint,
        customSecret: options?.customSecret,
      });
    })
    .catch(() => undefined);
  pendingAesGcmQueues.set(storageKey, next);
}

export function writeEncryptedStorage<T>(
  storageKey: string,
  value: T,
  options?: EncryptionKeyOptions,
): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const serialized = JSON.stringify(value);
    const envelope = encryptLocalPayload(storageKey, serialized, options);
    window.localStorage.setItem(storageKey, envelope);
    // In real browsers with Web Crypto API, transparently upgrade storage to AES-256-GCM
    enqueueBrowserAesGcmUpgrade(storageKey, value, options);
    return true;
  } catch {
    return false;
  }
}

export function readEncryptedStorage<T>(
  storageKey: string,
  options?: EncryptionKeyOptions,
): SecureReadResult<T> {
  if (typeof window === 'undefined') {
    return { ok: false, reason: 'missing' };
  }
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) {
      return { ok: false, reason: 'missing' };
    }

    // Valid Web Crypto AES-256-GCM envelope must be decrypted via readEncryptedStorageAsync
    // and must NEVER be treated as tampered or deleted by synchronous callers.
    if (isAesGcmEnvelope(raw)) {
      return { ok: false, reason: 'async_required' };
    }

    const decrypted = decryptLocalPayload(storageKey, raw, options);
    if (!decrypted.ok) {
      tamperEventsDetected += 1;
      try {
        window.localStorage.removeItem(storageKey);
      } catch {
        // Ignore cleanup failure
      }
      return { ok: false, reason: 'tampered' };
    }

    const parsed = JSON.parse(decrypted.plaintext) as T;
    return { ok: true, data: parsed };
  } catch {
    tamperEventsDetected += 1;
    try {
      window.localStorage.removeItem(storageKey);
    } catch {
      // Ignore cleanup failure
    }
    return { ok: false, reason: 'tampered' };
  }
}

/**
 * Primary async encrypted write using Web Crypto API AES-256-GCM (`kunz_gcm_v2:`).
 * Falls back to legacy authenticated envelope only if Web Crypto is unavailable.
 */
export async function writeEncryptedStorageAsync<T>(
  storageKey: string,
  value: T,
  options?: AesGcmOptions,
): Promise<boolean> {
  if (isWebCryptoAesGcmSupported(options?.subtle)) {
    return writeAesGcmStorage(storageKey, value, options);
  }
  return writeEncryptedStorage(storageKey, value, {
    deviceFingerprint: options?.deviceFingerprint,
    customSecret: options?.customSecret,
  });
}

/**
 * Primary async encrypted read supporting Web Crypto API AES-256-GCM (`kunz_gcm_v2:`)
 * with transparent migration of legacy `kunz_enc_v1:` entries to AES-256-GCM.
 */
export async function readEncryptedStorageAsync<T>(
  storageKey: string,
  options?: AesGcmOptions,
): Promise<SecureReadResult<T>> {
  const storage =
    options?.storage !== undefined
      ? options.storage
      : typeof window !== 'undefined'
        ? (() => {
            try {
              return window.localStorage;
            } catch {
              return null;
            }
          })()
        : null;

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

  if (isAesGcmEnvelope(raw)) {
    const res = await readAesGcmStorage<T>(storageKey, {
      ...options,
      storage,
    });
    if (res.ok) {
      return { ok: true, data: res.data };
    }
    if (res.reason === 'tampered') {
      tamperEventsDetected += 1;
      return { ok: false, reason: 'tampered' };
    }
    return { ok: false, reason: res.reason === 'missing' ? 'missing' : 'storage_error' };
  }

  // Legacy kunz_enc_v1 envelope -> decrypt and transparently upgrade to AES-256-GCM
  const legacyDecrypted = decryptLocalPayload(storageKey, raw, {
    deviceFingerprint: options?.deviceFingerprint,
    customSecret: options?.customSecret,
  });
  if (!legacyDecrypted.ok) {
    tamperEventsDetected += 1;
    try {
      storage.removeItem(storageKey);
    } catch {
      // Ignore
    }
    return { ok: false, reason: 'tampered' };
  }

  try {
    const parsed = JSON.parse(legacyDecrypted.plaintext) as T;
    if (isWebCryptoAesGcmSupported(options?.subtle)) {
      void writeAesGcmStorage(storageKey, parsed, { ...options, storage });
    }
    return { ok: true, data: parsed };
  } catch {
    tamperEventsDetected += 1;
    try {
      storage.removeItem(storageKey);
    } catch {
      // Ignore
    }
    return { ok: false, reason: 'tampered' };
  }
}
