// src/lib/sqlCipherKeystoreLayer.test.ts
// Unit tests for:
//   1. Asymmetric RSA-OAEP-2048 SQLCipher key binding (non-exportable private key, zero localStorage)
//   2. Device fingerprint enforcement on asymmetric unwrap
//   3. Native Android Keystore hardware wrap/unwrap bridge path
//   4. Startup Keystore license verification (valid, missing, expired, tampered -> Recovery Mode)

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bindSqlCipherKeyAsymmetrically,
  clearSqlCipherKeystoreVault,
  getOrCreateNonExportableRsaKeyPair,
  inspectAndroidKeystoreLicenseOnStartup,
  unwrapSqlCipherKeyAsymmetrically,
  type KeypairVaultPersistence,
  type NativeAndroidAsymmetricKeystorePlugin,
  type WrappedSqlCipherKeyRecord,
} from './sqlCipherKeystoreLayer';

function createMemoryVaultPersistence(): KeypairVaultPersistence {
  const keyPairs = new Map<string, CryptoKeyPair>();
  let wrapped: WrappedSqlCipherKeyRecord | null = null;
  return {
    async readKeyPair(alias) {
      return keyPairs.get(alias) ?? null;
    },
    async saveKeyPair(alias, kp) {
      keyPairs.set(alias, kp);
    },
    async readWrappedRecord() {
      return wrapped;
    },
    async saveWrappedRecord(rec) {
      wrapped = rec;
    },
    async clearAll() {
      keyPairs.clear();
      wrapped = null;
    },
  };
}

test('generates strictly non-exportable RSA-OAEP-2048 private key and refuses exportKey', async () => {
  const persistence = createMemoryVaultPersistence();
  const { keyPair, publicKeyFingerprint } = await getOrCreateNonExportableRsaKeyPair({
    persistence,
  });

  assert.equal(keyPair.privateKey.extractable, false);
  assert.equal(keyPair.privateKey.algorithm.name, 'RSA-OAEP');
  assert.ok(publicKeyFingerprint.length >= 16);

  // Attempting to export the private key must fail (non-exportable guarantee)
  await assert.rejects(
    async () => {
      await globalThis.crypto.subtle.exportKey('pkcs8', keyPair.privateKey);
    },
    /not extractable|extractable/i,
  );
});

test('asymmetrically wraps & unwraps 256-bit SQLCipher key and rejects foreign device unwrap', async () => {
  const persistence = createMemoryVaultPersistence();
  const sqlCipherKeyHex =
    'a1b2c3d4e5f60718293a4b5c6d7e8f900f1e2d3c4b5a69788796a5b4c3d2e1f0';
  const futureExpiry = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString();

  const bound = await bindSqlCipherKeyAsymmetrically({
    keyId: 'sqlc-2027-01',
    sqlCipherKeyHex,
    deviceId: 'android-device-owner-1',
    expiresAtIso: futureExpiry,
    nativePluginOverride: null,
    persistence,
  });

  assert.equal(bound.bound, true);
  assert.equal(bound.nonExportable, true);
  assert.equal(bound.storedInLocalStorage, false);
  assert.equal(bound.algorithm, 'RSA-OAEP-2048-SHA256');
  assert.equal(bound.storageBackend, 'web_subtle_rsa_oaep_indexeddb');

  // Unwrap on licensed device succeeds and matches exact 256-bit key
  const unwrapped = await unwrapSqlCipherKeyAsymmetrically({
    deviceId: 'android-device-owner-1',
    nativePluginOverride: null,
    persistence,
  });
  assert.equal(unwrapped.ok, true);
  if (unwrapped.ok) {
    const recoveredHex = Array.from(unwrapped.keyBytes, (b) =>
      b.toString(16).padStart(2, '0'),
    ).join('');
    assert.equal(recoveredHex, sqlCipherKeyHex);
    unwrapped.zeroize();
    assert.ok(
      unwrapped.keyBytes.every((b) => b === 0),
      'zeroize() must overwrite unwrapped SQLCipher bytes with zeros',
    );
  }

  // Unwrap on foreign device is blocked
  const foreign = await unwrapSqlCipherKeyAsymmetrically({
    deviceId: 'pirate-device-2',
    nativePluginOverride: null,
    persistence,
  });
  assert.equal(foreign.ok, false);
  if (!foreign.ok) {
    assert.equal(foreign.reason, 'device_mismatch');
  }
});

