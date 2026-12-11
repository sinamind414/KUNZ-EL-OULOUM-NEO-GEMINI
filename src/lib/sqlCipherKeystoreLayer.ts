// src/lib/sqlCipherKeystoreLayer.ts
// Asymmetric (RSA-OAEP-2048 / SHA-256) SQLCipher <-> Android Keystore binding layer
// and startup Device License Keystore verification.
//
// Security invariants:
//   1. Asymmetric wrapping keypair is strictly NON-EXPORTABLE (`extractable: false`)
//      inside Android Keystore (TEE / StrongBox) or Web Crypto IndexedDB handle.
//   2. Raw SQLCipher keys are NEVER written to `localStorage` or `sessionStorage`.
//   3. Transient plaintext key buffers are zeroized in-place immediately after wrapping
//      or unwrapping.

import {
  computeSha256Hex,
  getSubtleCryptoOrThrow,
} from './keystoreCryptoLayer.ts';
import { zeroizeSensitiveBytes } from './ephemeralKeyLifecycle.ts';

export const ANDROID_KEYSTORE_SQLCIPHER_RSA_ALIAS = 'kunz_svt_sqlcipher_rsa_oaep_v1';
export const SQLCIPHER_VAULT_DB_NAME = 'kunz_sqlcipher_keystore_vault_v1';
const KEYPAIR_STORE = 'asymmetric_keypairs';
const WRAPPED_KEY_STORE = 'wrapped_sqlcipher_keys';
const RECORD_ID = 'active_sqlcipher_binding';

const FORBIDDEN_LOCAL_STORAGE_KEY_PATTERNS = [
  /sqlcipher/i,
  /sqlite[_-]?key/i,
  /kunz[_-]?db[_-]?key/i,
  /private[_-]?rsa/i,
];

export interface NativeAndroidAsymmetricKeystorePlugin {
  /** Returns hardware-backed license & asymmetric keypair status from Android Keystore */
  inspectLicenseKeystoreStatus?: (options: {
    alias: string;
    deviceId: string;
  }) => Promise<{
    hasLicense: boolean;
    hasAsymmetricKeyPair: boolean;
    keyId?: string | null;
    expiresAtIso?: string | null;
    hardwareBacked?: boolean;
    deviceFingerprint?: string | null;
  }>;
  /** Asymmetrically wraps the 256-bit SQLCipher key using Android Keystore RSA-OAEP public key */
  wrapSqlCipherKeyAsymmetric?: (options: {
    alias: string;
    keyId: string;
    sqlCipherKeyHex: string;
    deviceId: string;
    expiresAtIso?: string | null;
  }) => Promise<{
    wrappedKeyBase64: string;
    publicKeyFingerprint: string;
    hardwareBacked: boolean;
  }>;
  /** Unwraps the SQLCipher key strictly inside Android Keystore RSA-OAEP private key */
  unwrapSqlCipherKeyAsymmetric?: (options: {
    alias: string;
    keyId: string;
    wrappedKeyBase64: string;
    deviceId: string;
  }) => Promise<{
    sqlCipherKeyHex: string;
    hardwareBacked: boolean;
  }>;
  /** Deletes the wrapped SQLCipher key binding from Android Keystore */
  clearSqlCipherKeyBinding?: (options: { alias: string }) => Promise<void>;
}

export type SqlCipherStorageBackend =
  | 'android_keystore_rsa_oaep_hardware'
  | 'web_subtle_rsa_oaep_indexeddb'
  | 'unbound';

export interface WrappedSqlCipherKeyRecord {
  id: string;
  version: 1;
  keyId: string;
  keystoreAlias: string;
  algorithm: 'RSA-OAEP-2048-SHA256';
  nonExportable: true;
  hardwareBacked: boolean;
  storageBackend: SqlCipherStorageBackend;
  wrappedKeyBase64: string;
  publicKeyFingerprint: string;
  deviceFingerprint: string;
  expiresAtIso: string | null;
  wrappedAtIso: string;
}

export interface SqlCipherKeystoreBindingStatus {
  bound: boolean;
  keyId: string | null;
  keystoreAlias: string;
  algorithm: 'RSA-OAEP-2048-SHA256';
  nonExportable: true;
  hardwareBacked: boolean;
  storedInLocalStorage: false;
  storageBackend: SqlCipherStorageBackend;
  publicKeyFingerprint: string | null;
  deviceFingerprint: string | null;
  expiresAtIso: string | null;
  wrappedAtIso: string | null;
}

export type KeystoreLicenseHealth =
  | 'checking'
  | 'valid'
  | 'missing'
  | 'expired'
  | 'tampered_or_unbound';

