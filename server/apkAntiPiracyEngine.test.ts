// server/apkAntiPiracyEngine.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ApkAntiPiracyEngine,
  verifyOfflineLicenseCertificate,
} from './apkAntiPiracyEngine';
import { ServerSecurityEngine } from './securityEngine';

const TEST_SIGNING_SECRET = 'apk-v1-test-signing-secret-with-high-entropy-987654321';
const TEST_SQLITE_MASTER = 'apk-v1-test-sqlite-master-key-with-high-entropy-123456';

test('Ed25519 offline license certificate verifies offline with public key only and rejects tampering, wrong device, or expiry', () => {
  const apkEngine = new ApkAntiPiracyEngine({
    sqliteContentMasterKey: TEST_SQLITE_MASTER,
  });
  const config = apkEngine.getPublicConfig();
  assert.equal(config.signatureAlgorithm, 'Ed25519');
  assert.equal(config.playIntegrityPolicy.minimumVerdict, 'MEETS_BASIC_INTEGRITY');
  assert.equal(config.playIntegrityPolicy.allowNonGmsHuaweiKeystoreFallback, true);
  assert.equal(config.sqliteEncryptionPolicy.hardcodedApkKeyAllowed, false);
  assert.equal(config.transferPolicy.maxTransfersPerSeason, 1);

  const now = new Date('2026-11-30T10:00:00.000Z');
  const envelope = apkEngine.deriveSqlCipherKeyEnvelope({
    licenseId: 'lic_test_001',
    deviceHash: 'dev_hash_amine_01',
    transferSeq: 0,
    now,
  });
  assert.equal(envelope.sqlCipherKeyHex.length, 64); // 256-bit AES key
  assert.equal(envelope.storageTarget, 'android_keystore_tee_strongbox');

  const signed = apkEngine.signOfflineLicenseCertificate({
    licenseId: 'lic_test_001',
    maskedCode: 'KUNZ-••••-••••-ABCD',
    deviceHash: 'dev_hash_amine_01',
    domains: ['d1', 'd2', 'd3'],
    integrityMode: 'basic',
    transferSeq: 0,
    maxTransfers: 1,
    sqlCipherKeyId: envelope.keyId,
    expiresAtIso: '2027-06-30T23:59:59.000Z',
    now,
  });

  // Valid offline verification on bound device
  const ok = verifyOfflineLicenseCertificate({
    certificate: signed.certificate,
    publicKeyPem: config.ed25519PublicKeyPem,
    expectedDeviceHash: 'dev_hash_amine_01',
    now,
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.payload?.sqlCipherKeyId, envelope.keyId);

  // Sharing offline certificate on Telegram to another device fails device binding
  const wrongDevice = verifyOfflineLicenseCertificate({
    certificate: signed.certificate,
    publicKeyPem: config.ed25519PublicKeyPem,
    expectedDeviceHash: 'dev_hash_telegram_pirate_99',
    now,
  });
  assert.equal(wrongDevice.valid, false);
  assert.equal(wrongDevice.reason, 'device_binding_mismatch');

  // Tampering with payload breaks Ed25519 signature
  const [payloadB64, sigB64] = signed.certificate.split('.');
  const decoded = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
  decoded.devHash = 'dev_hash_telegram_pirate_99';
  const tamperedCert = `${Buffer.from(JSON.stringify(decoded)).toString('base64url')}.${sigB64}`;
  const tampered = verifyOfflineLicenseCertificate({
    certificate: tamperedCert,
    publicKeyPem: config.ed25519PublicKeyPem,
    expectedDeviceHash: 'dev_hash_telegram_pirate_99',
    now,
  });
  assert.equal(tampered.valid, false);
  assert.equal(tampered.reason, 'invalid_ed25519_signature');

  // Expired certificate after BAC season (July 1) fails offline
  const expired = verifyOfflineLicenseCertificate({
    certificate: signed.certificate,
    publicKeyPem: config.ed25519PublicKeyPem,
    expectedDeviceHash: 'dev_hash_amine_01',
    now: new Date('2027-07-01T00:01:00.000Z'),
  });
  assert.equal(expired.valid, false);
  assert.equal(expired.reason, 'license_expired');
});

test('Play Integrity BASIC policy allows BASIC & Huawei non-GMS Keystore, rejects tampered verdicts and replayed nonces', async () => {
  const apkEngine = new ApkAntiPiracyEngine({
    sqliteContentMasterKey: TEST_SQLITE_MASTER,
  });
  const now = new Date('2026-11-30T10:00:00.000Z');

  // 1. Issue single-use nonce and pass MEETS_BASIC_INTEGRITY
  const nonceRes = apkEngine.issueIntegrityNonce('android-device-001', now.getTime());
  assert.equal(nonceRes.ok, true);
  assert.ok(nonceRes.nonce);

  const basicOk = await apkEngine.evaluatePlayIntegrityPolicy({
    deviceId: 'android-device-001',
    nonce: nonceRes.nonce,
    platform: 'android_apk',
    gmsAvailable: true,
    decodedVerdict: {
      deviceRecognitionVerdict: ['MEETS_BASIC_INTEGRITY'],
      nonce: nonceRes.nonce,
    },
    now,
  });
  assert.equal(basicOk.allowed, true);
  assert.equal(basicOk.integrityMode, 'basic');
  assert.equal(basicOk.verdictLevel, 'MEETS_BASIC_INTEGRITY');

  // 2. Replaying the exact same nonce is rejected immediately
  const replay = await apkEngine.evaluatePlayIntegrityPolicy({
    deviceId: 'android-device-001',
    nonce: nonceRes.nonce,
    platform: 'android_apk',
    gmsAvailable: true,
    decodedVerdict: {
      deviceRecognitionVerdict: ['MEETS_BASIC_INTEGRITY'],
      nonce: nonceRes.nonce,
    },
    now,
  });
  assert.equal(replay.allowed, false);
  assert.equal(replay.statusCode, 403);
  assert.equal(replay.reason, 'invalid_or_replayed_nonce');

  // 3. Huawei / Non-GMS device WITH hardware Android Keystore is allowed gracefully
  const huaweiOk = await apkEngine.evaluatePlayIntegrityPolicy({
    deviceId: 'huawei-hms-device-002',
    platform: 'android_apk',
    gmsAvailable: false,
    hardwareKeystoreBound: true,
    now,
  });
  assert.equal(huaweiOk.allowed, true);
  assert.equal(huaweiOk.integrityMode, 'non_gms_keystore');
  assert.equal(huaweiOk.verdictLevel, 'NON_GMS_KEYSTORE');

  // 4. Non-GMS device WITHOUT hardware Keystore is rejected
  const nonGmsNoKeystore = await apkEngine.evaluatePlayIntegrityPolicy({
    deviceId: 'emulator-no-gms-003',
    platform: 'android_apk',
    gmsAvailable: false,
    hardwareKeystoreBound: false,
    now,
  });
  assert.equal(nonGmsNoKeystore.allowed, false);
  assert.equal(nonGmsNoKeystore.reason, 'non_gms_requires_hardware_keystore');

  // 5. Empty/tampered verdict (below BASIC) is rejected
  const tampered = await apkEngine.evaluatePlayIntegrityPolicy({
    deviceId: 'rooted-emulator-004',
    platform: 'android_apk',
    gmsAvailable: true,
    decodedVerdict: {
      deviceRecognitionVerdict: [],
    },
    now,
  });
  assert.equal(tampered.allowed, false);
  assert.equal(tampered.reason, 'below_basic_integrity');
});

test('1-transfer-per-season policy revokes old device immediately, rotates SQLCipher key, and blocks 2nd transfer', () => {
  const sec = new ServerSecurityEngine({
    signingSecret: TEST_SIGNING_SECRET,
    storeFilePath: null,
  });
  const apkEngine = new ApkAntiPiracyEngine({
    sqliteContentMasterKey: TEST_SQLITE_MASTER,
  });
  const now = new Date('2026-11-30T11:00:00.000Z');

  // Issue 1-device APK license and activate on Old Phone
  const { plainCode } = sec.generateOfficialActivationCode({ maxDevices: 1, now });
  const act1 = sec.redeemActivationCode({
    code: plainCode,
    deviceId: 'phone-old-broken-01',
    now,
  });
  assert.equal(act1.ok, true);
  assert.ok(act1.token && act1.license);

  const oldHash = sec.hashDeviceFingerprint('phone-old-broken-01');
  const keyOld = apkEngine.deriveSqlCipherKeyEnvelope({
    licenseId: act1.license!.id,
    deviceHash: oldHash,
    transferSeq: 0,
    now,
  });

  // Old Phone accesses paid chapter
  assert.equal(
    sec.verifyChapterAccess({
      chapterId: 'd2-photo',
      token: act1.token,
      deviceId: 'phone-old-broken-01',
      now,
    }).authorized,
    true,
  );

  // Student replaces broken phone -> 1st transfer succeeds
  const transfer1 = sec.transferLicenseToNewDevice({
    code: plainCode,
    targetDeviceId: 'phone-new-replacement-02',
    integrityMode: 'basic',
    now,
  });
  assert.equal(transfer1.ok, true);
  assert.equal(transfer1.license?.transfersUsed, 1);
  assert.equal(transfer1.license?.maxTransfers, 1);
  assert.equal(transfer1.revokedDeviceCount, 1);
  assert.ok(transfer1.token && transfer1.deviceHash);

  // New SQLCipher key is cryptographically distinct from the old device's key
  const keyNew = apkEngine.deriveSqlCipherKeyEnvelope({
    licenseId: transfer1.license!.id,
    deviceHash: transfer1.deviceHash!,
    transferSeq: 1,
    now,
  });
  assert.notEqual(keyNew.sqlCipherKeyHex, keyOld.sqlCipherKeyHex);
  assert.notEqual(keyNew.keyId, keyOld.keyId);

  // Old Phone's previous token is IMMEDIATELY rejected after transfer
  const oldAfterTransfer = sec.verifyChapterAccess({
    chapterId: 'd2-photo',
    token: act1.token,
    deviceId: 'phone-old-broken-01',
    now,
  });
  assert.equal(oldAfterTransfer.authorized, false);
  assert.equal(oldAfterTransfer.statusCode, 403);
  assert.equal(oldAfterTransfer.reason, 'device_mismatch');

  // New Phone accesses paid chapter cleanly
  const newAccess = sec.verifyChapterAccess({
    chapterId: 'd2-photo',
    token: transfer1.token,
    deviceId: 'phone-new-replacement-02',
    now,
  });
  assert.equal(newAccess.authorized, true);

  // 2nd transfer attempt (to a 3rd phone / Telegram share) is BLOCKED with 403 transfer_limit_reached
  const transfer2 = sec.transferLicenseToNewDevice({
    code: plainCode,
    targetDeviceId: 'phone-telegram-third-03',
    integrityMode: 'basic',
    now,
  });
  assert.equal(transfer2.ok, false);
  assert.equal(transfer2.statusCode, 403);
  assert.equal(transfer2.reason, 'transfer_limit_reached');
});
