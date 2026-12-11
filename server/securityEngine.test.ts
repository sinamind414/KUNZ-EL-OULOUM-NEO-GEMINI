// server/securityEngine.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  ServerSecurityEngine,
  SlidingWindowRateLimiter,
  computeServerBacSeasonExpiry,
} from './securityEngine';

const TEST_SECRET = 'test-only-signing-secret-with-high-entropy-987654321';

test('rejects forged, tampered, unsigned, and foreign-device entitlement tokens for Domain 2 & 3', () => {
  const engine = new ServerSecurityEngine({
    signingSecret: TEST_SECRET,
    storeFilePath: null,
  });

  // Free Domain 1 chapter is always accessible without a token
  const d1 = engine.verifyChapterAccess({ chapterId: 'u1', token: null, deviceId: 'dev-free-001' });
  assert.equal(d1.authorized, true);
  assert.equal(d1.domainId, 'd1');

  // Paid chapters (u4 Immunity, u5 Nervous Communication, Domain 2 & Domain 3) reject missing or forged tokens
  for (const ch of ['u4', 'u5', 'd2-photo', 'd2-resp', 'd3-plates', 'd3-earth']) {
    const noToken = engine.verifyChapterAccess({ chapterId: ch, token: '', deviceId: 'dev-a-1234' });
    assert.equal(noToken.authorized, false);
    assert.equal(noToken.statusCode, 401);

    const forged = engine.verifyChapterAccess({
      chapterId: ch,
      token: 'eyJ2IjoxLCJ0eXAiOiJzdHVkZW50X2VudGl0bGVtZW50In0.forged-sig',
      deviceId: 'dev-a-1234',
    });
    assert.equal(forged.authorized, false);
    assert.equal(forged.statusCode, 401);
  }

  // Generate a real code and redeem on Device A
  const { plainCode } = engine.generateOfficialActivationCode({ maxDevices: 2 });
  const redeemed = engine.redeemActivationCode({
    code: plainCode,
    deviceId: 'device-alpha-9988',
    userAgent: 'Mozilla/5.0 Chrome/130',
  });
  assert.equal(redeemed.ok, true);
  assert.ok(redeemed.token);

  // Device A gets verified access to u4, u5, and Domain 2 & Domain 3
  for (const ch of ['u4', 'u5', 'd2-photo'] as const) {
    const okPaid = engine.verifyChapterAccess({
      chapterId: ch,
      token: redeemed.token,
      deviceId: 'device-alpha-9988',
      userAgent: 'Mozilla/5.0 Chrome/130',
    });
    assert.equal(okPaid.authorized, true);
    assert.ok(okPaid.licenseSeal);
  }

  // Copying Device A's Bearer token to Device B (pirate replay) is blocked with 403 device_mismatch
  const stolenReplay = engine.verifyChapterAccess({
    chapterId: 'd2-photo',
    token: redeemed.token,
    deviceId: 'device-pirate-7777',
    userAgent: 'Mozilla/5.0 Chrome/130',
  });
  assert.equal(stolenReplay.authorized, false);
  assert.equal(stolenReplay.statusCode, 403);
  assert.equal(stolenReplay.reason, 'device_mismatch');
});

test('enforces maxDevices limit (anti-account-sharing) and instant admin revocation', () => {
  const engine = new ServerSecurityEngine({
    signingSecret: TEST_SECRET,
    storeFilePath: null,
  });

  const { plainCode, license } = engine.generateOfficialActivationCode({ maxDevices: 2 });

  // Device 1 & Device 2 succeed
  const r1 = engine.redeemActivationCode({ code: plainCode, deviceId: 'student-phone-01' });
  const r2 = engine.redeemActivationCode({ code: plainCode, deviceId: 'student-laptop-02' });
  assert.equal(r1.ok, true);
  assert.equal(r2.ok, true);

  // Device 3 (shared code on Telegram) is blocked with 403
  const r3 = engine.redeemActivationCode({ code: plainCode, deviceId: 'pirate-phone-03' });
  assert.equal(r3.ok, false);
  assert.equal(r3.statusCode, 403);

  // Revoking the license instantly blocks previously issued tokens on Device 1 & 2
  const rev = engine.revokeLicense(license.id);
  assert.equal(rev.ok, true);

  const afterRevoke = engine.verifyChapterAccess({
    chapterId: 'd3-plates',
    token: r1.token,
    deviceId: 'student-phone-01',
  });
  assert.equal(afterRevoke.authorized, false);
  assert.equal(afterRevoke.statusCode, 403);
  assert.equal(afterRevoke.reason, 'license_revoked_or_inactive');
});