test('startup Android Keystore audit activates Recovery Mode when license is missing or expired, and clears when valid', async () => {
  const persistence = createMemoryVaultPersistence();

  // 1. Missing license -> recoveryModeActive = true
  const missing = await inspectAndroidKeystoreLicenseOnStartup({
    deviceId: 'student-phone-01',
    isSubscriptionActive: false,
    nativePluginOverride: null,
    persistence,
  });
  assert.equal(missing.check.status, 'missing');
  assert.equal(missing.check.recoveryModeActive, true);

  // 2. Bind expired license -> recoveryModeActive = true (status: expired)
  const pastExpiry = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  await bindSqlCipherKeyAsymmetrically({
    keyId: 'sqlc-expired',
    sqlCipherKeyHex: '11'.repeat(32),
    deviceId: 'student-phone-01',
    expiresAtIso: pastExpiry,
    nativePluginOverride: null,
    persistence,
  });
  const expired = await inspectAndroidKeystoreLicenseOnStartup({
    deviceId: 'student-phone-01',
    isSubscriptionActive: false,
    nativePluginOverride: null,
    persistence,
  });
  assert.equal(expired.check.status, 'expired');
  assert.equal(expired.check.recoveryModeActive, true);

  // 3. Bind valid future license -> recoveryModeActive = false (status: valid)
  const validExpiry = new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString();
  await bindSqlCipherKeyAsymmetrically({
    keyId: 'sqlc-valid-2027',
    sqlCipherKeyHex: '22'.repeat(32),
    deviceId: 'student-phone-01',
    expiresAtIso: validExpiry,
    nativePluginOverride: null,
    persistence,
  });
  const valid = await inspectAndroidKeystoreLicenseOnStartup({
    deviceId: 'student-phone-01',
    isSubscriptionActive: true,
    subscriptionExpiresAtIso: validExpiry,
    nativePluginOverride: null,
    persistence,
  });
  assert.equal(valid.check.status, 'valid');
  assert.equal(valid.check.recoveryModeActive, false);
  assert.equal(valid.binding.bound, true);
  assert.equal(valid.binding.storedInLocalStorage, false);

  await clearSqlCipherKeystoreVault({ persistence, nativePluginOverride: null });
  const afterClear = await inspectAndroidKeystoreLicenseOnStartup({
    deviceId: 'student-phone-01',
    isSubscriptionActive: false,
    nativePluginOverride: null,
    persistence,
  });
  assert.equal(afterClear.check.status, 'missing');
  assert.equal(afterClear.check.recoveryModeActive, true);
});

test('native Android Keystore hardware asymmetric plugin wraps, inspects, and unwraps SQLCipher key', async () => {
  const persistence = createMemoryVaultPersistence();
  const hardwareVault = new Map<string, string>();
  const sqlCipherKeyHex = '33'.repeat(32);
  const futureExpiry = new Date(Date.now() + 120 * 24 * 60 * 60 * 1000).toISOString();

  const mockNativeKeystore: NativeAndroidAsymmetricKeystorePlugin = {
    async inspectLicenseKeystoreStatus() {
      return {
        hasLicense: hardwareVault.size > 0,
        hasAsymmetricKeyPair: hardwareVault.size > 0,
        keyId: 'hw-key-01',
        expiresAtIso: futureExpiry,
        hardwareBacked: true,
      };
    },
    async wrapSqlCipherKeyAsymmetric(opts) {
      const wrapped = Buffer.from(`TEE:${opts.sqlCipherKeyHex}`).toString('base64');
      hardwareVault.set(opts.keyId, opts.sqlCipherKeyHex);
      return {
        wrappedKeyBase64: wrapped,
        publicKeyFingerprint: 'tee-rsa-fp-1234567890abcd',
        hardwareBacked: true,
      };
    },
    async unwrapSqlCipherKeyAsymmetric(opts) {
      const raw = hardwareVault.get(opts.keyId);
      if (!raw) throw new Error('Key missing in TEE');
      return { sqlCipherKeyHex: raw, hardwareBacked: true };
    },
    async clearSqlCipherKeyBinding() {
      hardwareVault.clear();
    },
  };

  const bound = await bindSqlCipherKeyAsymmetrically({
    keyId: 'hw-key-01',
    sqlCipherKeyHex,
    deviceId: 'samsung-s24-algeria',
    expiresAtIso: futureExpiry,
    nativePluginOverride: mockNativeKeystore,
    persistence,
  });

  assert.equal(bound.hardwareBacked, true);
  assert.equal(bound.storageBackend, 'android_keystore_rsa_oaep_hardware');
  assert.equal(bound.storedInLocalStorage, false);

  const startup = await inspectAndroidKeystoreLicenseOnStartup({
    deviceId: 'samsung-s24-algeria',
    isSubscriptionActive: true,
    nativePluginOverride: mockNativeKeystore,
    persistence,
  });
  assert.equal(startup.check.status, 'valid');
  assert.equal(startup.check.recoveryModeActive, false);
  assert.equal(startup.check.hardwareBacked, true);

  const unwrapped = await unwrapSqlCipherKeyAsymmetrically({
    deviceId: 'samsung-s24-algeria',
    nativePluginOverride: mockNativeKeystore,
    persistence,
  });
  assert.equal(unwrapped.ok, true);
  if (unwrapped.ok) {
    assert.equal(unwrapped.hardwareBacked, true);
    unwrapped.zeroize();
  }
});
