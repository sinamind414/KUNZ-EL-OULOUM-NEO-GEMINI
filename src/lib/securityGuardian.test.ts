// src/lib/securityGuardian.test.ts
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createSecurityGuardian,
  formatGuardianViolationAr,
  type GuardianViolation,
} from './securityGuardian';
import { ServerSecurityEngine } from '../../server/securityEngine';

describe('Security Guardian wrapper & server session verification', () => {
  it('allows handleSetManualCurrentDay when server confirms student session token is valid', async () => {
    const engine = new ServerSecurityEngine({ signingSecret: 'guardian-test-secret-01', storeFilePath: null });
    const deviceId = 'device-student-valid-0001';
    let token: string | null = null;

    const guardian = createSecurityGuardian({
      hasSessionToken: () => Boolean(token),
      initSession: async () => {
        const res = engine.issueStudentSessionToken({ deviceId });
        if (res.ok && res.token) {
          token = res.token;
          return { ok: true };
        }
        return { ok: false };
      },
      verifySession: async () => {
        return engine.verifyStudentSessionToken({ token: token ?? '', deviceId });
      },
      verifyEntitlement: async () => ({ valid: false, reason: 'not_subscribed' }),
    });

    let updatedDay = 1;
    const guardedSetManualDay = guardian.wrap(
      {
        actionName: 'handleSetManualCurrentDay',
        policy: 'require_valid_session',
        hasActiveSubscription: () => false,
      },
      (day: number) => {
        updatedDay = day;
        return day;
      },
    );

    const outcome = await guardedSetManualDay(14);
    assert.equal(outcome.allowed, true);
    assert.equal(outcome.result, 14);
    assert.equal(updatedDay, 14);
  });

  it('blocks state updates when session token has been revoked on the server and does NOT silently re-init', async () => {
    const engine = new ServerSecurityEngine({ signingSecret: 'guardian-test-secret-02', storeFilePath: null });
    const deviceId = 'device-student-revoked-02';
    const issued = engine.issueStudentSessionToken({ deviceId });
    assert.equal(issued.ok, true);
    let token: string | null = issued.token!;
    let initCalls = 0;

    const guardian = createSecurityGuardian({
      hasSessionToken: () => Boolean(token),
      initSession: async () => {
        initCalls += 1;
        const next = engine.issueStudentSessionToken({ deviceId });
        token = next.token ?? null;
        return { ok: Boolean(token) };
      },
      verifySession: async () => {
        const res = engine.verifyStudentSessionToken({ token: token ?? '', deviceId });
        if (!res.valid) token = null;
        return res;
      },
      verifyEntitlement: async () => ({ valid: false }),
    });

    const violations: GuardianViolation[] = [];
    let mutated = false;
    const guardedAction = guardian.wrap(
      {
        actionName: 'handleSetManualCurrentDay',
        policy: 'require_valid_session',
        onViolation: (v) => violations.push(v),
      },
      () => {
        mutated = true;
      },
    );

    // Revoke session on the server before calling the guarded action
    assert.equal(engine.revokeStudentSession(issued.sessionId!), true);

    const first = await guardedAction();
    assert.equal(first.allowed, false);
    assert.equal(first.reason, 'session_revoked');
    assert.equal(mutated, false);
    assert.equal(violations.length, 1);

    // Subsequent attempt must remain blocked (never auto-reinitializes a revoked session)
    const second = await guardedAction();
    assert.equal(second.allowed, false);
    assert.equal(mutated, false);
    assert.equal(initCalls, 0);
  });

  it('blocks state updates when student session token has expired', async () => {
    const engine = new ServerSecurityEngine({ signingSecret: 'guardian-test-secret-03', storeFilePath: null });
    const deviceId = 'device-student-expired-03';
    const issuedAt = new Date('2026-03-01T10:00:00Z');
    const issued = engine.issueStudentSessionToken({
      deviceId,
      now: issuedAt,
      ttlSeconds: 300,
    });
    assert.equal(issued.ok, true);

    const guardian = createSecurityGuardian({
      hasSessionToken: () => true,
      initSession: async () => ({ ok: false }),
      verifySession: async () =>
        engine.verifyStudentSessionToken({
          token: issued.token!,
          deviceId,
          now: new Date('2026-03-01T10:06:00Z'), // 6 minutes later -> expired
        }),
      verifyEntitlement: async () => ({ valid: false }),
    });

    let executed = false;
    const guarded = guardian.wrap(
      {
        actionName: 'handleSetManualCurrentDay',
        policy: 'require_valid_session',
      },
      () => {
        executed = true;
      },
    );

    const outcome = await guarded();
    assert.equal(outcome.allowed, false);
    assert.equal(outcome.reason, 'session_expired');
    assert.equal(executed, false);
  });

  it('rejects session tokens replayed from a different device fingerprint', () => {
    const engine = new ServerSecurityEngine({ signingSecret: 'guardian-test-secret-04', storeFilePath: null });
    const issued = engine.issueStudentSessionToken({
      deviceId: 'device-owner-aaaa1111',
      userAgent: 'Mozilla/5.0 Chrome/125',
    });
    assert.equal(issued.ok, true);

    const foreignCheck = engine.verifyStudentSessionToken({
      token: issued.token!,
      deviceId: 'device-attacker-bbbb2222',
      userAgent: 'Mozilla/5.0 Chrome/125',
    });
    assert.equal(foreignCheck.valid, false);
    assert.equal(foreignCheck.statusCode, 403);
    assert.equal(foreignCheck.reason, 'session_device_mismatch');
  });

  it('fails closed on network error during server session verification', async () => {
    const guardian = createSecurityGuardian({
      hasSessionToken: () => true,
      initSession: async () => ({ ok: true }),
      verifySession: async () => {
        throw new Error('ECONNREFUSED');
      },
      verifyEntitlement: async () => ({ valid: true }),
    });

    let mutated = false;
    const guarded = guardian.wrap(
      {
        actionName: 'handleSetManualCurrentDay',
        policy: 'require_valid_session',
      },
      () => {
        mutated = true;
      },
    );

    const res = await guarded();
    assert.equal(res.allowed, false);
    assert.equal(res.reason, 'session_verification_error');
    assert.equal(mutated, false);
  });

  it('guards handleActivateSubscription with strict server-side paid entitlement verification', async () => {
    const violations: GuardianViolation[] = [];
    let clearedCount = 0;
    let subscriptionApplied = false;

    const guardian = createSecurityGuardian({
      hasSessionToken: () => true,
      initSession: async () => ({ ok: true }),
      verifySession: async () => ({ valid: true }),
      verifyEntitlement: async () => ({ valid: false, reason: 'license_revoked' }),
      onClearEntitlementToken: () => {
        clearedCount += 1;
      },
    });

    const guardedActivate = guardian.wrap(
      {
        actionName: 'handleActivateSubscription',
        policy: 'require_paid_entitlement',
        targetDomainId: 'd2',
        onViolation: (v) => violations.push(v),
      },
      () => {
        subscriptionApplied = true;
      },
    );

    const res = await guardedActivate();
    assert.equal(res.allowed, false);
    assert.equal(res.entitlementRevoked, true);
    assert.equal(subscriptionApplied, false);
    assert.equal(clearedCount, 1);
    assert.equal(violations.length, 1);
    assert.equal(violations[0].entitlementRevoked, true);

    const copy = formatGuardianViolationAr(violations[0]);
    assert.ok(copy.label.includes('الحارس الأمني'));
  });

  it('catches revoked paid licenses even during require_valid_session actions when client claims active subscription', async () => {
    let cleared = false;
    let mutated = false;

    const guardian = createSecurityGuardian({
      hasSessionToken: () => true,
      initSession: async () => ({ ok: true }),
      verifySession: async () => ({ valid: true }),
      verifyEntitlement: async () => ({ valid: false, reason: 'license_revoked' }),
      onClearEntitlementToken: () => {
        cleared = true;
      },
    });

    const guardedSetDay = guardian.wrap(
      {
        actionName: 'handleSetManualCurrentDay',
        policy: 'require_valid_session',
        hasActiveSubscription: () => true,
      },
      () => {
        mutated = true;
      },
    );

    const res = await guardedSetDay();
    assert.equal(res.allowed, false);
    assert.equal(res.entitlementRevoked, true);
    assert.equal(cleared, true);
    assert.equal(mutated, false);
  });
});