test('payment receipt submission stays pending until Admin approves, then unlocks until June 30', () => {
  const now = new Date('2026-11-26T10:00:00.000Z');
  const engine = new ServerSecurityEngine({
    signingSecret: TEST_SECRET,
    storeFilePath: null,
  });

  const sub = engine.submitPaymentVerificationRequest({
    method: 'baridimob',
    payerLabel: '0550 •••• 56',
    receiptSummary: 'RIP 00799999001234567890',
    deviceId: 'student-device-1111',
    now,
  });
  assert.equal(sub.ok, true);
  assert.equal(sub.status, 'pending');
  assert.ok(sub.requestId && sub.claimSecret);

  // Before admin approval, checking status returns pending and NO token
  const pendingCheck = engine.checkAndClaimPaymentRequest({
    requestId: sub.requestId!,
    claimSecret: sub.claimSecret!,
    deviceId: 'student-device-1111',
    now,
  });
  assert.equal(pendingCheck.ok, true);
  assert.equal(pendingCheck.paymentStatus, 'pending');
  assert.equal(pendingCheck.token, undefined);

  // Admin approves receipt
  const approved = engine.approvePaymentRequest(sub.requestId!, now);
  assert.equal(approved.ok, true);
  assert.ok(approved.plainCode?.startsWith('KUNZ-'));
  assert.equal(
    approved.license?.expiresAtIso,
    computeServerBacSeasonExpiry(now).toISOString(),
  );

  // Same device claims its signed entitlement token
  const claimed = engine.checkAndClaimPaymentRequest({
    requestId: sub.requestId!,
    claimSecret: sub.claimSecret!,
    deviceId: 'student-device-1111',
    now,
  });
  assert.equal(claimed.ok, true);
  assert.equal(claimed.paymentStatus, 'approved');
  assert.ok(claimed.token);

  // Foreign device cannot claim someone else's approved receipt
  const foreignClaim = engine.checkAndClaimPaymentRequest({
    requestId: sub.requestId!,
    claimSecret: sub.claimSecret!,
    deviceId: 'attacker-device-9999',
    now,
  });
  assert.equal(foreignClaim.ok, false);
  assert.equal(foreignClaim.statusCode, 403);

  // After June 30 expiration, server clock automatically blocks access
  const julyFirst = new Date('2027-07-01T00:05:00.000Z');
  const expiredCheck = engine.verifyChapterAccess({
    chapterId: 'd2-photo',
    token: claimed.token,
    deviceId: 'student-device-1111',
    now: julyFirst,
  });
  assert.equal(expiredCheck.authorized, false);
  assert.equal(expiredCheck.statusCode, 401);
});

test('first-run admin claim works once with scrypt hashing and locks itself; env passcode overrides', () => {
  const engine = new ServerSecurityEngine({
    signingSecret: TEST_SECRET,
    adminEnvPasscode: '',
    storeFilePath: null,
  });
  assert.equal(engine.getAdminBootstrapStatus().mode, 'claim_required');

  // Short passcode rejected
  assert.equal(engine.claimFirstRunAdminPasscode('1234').ok, false);

  // Valid first-run claim succeeds and returns valid admin Bearer token
  const claim = engine.claimFirstRunAdminPasscode('SuperAdminBAC2026!');
  assert.equal(claim.ok, true);
  assert.ok(claim.token && engine.verifyAdminToken(claim.token));
  assert.equal(engine.getAdminBootstrapStatus().mode, 'claimed');

  // Second claim attempt is blocked permanently
  assert.equal(engine.claimFirstRunAdminPasscode('AttackerPass999!').ok, false);

  // Login succeeds only with claimed passcode
  assert.equal(engine.authenticateAdmin('WrongPass123!').ok, false);
  assert.equal(engine.authenticateAdmin('SuperAdminBAC2026!').ok, true);

  // Configured env passcode always overrides claimed fallback
  const envEngine = new ServerSecurityEngine({
    signingSecret: TEST_SECRET,
    adminEnvPasscode: 'EnvSecretPass2026!',
    storeFilePath: null,
  });
  assert.equal(envEngine.getAdminBootstrapStatus().mode, 'env_configured');
  assert.equal(envEngine.claimFirstRunAdminPasscode('AnythingElse999').ok, false);
  assert.equal(envEngine.authenticateAdmin('EnvSecretPass2026!').ok, true);
});