export interface StartupKeystoreLicenseCheckResult {
  status: KeystoreLicenseHealth;
  recoveryModeActive: boolean;
  reasonAr: string;
  keyId: string | null;
  expiresAtIso: string | null;
  hardwareBacked: boolean;
  storageBackend: SqlCipherStorageBackend;
  checkedAtIso: string;
}

export interface KeypairVaultPersistence {
  readKeyPair: (alias: string) => Promise<CryptoKeyPair | null>;
  saveKeyPair: (alias: string, keyPair: CryptoKeyPair) => Promise<void>;
  readWrappedRecord: () => Promise<WrappedSqlCipherKeyRecord | null>;
  saveWrappedRecord: (record: WrappedSqlCipherKeyRecord) => Promise<void>;
  clearAll: () => Promise<void>;
}

const utf8Encoder = new TextEncoder();

function toStrictArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buf = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buf).set(bytes);
  return buf;
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let bin = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function base64ToBytes(b64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(b64, 'base64'));
  }
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim().replace(/^0x/i, '');
  if (clean.length === 0 || clean.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(clean)) {
    throw new Error('Invalid SQLCipher hex key material');
  }
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function createInitialSqlCipherBindingStatus(): SqlCipherKeystoreBindingStatus {
  return {
    bound: false,
    keyId: null,
    keystoreAlias: ANDROID_KEYSTORE_SQLCIPHER_RSA_ALIAS,
    algorithm: 'RSA-OAEP-2048-SHA256',
    nonExportable: true,
    hardwareBacked: false,
    storedInLocalStorage: false,
    storageBackend: 'unbound',
    publicKeyFingerprint: null,
    deviceFingerprint: null,
    expiresAtIso: null,
    wrappedAtIso: null,
  };
}

export function resolveNativeAsymmetricKeystorePlugin(
  override?: NativeAndroidAsymmetricKeystorePlugin | null,
): NativeAndroidAsymmetricKeystorePlugin | null {
  if (override !== undefined) return override;
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    Capacitor?: { Plugins?: { KunzKeystore?: NativeAndroidAsymmetricKeystorePlugin } };
    KunzKeystoreBridge?: NativeAndroidAsymmetricKeystorePlugin;
    KunzAndroidSecurity?: NativeAndroidAsymmetricKeystorePlugin;
  };
  const candidate =
    win.Capacitor?.Plugins?.KunzKeystore ??
    win.KunzKeystoreBridge ??
    win.KunzAndroidSecurity ??
    null;
  if (
    candidate &&
    (typeof candidate.wrapSqlCipherKeyAsymmetric === 'function' ||
      typeof candidate.inspectLicenseKeystoreStatus === 'function')
  ) {
    return candidate;
  }
  return null;
}

/**
 * Security hygiene guard: verifies NO SQLCipher or RSA private key material
 * was ever persisted in `localStorage` or `sessionStorage`, and scrubs any forbidden entries.
 */
export function enforceZeroSqlCipherKeysInWebStorage(): {
  clean: boolean;
  scrubbedKeys: string[];
} {
  const scrubbedKeys: string[] = [];
  if (typeof window === 'undefined') {
    return { clean: true, scrubbedKeys };
  }
  const storages: Storage[] = [];
  try {
    if (window.localStorage) storages.push(window.localStorage);
  } catch {
    // Ignore storage access errors
  }
  try {
    if (window.sessionStorage) storages.push(window.sessionStorage);
  } catch {
    // Ignore storage access errors
  }

  for (const store of storages) {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < store.length; i += 1) {
        const k = store.key(i);
        if (!k) continue;
        if (FORBIDDEN_LOCAL_STORAGE_KEY_PATTERNS.some((re) => re.test(k))) {
          keysToRemove.push(k);
        }
      }
      for (const k of keysToRemove) {
        store.removeItem(k);
        scrubbedKeys.push(k);
      }
    } catch {
      // Ignore storage exceptions
    }
  }

  return {
    clean: scrubbedKeys.length === 0,
    scrubbedKeys,
  };
}

/* ============================================================================
 * INDEXEDDB PERSISTENCE FOR NON-EXPORTABLE CRYPTOKEYPAIR + WRAPPED CIPHERTEXT
 * (NEVER localStorage)
 * ========================================================================== */

let sqlCipherDbPromise: Promise<IDBDatabase | null> | null = null;

function openSqlCipherKeystoreDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  if (sqlCipherDbPromise) return sqlCipherDbPromise;

  sqlCipherDbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = window.indexedDB.open(SQLCIPHER_VAULT_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(KEYPAIR_STORE)) {
          db.createObjectStore(KEYPAIR_STORE, { keyPath: 'alias' });
        }
        if (!db.objectStoreNames.contains(WRAPPED_KEY_STORE)) {
          db.createObjectStore(WRAPPED_KEY_STORE, { keyPath: 'id' });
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
          sqlCipherDbPromise = null;
        };
        resolve(db);
      };
      req.onerror = () => {
        sqlCipherDbPromise = null;
        resolve(null);
      };
      req.onblocked = () => {
        sqlCipherDbPromise = null;
        resolve(null);
      };
    } catch {
      sqlCipherDbPromise = null;
      resolve(null);
    }
  });

  return sqlCipherDbPromise;
}

const defaultIndexedDbPersistence: KeypairVaultPersistence = {
  async readKeyPair(alias: string): Promise<CryptoKeyPair | null> {
    const db = await openSqlCipherKeystoreDb();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(KEYPAIR_STORE, 'readonly');
        const req = tx.objectStore(KEYPAIR_STORE).get(alias);
        req.onsuccess = () => {
          const rec = req.result as
            | { alias: string; publicKey: CryptoKey; privateKey: CryptoKey }
            | undefined;
          if (rec?.publicKey && rec?.privateKey) {
            resolve({ publicKey: rec.publicKey, privateKey: rec.privateKey });
          } else {
            resolve(null);
          }
        };
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  },
  async saveKeyPair(alias: string, keyPair: CryptoKeyPair): Promise<void> {
    const db = await openSqlCipherKeystoreDb();
    if (!db) return;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(KEYPAIR_STORE, 'readwrite');
        tx.objectStore(KEYPAIR_STORE).put({
          alias,
          publicKey: keyPair.publicKey,
          privateKey: keyPair.privateKey,
          createdAtIso: new Date().toISOString(),
        });
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  },
  async readWrappedRecord(): Promise<WrappedSqlCipherKeyRecord | null> {
    const db = await openSqlCipherKeystoreDb();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(WRAPPED_KEY_STORE, 'readonly');
        const req = tx.objectStore(WRAPPED_KEY_STORE).get(RECORD_ID);
        req.onsuccess = () =>
          resolve((req.result as WrappedSqlCipherKeyRecord | undefined) ?? null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  },
  async saveWrappedRecord(record: WrappedSqlCipherKeyRecord): Promise<void> {
    const db = await openSqlCipherKeystoreDb();
    if (!db) return;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(WRAPPED_KEY_STORE, 'readwrite');
        tx.objectStore(WRAPPED_KEY_STORE).put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  },
  async clearAll(): Promise<void> {
    const db = await openSqlCipherKeystoreDb();
    if (!db) return;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction([KEYPAIR_STORE, WRAPPED_KEY_STORE], 'readwrite');
        tx.objectStore(KEYPAIR_STORE).clear();
        tx.objectStore(WRAPPED_KEY_STORE).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  },
};

/* ============================================================================
 * ASYMMETRIC RSA-OAEP KEYPAIR GENERATION & SQLCIPHER KEY WRAPPING / UNWRAPPING
 * ========================================================================== */

async function computeSqlCipherDeviceFingerprint(
  deviceId: string,
  subtle: SubtleCrypto,
): Promise<string> {
  const hash = await computeSha256Hex(
    utf8Encoder.encode(`kunz-sqlcipher-device-v1::${deviceId || 'unknown'}`),
    subtle,
  );
  return hash.slice(0, 24);
}

/**
 * Generates or loads a strictly NON-EXPORTABLE (`extractable: false`) 2048-bit
 * RSA-OAEP (SHA-256) keypair bound to the local device IndexedDB key store.
 */
export async function getOrCreateNonExportableRsaKeyPair(params: {
  alias?: string;
  persistence?: KeypairVaultPersistence;
  subtleOverride?: SubtleCrypto;
}): Promise<{ keyPair: CryptoKeyPair; publicKeyFingerprint: string }> {
  const subtle = getSubtleCryptoOrThrow(params.subtleOverride);
  const alias = params.alias ?? ANDROID_KEYSTORE_SQLCIPHER_RSA_ALIAS;
  const persistence = params.persistence ?? defaultIndexedDbPersistence;

  let keyPair = await persistence.readKeyPair(alias);
  if (!keyPair || keyPair.privateKey.extractable !== false) {
    keyPair = await subtle.generateKey(
      {
        name: 'RSA-OAEP',
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: 'SHA-256',
      },
      false, // CRITICAL: Private key is STRICTLY non-exportable!
      ['encrypt', 'decrypt'],
    );
    await persistence.saveKeyPair(alias, keyPair);
  }

  let publicKeyFingerprint = `rsa-nonexp-${alias.slice(-10)}`;
  try {
    const spki = await subtle.exportKey('spki', keyPair.publicKey);
    const fpHash = await computeSha256Hex(new Uint8Array(spki), subtle);
    publicKeyFingerprint = fpHash.slice(0, 24);
  } catch {
    // Some strict environments mark both halves non-exportable; deterministic alias fallback
  }

  return { keyPair, publicKeyFingerprint };
}

/**
 * Binds a server-delivered 256-bit SQLCipher decryption key to Android Keystore
 * (via asymmetric RSA-OAEP-2048 hardware wrapping when native APK bridge is present,
 * or non-exportable Web Crypto RSA-OAEP stored in IndexedDB — NEVER localStorage).
 */
export async function bindSqlCipherKeyAsymmetrically(params: {
  keyId: string;
  sqlCipherKeyHex: string;
  deviceId: string;
  expiresAtIso?: string | null;
  nativePluginOverride?: NativeAndroidAsymmetricKeystorePlugin | null;
  persistence?: KeypairVaultPersistence;
  subtleOverride?: SubtleCrypto;
}): Promise<SqlCipherKeystoreBindingStatus> {
  enforceZeroSqlCipherKeysInWebStorage();

  const subtle = getSubtleCryptoOrThrow(params.subtleOverride);
  const persistence = params.persistence ?? defaultIndexedDbPersistence;
  const nativePlugin = resolveNativeAsymmetricKeystorePlugin(params.nativePluginOverride);
  const deviceFingerprint = await computeSqlCipherDeviceFingerprint(params.deviceId, subtle);
  const wrappedAtIso = new Date().toISOString();

  // Validate key hex shape (32 bytes = 256-bit SQLCipher key)
  const rawKeyBytes = hexToBytes(params.sqlCipherKeyHex);
  if (rawKeyBytes.byteLength !== 32) {
    zeroizeSensitiveBytes(rawKeyBytes);
    throw new Error(
      `Expected 256-bit (32-byte) SQLCipher key, received ${rawKeyBytes.byteLength} bytes`,
    );
  }

  try {
    // Path 1: Native Android Keystore TEE / StrongBox RSA-OAEP hardware wrapping
    if (nativePlugin?.wrapSqlCipherKeyAsymmetric) {
      const wrapped = await nativePlugin.wrapSqlCipherKeyAsymmetric({
        alias: ANDROID_KEYSTORE_SQLCIPHER_RSA_ALIAS,
        keyId: params.keyId,
        sqlCipherKeyHex: params.sqlCipherKeyHex,
        deviceId: params.deviceId,
        expiresAtIso: params.expiresAtIso ?? null,
      });

      const record: WrappedSqlCipherKeyRecord = {
        id: RECORD_ID,
        version: 1,
        keyId: params.keyId,
        keystoreAlias: ANDROID_KEYSTORE_SQLCIPHER_RSA_ALIAS,
        algorithm: 'RSA-OAEP-2048-SHA256',
        nonExportable: true,
        hardwareBacked: Boolean(wrapped.hardwareBacked),
        storageBackend: 'android_keystore_rsa_oaep_hardware',
        wrappedKeyBase64: wrapped.wrappedKeyBase64,
        publicKeyFingerprint: wrapped.publicKeyFingerprint,
        deviceFingerprint,
        expiresAtIso: params.expiresAtIso ?? null,
        wrappedAtIso,
      };
      await persistence.saveWrappedRecord(record);

      return {
        bound: true,
        keyId: record.keyId,
        keystoreAlias: record.keystoreAlias,
        algorithm: record.algorithm,
        nonExportable: true,
        hardwareBacked: record.hardwareBacked,
        storedInLocalStorage: false,
        storageBackend: record.storageBackend,
        publicKeyFingerprint: record.publicKeyFingerprint,
        deviceFingerprint: record.deviceFingerprint,
        expiresAtIso: record.expiresAtIso,
        wrappedAtIso: record.wrappedAtIso,
      };
    }

    // Path 2: Non-exportable Web Crypto RSA-OAEP-2048 keypair persisted strictly in IndexedDB
    const { keyPair, publicKeyFingerprint } = await getOrCreateNonExportableRsaKeyPair({
      alias: ANDROID_KEYSTORE_SQLCIPHER_RSA_ALIAS,
      persistence,
      subtleOverride: subtle,
    });

    const wrappedCipherBuffer = await subtle.encrypt(
      { name: 'RSA-OAEP' },
      keyPair.publicKey,
      toStrictArrayBuffer(rawKeyBytes),
    );
    const wrappedView = new Uint8Array(wrappedCipherBuffer);
    let wrappedKeyBase64 = '';
    try {
      wrappedKeyBase64 = bytesToBase64(wrappedView);
    } finally {
      zeroizeSensitiveBytes(wrappedView);
    }

    const record: WrappedSqlCipherKeyRecord = {
      id: RECORD_ID,
      version: 1,
      keyId: params.keyId,
      keystoreAlias: ANDROID_KEYSTORE_SQLCIPHER_RSA_ALIAS,
      algorithm: 'RSA-OAEP-2048-SHA256',
      nonExportable: true,
      hardwareBacked: false,
      storageBackend: 'web_subtle_rsa_oaep_indexeddb',
      wrappedKeyBase64,
      publicKeyFingerprint,
      deviceFingerprint,
      expiresAtIso: params.expiresAtIso ?? null,
      wrappedAtIso,
    };
    await persistence.saveWrappedRecord(record);

    return {
      bound: true,
      keyId: record.keyId,
      keystoreAlias: record.keystoreAlias,
      algorithm: record.algorithm,
      nonExportable: true,
      hardwareBacked: false,
      storedInLocalStorage: false,
      storageBackend: record.storageBackend,
      publicKeyFingerprint: record.publicKeyFingerprint,
      deviceFingerprint: record.deviceFingerprint,
      expiresAtIso: record.expiresAtIso,
      wrappedAtIso: record.wrappedAtIso,
    };
  } finally {
    // Always wipe plaintext SQLCipher bytes from JS RAM immediately
    zeroizeSensitiveBytes(rawKeyBytes);
  }
}

/**
 * Unwraps the SQLCipher key strictly inside device RAM using the non-exportable
 * RSA-OAEP private key (Android Keystore hardware or IndexedDB SubtleCrypto handle).
 * Returns an ephemeral `Uint8Array` + `zeroize()` helper.
 */
export async function unwrapSqlCipherKeyAsymmetrically(params: {
  deviceId: string;
  nowMs?: number;
  nativePluginOverride?: NativeAndroidAsymmetricKeystorePlugin | null;
  persistence?: KeypairVaultPersistence;
  subtleOverride?: SubtleCrypto;
}): Promise<
  | {
      ok: true;
      keyId: string;
      keyBytes: Uint8Array;
      hardwareBacked: boolean;
      storageBackend: SqlCipherStorageBackend;
      zeroize: () => void;
    }
  | {
      ok: false;
      reason: 'missing' | 'expired' | 'device_mismatch' | 'unwrap_failed';
      error: string;
    }
> {
  enforceZeroSqlCipherKeysInWebStorage();

  const subtle = getSubtleCryptoOrThrow(params.subtleOverride);
  const persistence = params.persistence ?? defaultIndexedDbPersistence;
  const nativePlugin = resolveNativeAsymmetricKeystorePlugin(params.nativePluginOverride);
  const record = await persistence.readWrappedRecord();

  if (!record || !record.wrappedKeyBase64) {
    return {
      ok: false,
      reason: 'missing',
      error: 'لا يوجد مفتاح SQLCipher مرتبط بـ Android Keystore على هذا الجهاز.',
    };
  }

  const nowMs = params.nowMs ?? Date.now();
  if (record.expiresAtIso) {
    const expMs = Date.parse(record.expiresAtIso);
    if (Number.isFinite(expMs) && nowMs > expMs) {
      return {
        ok: false,
        reason: 'expired',
        error: 'انتهت صلاحية رخصة هذا الجهاز — يرجى تفعيل رمز جديد أو الاستعادة.',
      };
    }
  }

  const expectedDeviceFp = await computeSqlCipherDeviceFingerprint(params.deviceId, subtle);
  if (record.deviceFingerprint !== expectedDeviceFp) {
    return {
      ok: false,
      reason: 'device_mismatch',
      error: 'مفتاح SQLCipher المغلّف مرتبط ببصمة جهاز آخر ولا يمكن فك تغليفه هنا.',
    };
  }

  if (
    record.storageBackend === 'android_keystore_rsa_oaep_hardware' &&
    nativePlugin?.unwrapSqlCipherKeyAsymmetric
  ) {
    try {
      const unwrapped = await nativePlugin.unwrapSqlCipherKeyAsymmetric({
        alias: record.keystoreAlias,
        keyId: record.keyId,
        wrappedKeyBase64: record.wrappedKeyBase64,
        deviceId: params.deviceId,
      });
      const keyBytes = hexToBytes(unwrapped.sqlCipherKeyHex);
      return {
        ok: true,
        keyId: record.keyId,
        keyBytes,
        hardwareBacked: Boolean(unwrapped.hardwareBacked),
        storageBackend: record.storageBackend,
        zeroize: () => zeroizeSensitiveBytes(keyBytes),
      };
    } catch {
      return {
        ok: false,
        reason: 'unwrap_failed',
        error: 'تعذّر فك تغليف مفتاح SQLCipher عبر Android Keystore.',
      };
    }
  }

  const keyPair = await persistence.readKeyPair(record.keystoreAlias);
  if (!keyPair || keyPair.privateKey.extractable !== false) {
    return {
      ok: false,
      reason: 'missing',
      error: 'المفتاح الخاص غير القابل للتصدير غير موجود على هذا الجهاز.',
    };
  }

  const wrappedBytes = base64ToBytes(record.wrappedKeyBase64);
  try {
    const plainBuffer = await subtle.decrypt(
      { name: 'RSA-OAEP' },
      keyPair.privateKey,
      toStrictArrayBuffer(wrappedBytes),
    );
    const keyBytes = new Uint8Array(plainBuffer);
    return {
      ok: true,
      keyId: record.keyId,
      keyBytes,
      hardwareBacked: false,
      storageBackend: record.storageBackend,
      zeroize: () => zeroizeSensitiveBytes(keyBytes),
    };
  } catch {
    return {
      ok: false,
      reason: 'unwrap_failed',
      error: 'فشل فك التغليف غير المتماثل (RSA-OAEP) لمفتاح قاعدة البيانات.',
    };
  } finally {
    zeroizeSensitiveBytes(wrappedBytes);
  }
}

export async function clearSqlCipherKeystoreVault(params?: {
  nativePluginOverride?: NativeAndroidAsymmetricKeystorePlugin | null;
  persistence?: KeypairVaultPersistence;
}): Promise<void> {
  enforceZeroSqlCipherKeysInWebStorage();
  const persistence = params?.persistence ?? defaultIndexedDbPersistence;
  const nativePlugin = resolveNativeAsymmetricKeystorePlugin(params?.nativePluginOverride);
  if (nativePlugin?.clearSqlCipherKeyBinding) {
    try {
      await nativePlugin.clearSqlCipherKeyBinding({
        alias: ANDROID_KEYSTORE_SQLCIPHER_RSA_ALIAS,
      });
    } catch {
      // Ignore native cleanup errors
    }
  }
  await persistence.clearAll();
}

/* ============================================================================
 * STARTUP ANDROID KEYSTORE LICENSE AUDIT (DRIVES DeviceLicenseManager)
 * ========================================================================== */

export async function inspectAndroidKeystoreLicenseOnStartup(params: {
  deviceId: string;
  isSubscriptionActive: boolean;
  subscriptionExpiresAtIso?: string | null;
  nowMs?: number;
  nativePluginOverride?: NativeAndroidAsymmetricKeystorePlugin | null;
  persistence?: KeypairVaultPersistence;
  subtleOverride?: SubtleCrypto;
}): Promise<{
  check: StartupKeystoreLicenseCheckResult;
  binding: SqlCipherKeystoreBindingStatus;
}> {
  enforceZeroSqlCipherKeysInWebStorage();

  const checkedAtIso = new Date().toISOString();
  const nowMs = params.nowMs ?? Date.now();
  const subtle = params.subtleOverride ?? globalThis.crypto?.subtle ?? null;
  if (!subtle) {
    if (params.isSubscriptionActive) {
      const expMs = params.subscriptionExpiresAtIso
        ? Date.parse(params.subscriptionExpiresAtIso)
        : NaN;
      const isExpired = Number.isFinite(expMs) && nowMs > expMs;
      return {
        check: {
          status: isExpired ? 'expired' : 'valid',
          recoveryModeActive: isExpired,
          reasonAr: isExpired
            ? 'انتهت صلاحية الاشتراك السنوي — فعّل وضع الاستعادة لتجديد أو نقل رخصتك.'
            : 'الجلسة مفعّلة وموثّقة في وضع المتصفح.',
          keyId: null,
          expiresAtIso: params.subscriptionExpiresAtIso ?? null,
          hardwareBacked: false,
          storageBackend: 'unbound',
          checkedAtIso,
        },
        binding: createInitialSqlCipherBindingStatus(),
      };
    }
    return {
      check: {
        status: 'missing',
        recoveryModeActive: true,
        reasonAr:
          'مخزن المفاتيح غير متاح في سياق المتصفح الحالي — يمكنك استخدام التطبيق أو التفعيل عبر HTTPS.',
        keyId: null,
        expiresAtIso: null,
        hardwareBacked: false,
        storageBackend: 'unbound',
        checkedAtIso,
      },
      binding: createInitialSqlCipherBindingStatus(),
    };
  }
  const persistence = params.persistence ?? defaultIndexedDbPersistence;
  const nativePlugin = resolveNativeAsymmetricKeystorePlugin(params.nativePluginOverride);
  const expectedDeviceFp = await computeSqlCipherDeviceFingerprint(params.deviceId, subtle);

  // 1. Query native Android Keystore first when running inside Android APK
  if (nativePlugin?.inspectLicenseKeystoreStatus) {
    try {
      const nativeStatus = await nativePlugin.inspectLicenseKeystoreStatus({
        alias: ANDROID_KEYSTORE_SQLCIPHER_RSA_ALIAS,
        deviceId: params.deviceId,
      });
      const wrappedRec = await persistence.readWrappedRecord();
      const effectiveExpiresAt =
        nativeStatus.expiresAtIso ??
        wrappedRec?.expiresAtIso ??
        params.subscriptionExpiresAtIso ??
        null;

      if (!nativeStatus.hasLicense || !nativeStatus.hasAsymmetricKeyPair) {
        return {
          check: {
            status: 'missing',
            recoveryModeActive: true,
            reasonAr:
              'لم يتم العثور على رخصة مفعّلة في Android Keystore على هذا الجهاز — وضع الاستعادة جاهز.',
            keyId: null,
            expiresAtIso: null,
            hardwareBacked: Boolean(nativeStatus.hardwareBacked),
            storageBackend: 'unbound',
            checkedAtIso,
          },
          binding: createInitialSqlCipherBindingStatus(),
        };
      }

      if (effectiveExpiresAt) {
        const expMs = Date.parse(effectiveExpiresAt);
        if (Number.isFinite(expMs) && nowMs > expMs) {
          return {
            check: {
              status: 'expired',
              recoveryModeActive: true,
              reasonAr:
                'انتهت صلاحية الرخصة المسجّلة في Android Keystore — أدخل رمز التفعيل أو استعد رخصتك.',
              keyId: nativeStatus.keyId ?? wrappedRec?.keyId ?? null,
              expiresAtIso: effectiveExpiresAt,
              hardwareBacked: Boolean(nativeStatus.hardwareBacked),
              storageBackend: 'android_keystore_rsa_oaep_hardware',
              checkedAtIso,
            },
            binding: {
              ...createInitialSqlCipherBindingStatus(),
              bound: false,
              keyId: nativeStatus.keyId ?? wrappedRec?.keyId ?? null,
              hardwareBacked: Boolean(nativeStatus.hardwareBacked),
              storageBackend: 'android_keystore_rsa_oaep_hardware',
              expiresAtIso: effectiveExpiresAt,
              deviceFingerprint: nativeStatus.deviceFingerprint ?? expectedDeviceFp,
            },
          };
        }
      }

      return {
        check: {
          status: 'valid',
          recoveryModeActive: false,
          reasonAr: 'رخصة الجهاز صالحة ومربوطة بـ Android Keystore (مفتاح غير قابل للتصدير).',
          keyId: nativeStatus.keyId ?? wrappedRec?.keyId ?? 'keystore-active',
          expiresAtIso: effectiveExpiresAt,
          hardwareBacked: Boolean(nativeStatus.hardwareBacked),
          storageBackend: 'android_keystore_rsa_oaep_hardware',
          checkedAtIso,
        },
        binding: {
          bound: true,
          keyId: nativeStatus.keyId ?? wrappedRec?.keyId ?? 'keystore-active',
          keystoreAlias: ANDROID_KEYSTORE_SQLCIPHER_RSA_ALIAS,
          algorithm: 'RSA-OAEP-2048-SHA256',
          nonExportable: true,
          hardwareBacked: Boolean(nativeStatus.hardwareBacked),
          storedInLocalStorage: false,
          storageBackend: 'android_keystore_rsa_oaep_hardware',
          publicKeyFingerprint: wrappedRec?.publicKeyFingerprint ?? null,
          deviceFingerprint: nativeStatus.deviceFingerprint ?? expectedDeviceFp,
          expiresAtIso: effectiveExpiresAt,
          wrappedAtIso: wrappedRec?.wrappedAtIso ?? checkedAtIso,
        },
      };
    } catch {
      // Fall through to IndexedDB non-exportable vault audit
    }
  }

  // 2. Inspect IndexedDB non-exportable RSA-OAEP SQLCipher key binding
  const wrappedRec = await persistence.readWrappedRecord();
  const keyPair = wrappedRec
    ? await persistence.readKeyPair(wrappedRec.keystoreAlias)
    : null;

  if (!wrappedRec || (!keyPair && wrappedRec.storageBackend === 'web_subtle_rsa_oaep_indexeddb')) {
    // If active server session exists without wrapped SQLCipher binding yet, or no license at all:
    if (params.isSubscriptionActive && params.subscriptionExpiresAtIso) {
      const expMs = Date.parse(params.subscriptionExpiresAtIso);
      if (Number.isFinite(expMs) && nowMs > expMs) {
        return {
          check: {
            status: 'expired',
            recoveryModeActive: true,
            reasonAr: 'انتهت صلاحية الاشتراك السنوي — فعّل وضع الاستعادة لتجديد أو نقل رخصتك.',
            keyId: null,
            expiresAtIso: params.subscriptionExpiresAtIso,
            hardwareBacked: false,
            storageBackend: 'unbound',
            checkedAtIso,
          },
          binding: createInitialSqlCipherBindingStatus(),
        };
      }
      return {
        check: {
          status: 'valid',
          recoveryModeActive: false,
          reasonAr: 'الجلسة مفعّلة وموثّقة عبر الخادم.',
          keyId: null,
          expiresAtIso: params.subscriptionExpiresAtIso,
          hardwareBacked: false,
          storageBackend: 'unbound',
          checkedAtIso,
        },
        binding: createInitialSqlCipherBindingStatus(),
      };
    }

    return {
      check: {
        status: 'missing',
        recoveryModeActive: true,
        reasonAr:
          'لا توجد رخصة مفعّلة في مخزن مفاتيح الجهاز — يمكنك إدخال رمز التفعيل أو استعادة رخصتك من جهاز قديم.',
        keyId: null,
        expiresAtIso: null,
        hardwareBacked: false,
        storageBackend: 'unbound',
        checkedAtIso,
      },
      binding: createInitialSqlCipherBindingStatus(),
    };
  }

  if (wrappedRec.deviceFingerprint !== expectedDeviceFp) {
    return {
      check: {
        status: 'tampered_or_unbound',
        recoveryModeActive: true,
        reasonAr:
          'بصمة الجهاز لا تطابق الرخصة المغلّفة محلياً — يرجى استعادة الرخصة من الخادم.',
        keyId: wrappedRec.keyId,
        expiresAtIso: wrappedRec.expiresAtIso,
        hardwareBacked: wrappedRec.hardwareBacked,
        storageBackend: wrappedRec.storageBackend,
        checkedAtIso,
      },
      binding: createInitialSqlCipherBindingStatus(),
    };
  }

  const effectiveExpires = wrappedRec.expiresAtIso ?? params.subscriptionExpiresAtIso ?? null;
  if (effectiveExpires) {
    const expMs = Date.parse(effectiveExpires);
    if (Number.isFinite(expMs) && nowMs > expMs) {
      return {
        check: {
          status: 'expired',
          recoveryModeActive: true,
          reasonAr:
            'انتهت صلاحية الرخصة المخزّنة في مخزن المفاتيح — يرجى تفعيل رمز جديد أو الاستعادة.',
          keyId: wrappedRec.keyId,
          expiresAtIso: effectiveExpires,
          hardwareBacked: wrappedRec.hardwareBacked,
          storageBackend: wrappedRec.storageBackend,
          checkedAtIso,
        },
        binding: {
          bound: false,
          keyId: wrappedRec.keyId,
          keystoreAlias: wrappedRec.keystoreAlias,
          algorithm: wrappedRec.algorithm,
          nonExportable: true,
          hardwareBacked: wrappedRec.hardwareBacked,
          storedInLocalStorage: false,
          storageBackend: wrappedRec.storageBackend,
          publicKeyFingerprint: wrappedRec.publicKeyFingerprint,
          deviceFingerprint: wrappedRec.deviceFingerprint,
          expiresAtIso: effectiveExpires,
          wrappedAtIso: wrappedRec.wrappedAtIso,
        },
      };
    }
  }

  return {
    check: {
      status: 'valid',
      recoveryModeActive: false,
      reasonAr: 'مفتاح SQLCipher مربوط بالتشفير غير المتماثل (RSA-OAEP) وغير قابل للتصدير.',
      keyId: wrappedRec.keyId,
      expiresAtIso: effectiveExpires,
      hardwareBacked: wrappedRec.hardwareBacked,
      storageBackend: wrappedRec.storageBackend,
      checkedAtIso,
    },
    binding: {
      bound: true,
      keyId: wrappedRec.keyId,
      keystoreAlias: wrappedRec.keystoreAlias,
      algorithm: wrappedRec.algorithm,
      nonExportable: true,
      hardwareBacked: wrappedRec.hardwareBacked,
      storedInLocalStorage: false,
      storageBackend: wrappedRec.storageBackend,
      publicKeyFingerprint: wrappedRec.publicKeyFingerprint,
      deviceFingerprint: wrappedRec.deviceFingerprint,
      expiresAtIso: effectiveExpires,
      wrappedAtIso: wrappedRec.wrappedAtIso,
    },
  };
}