test('sliding-window rate limiter blocks brute-force guessing after threshold', () => {
  const limiter = new SlidingWindowRateLimiter(3, 60_000);
  const t0 = 1_000_000;
  assert.equal(limiter.check('1.2.3.4', t0).allowed, true);
  assert.equal(limiter.check('1.2.3.4', t0 + 1000).allowed, true);
  assert.equal(limiter.check('1.2.3.4', t0 + 2000).allowed, true);
  const blocked = limiter.check('1.2.3.4', t0 + 3000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec > 0);
  // After window passes, allowed again
  assert.equal(limiter.check('1.2.3.4', t0 + 61_000).allowed, true);
});

test('disk persistence survives restarts (atomic write + revoked student sessions + corrupt store backup)', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kunz-sec-test-'));
  const storePath = path.join(tempDir, 'security-store.json');

  try {
    const engine1 = new ServerSecurityEngine({
      signingSecret: TEST_SECRET,
      storeFilePath: storePath,
    });
    assert.equal(engine1.isStoreHealthy(), true);

    // Issue and revoke a student session, plus generate a license
    const sess = engine1.issueStudentSessionToken({ deviceId: 'persist-dev-123456' });
    assert.equal(sess.ok, true);
    assert.ok(sess.token && sess.sessionId);
    engine1.revokeStudentSession(sess.sessionId!);

    const { plainCode } = engine1.generateOfficialActivationCode({ maxDevices: Number.NaN });
    const redeemed = engine1.redeemActivationCode({
      code: plainCode,
      deviceId: 'persist-dev-123456',
    });
    assert.equal(redeemed.ok, true);
    assert.equal(redeemed.license?.maxDevices, 2);

    // Reload from disk in a brand-new engine instance
    const engine2 = new ServerSecurityEngine({
      signingSecret: TEST_SECRET,
      storeFilePath: storePath,
    });
    assert.equal(engine2.isStoreHealthy(), true);

    // Revoked session MUST stay revoked across restarts
    const sessCheck = engine2.verifyStudentSessionToken({
      token: sess.token!,
      deviceId: 'persist-dev-123456',
    });
    assert.equal(sessCheck.valid, false);
    assert.equal(sessCheck.reason, 'session_revoked');

    // Redeemed license MUST stay valid across restarts
    const licCheck = engine2.verifyChapterAccess({
      chapterId: 'd2-photo',
      token: redeemed.token,
      deviceId: 'persist-dev-123456',
    });
    assert.equal(licCheck.authorized, true);

    // Corrupt the JSON store on disk and verify backup + unhealthy flag
    fs.writeFileSync(storePath, '{corrupted json', 'utf8');
    const engine3 = new ServerSecurityEngine({
      signingSecret: TEST_SECRET,
      storeFilePath: storePath,
    });
    assert.equal(engine3.isStoreHealthy(), false);
    const files = fs.readdirSync(tempDir);
    assert.ok(files.some((f) => f.includes('.corrupt.') && f.endsWith('.bak')));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('async scrypt admin claim & login work without blocking the event loop', async () => {
  const engine = new ServerSecurityEngine({
    signingSecret: TEST_SECRET,
    adminEnvPasscode: '',
    storeFilePath: null,
  });

  const claim = await engine.claimFirstRunAdminPasscodeAsync('AsyncAdminPass2026!');
  assert.equal(claim.ok, true);
  assert.ok(claim.token && engine.verifyAdminToken(claim.token));

  const badLogin = await engine.authenticateAdminAsync('WrongPass2026!');
  assert.equal(badLogin.ok, false);

  const okLogin = await engine.authenticateAdminAsync('AsyncAdminPass2026!');
  assert.equal(okLogin.ok, true);
  assert.ok(okLogin.token && engine.verifyAdminToken(okLogin.token));
});

test('sliding-window rate limiter stays bounded under high-cardinality IP churn', () => {
  const limiter = new SlidingWindowRateLimiter(5, 60_000);
  const t0 = 5_000_000;
  for (let i = 0; i < 4500; i++) {
    const res = limiter.check(`10.0.${Math.floor(i / 256)}.${i % 256}`, t0 + i);
    assert.equal(res.allowed, true);
  }
  assert.ok(limiter.getTrackedKeyCount() <= 4000);
});
