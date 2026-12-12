// src/lib/subscriptionBootMachine.test.ts
// VAGUE 3 (OFF-01) — Boot / offline resilience regression suite.
//
// These tests lock the THREE contractual guarantees of the Vague 3 boot
// sequence:
//
//   1. AIRPLANE MODE BOOT  — a valid device-bound (Ed25519) local certificate
//      resolves to `active_offline` and NEVER purges the encrypted vault.
//   2. NETWORK FAILURE     — a backend timeout / network error on the chapter
//      verification resolves to `network_unavailable` and NEVER purges the
//      encrypted vault.
//   3. EXPIRED BETA LICENSE — once the clock passes the beta access deadline,
//      the paid units are locked again, but the free units U1–U3 and the
//      local progress are preserved.
//
// The whole suite is a pure unit test: no network, no IndexedDB, no React.

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import {
  BOOT_STATUS_MESSAGES_AR,
  EXPLICIT_EXPIRY_REASONS,
  EXPLICIT_REVOCATION_REASONS,
  NETWORK_FAILURE_REASONS,
  buildLocalProofFromApkSnapshot,
  classifyServerRejectionReason,
  isLocalProofExpired,
  resolveSubscriptionBoot,
  type LocalSignedLicenseProof,
  type ServerEntitlementProbe,
  type SubscriptionBootStatus,
} from './subscriptionBootMachine';
import {
  BETA_ACCESS_EXPIRES_AT_ISO,
  BETA_ACCESS_EXPIRES_AT_MS,
} from './apkLicenseBridge';
import {
  FREE_TIER_CHAPTER_IDS,
  clearOfflineSignedGrants,
  createDefaultSubscriptionState,
  isChapterUnlocked,
  isSubscriptionActive,
  registerOfflineSignedGrant,
} from './subscriptionEngine';

/** A valid, device-bound, NON-beta paid annual license. */
const VALID_PAID_PROOF: LocalSignedLicenseProof = {
  entitlementId: 'lic-paid-annual-0001',
  validationSeal: 'offline:fingerprint:sqlcipher-key',
  expiresAtIso: '2027-06-30T23:59:59Z',
  isBeta: false,
};

/** A valid, device-bound BETA license (capped by the beta access deadline). */
const VALID_BETA_PROOF: LocalSignedLicenseProof = {
  entitlementId: 'lic-beta-0001',
  validationSeal: 'offline:fingerprint:beta-key',
  expiresAtIso: '2027-06-30T23:59:59Z',
  isBeta: true,
};

/**
 * A tiny in-memory stand-in for the encrypted lesson vault.
 * The whole point of the suite is that `purge()` is NEVER called except on an
 * explicitly confirmed revocation.
 */
function createFakeVault() {
  let purged = false;
  const chapters = new Map<string, number>([
    ['u1', 42],
    ['u2', 17],
    ['u3', 5],
  ]);
  return {
    chapters,
    get purged() {
      return purged;
    },
    purge() {
      purged = true;
      chapters.clear();
    },
    /** Mirrors the real purge effect in AppSessionContext. */
    applyBootResolution(resolution: { shouldPurgeVault: boolean }): void {
      if (resolution.shouldPurgeVault) this.purge();
    },
  };
}

describe('VAGUE 3 — subscription boot state machine', () => {
  beforeEach(() => {
    // The offline grant registry is module-private and persists across tests:
    // reset it so each scenario starts from a clean, un-granted device.
    clearOfflineSignedGrants();
  });

  it('(a) airplane-mode boot with a valid local certificate resolves to active_offline and purges NOTHING', () => {
    const vault = createFakeVault();

    // Step 1: the restoration phase is explicitly `hydrating`.
    assert.equal(
      BOOT_STATUS_MESSAGES_AR.hydrating.length > 0,
      true,
      'the hydrating status must carry a student-facing Arabic message',
    );

    // Step 2: the device-bound Ed25519 license is verified locally.
    const proof = buildLocalProofFromApkSnapshot(
      {
        publicKeyFingerprint: 'FP-ABCD-1234',
        sqlCipherKeyId: 'sqlcipher-key-01',
        expiresAtIso: VALID_PAID_PROOF.expiresAtIso,
        isBeta: false,
      },
      VALID_PAID_PROOF.entitlementId,
    );
    assert.equal(proof.isBeta, false);

    // The real boot path registers the locally proven grant BEFORE asking
    // `isSubscriptionActive` (the grant registry is the anti-tamper gate).
    registerOfflineSignedGrant(
      proof.entitlementId,
      proof.validationSeal,
      proof.expiresAtIso,
    );

    // Step 3: in airplane mode the backend probe is simply SKIPPED.
    const serverProbe: ServerEntitlementProbe = { outcome: 'skipped' };
    const resolution = resolveSubscriptionBoot({
      localProof: proof,
      serverProbe,
      now: new Date('2026-12-12T08:00:00Z'),
      betaExpiryMs: BETA_ACCESS_EXPIRES_AT_MS,
    });

    assert.equal(resolution.status, 'active_offline');
    assert.equal(resolution.shouldPurgeVault, false, 'airplane mode must NEVER purge');
    assert.equal(resolution.preserveLocalRights, true);
    assert.equal(vault.purged, false, 'the encrypted vault must be intact');

    // The resulting state is genuinely active through the LOCAL grant channel.
    assert.equal(isSubscriptionActive(resolution.state), true);
    assert.equal(resolution.state.serverVerified, false, 'not a backend validation');
    assert.equal(resolution.state.offlineProof, true);

    // The paid units are reachable and the vault content survived.
    assert.equal(isChapterUnlocked('u4', resolution.state), true);
    assert.equal(vault.chapters.get('u1'), 42);

    // No purge was ever triggered by the resolution.
    vault.applyBootResolution(resolution);
    assert.equal(vault.purged, false);
    assert.equal(vault.chapters.size, 3);
  });

  it('(b) a network error / timeout on the chapter verification resolves to network_unavailable and preserves the vault', () => {
    for (const reason of NETWORK_FAILURE_REASONS) {
      const vault = createFakeVault();
      const probe = classifyServerRejectionReason(reason);

      assert.equal(probe.outcome, 'network_unavailable', `reason: ${reason}`);

      const resolution = resolveSubscriptionBoot({
        localProof: null,
        serverProbe: probe,
        now: new Date('2026-12-12T08:00:00Z'),
        betaExpiryMs: BETA_ACCESS_EXPIRES_AT_MS,
      });

      assert.equal(resolution.status, 'network_unavailable', `reason: ${reason}`);
      assert.equal(
        resolution.shouldPurgeVault,
        false,
        `a network failure must NEVER purge (reason: ${reason})`,
      );
      assert.equal(resolution.preserveLocalRights, true);
      assert.equal(vault.purged, false);

      vault.applyBootResolution(resolution);
      assert.equal(vault.purged, false, `reason: ${reason}`);
      assert.equal(vault.chapters.size, 3, `reason: ${reason}`);
    }
  });

  it('(b2) an UNKNOWN backend reason fails closed (access_denied) but still NEVER purges the vault', () => {
    const vault = createFakeVault();
    const probe = classifyServerRejectionReason('some_brand_new_server_reason');

    assert.equal(probe.outcome, 'access_denied');

    const resolution = resolveSubscriptionBoot({
      localProof: null,
      serverProbe: probe,
      now: new Date('2026-12-12T08:00:00Z'),
      betaExpiryMs: BETA_ACCESS_EXPIRES_AT_MS,
    });

    assert.equal(resolution.status, 'access_denied');
    assert.equal(resolution.shouldPurgeVault, false);
    assert.equal(resolution.preserveLocalRights, true);
    assert.equal(vault.purged, false);
  });

  it('(c) past the beta access deadline the paid units lock, but U1–U3 and the local progress are preserved', () => {
    const vault = createFakeVault();

    // The clock is one second AFTER the beta access deadline.
    const now = new Date(BETA_ACCESS_EXPIRES_AT_MS + 1_000);
    assert.ok(now.getTime() > BETA_ACCESS_EXPIRES_AT_MS);

    // The local proof is a BETA license: it is capped by the beta deadline.
    assert.equal(isLocalProofExpired(VALID_BETA_PROOF, now, BETA_ACCESS_EXPIRES_AT_MS), true);

    // A stale beta grant is registered so the anti-tamper gate has a record,
    // but its own expiry is in the past.
    registerOfflineSignedGrant(
      VALID_BETA_PROOF.entitlementId,
      VALID_BETA_PROOF.validationSeal,
      VALID_BETA_PROOF.expiresAtIso,
    );

    const resolution = resolveSubscriptionBoot({
      localProof: VALID_BETA_PROOF,
      serverProbe: { outcome: 'skipped' },
      now,
      betaExpiryMs: BETA_ACCESS_EXPIRES_AT_MS,
    });

    assert.equal(resolution.status, 'expired');
    assert.equal(
      resolution.shouldPurgeVault,
      false,
      'an expired license must NEVER purge the downloaded lessons',
    );
    assert.equal(resolution.preserveLocalRights, true);

    // The paid units are locked again.
    assert.equal(isSubscriptionActive(resolution.state), false);
    assert.equal(isChapterUnlocked('u4', resolution.state), false);
    assert.equal(isChapterUnlocked('u5', resolution.state), false);

    // The 3 free units remain open.
    assert.deepEqual([...FREE_TIER_CHAPTER_IDS], ['u1', 'u2', 'u3']);
    for (const chapterId of FREE_TIER_CHAPTER_IDS) {
      assert.equal(
        isChapterUnlocked(chapterId, resolution.state),
        true,
        `${chapterId} must stay free`,
      );
    }

    // The local progress is intact.
    vault.applyBootResolution(resolution);
    assert.equal(vault.purged, false);
    assert.equal(vault.chapters.get('u1'), 42);
    assert.equal(vault.chapters.get('u2'), 17);
    assert.equal(vault.chapters.get('u3'), 5);
  });

  it('(c2) a distinct PAID annual license is NEVER capped by the beta access deadline', () => {
    const now = new Date(BETA_ACCESS_EXPIRES_AT_MS + 1_000);

    assert.equal(
      isLocalProofExpired(VALID_PAID_PROOF, now, BETA_ACCESS_EXPIRES_AT_MS),
      false,
      'a paid annual license must not expire because the beta window closed',
    );

    registerOfflineSignedGrant(
      VALID_PAID_PROOF.entitlementId,
      VALID_PAID_PROOF.validationSeal,
      VALID_PAID_PROOF.expiresAtIso,
    );

    const resolution = resolveSubscriptionBoot({
      localProof: VALID_PAID_PROOF,
      serverProbe: { outcome: 'skipped' },
      now,
      betaExpiryMs: BETA_ACCESS_EXPIRES_AT_MS,
    });

    assert.equal(resolution.status, 'active_offline');
    assert.equal(resolution.shouldPurgeVault, false);
    assert.equal(isSubscriptionActive(resolution.state), true);
  });

  it('only an explicitly confirmed revocation is allowed to purge the vault', () => {
    const vault = createFakeVault();
    const resolution = resolveSubscriptionBoot({
      localProof: VALID_PAID_PROOF,
      serverProbe: classifyServerRejectionReason('license_revoked'),
      now: new Date('2026-12-12T08:00:00Z'),
      betaExpiryMs: BETA_ACCESS_EXPIRES_AT_MS,
    });

    assert.equal(resolution.status, 'revoked');
    assert.equal(resolution.shouldPurgeVault, true);
    assert.equal(resolution.preserveLocalRights, false);

    vault.applyBootResolution(resolution);
    assert.equal(vault.purged, true);
    assert.equal(vault.chapters.size, 0);
  });

  it('the expiry family NEVER purges, even when the backend confirms the expiry', () => {
    for (const reason of EXPLICIT_EXPIRY_REASONS) {
      const vault = createFakeVault();
      const resolution = resolveSubscriptionBoot({
        localProof: null,
        serverProbe: classifyServerRejectionReason(reason),
        now: new Date('2026-12-12T08:00:00Z'),
        betaExpiryMs: BETA_ACCESS_EXPIRES_AT_MS,
      });

      assert.equal(resolution.status, 'expired', `reason: ${reason}`);
      assert.equal(resolution.shouldPurgeVault, false, `reason: ${reason}`);
      vault.applyBootResolution(resolution);
      assert.equal(vault.purged, false, `reason: ${reason}`);
    }
  });

  it('the revocation family is the ONLY purge-triggering family', () => {
    for (const reason of EXPLICIT_REVOCATION_REASONS) {
      const vault = createFakeVault();
      const resolution = resolveSubscriptionBoot({
        localProof: null,
        serverProbe: classifyServerRejectionReason(reason),
        now: new Date('2026-12-12T08:00:00Z'),
        betaExpiryMs: BETA_ACCESS_EXPIRES_AT_MS,
      });

      assert.equal(resolution.status, 'revoked', `reason: ${reason}`);
      assert.equal(resolution.shouldPurgeVault, true, `reason: ${reason}`);

      vault.applyBootResolution(resolution);
      assert.equal(vault.purged, true, `reason: ${reason}`);
    }
  });

  it('every boot status exposes a non-empty Arabic student-facing message', () => {
    const statuses: SubscriptionBootStatus[] = [
      'hydrating',
      'active_online',
      'active_offline',
      'network_unavailable',
      'expired',
      'revoked',
      'access_denied',
      'free',
    ];

    for (const status of statuses) {
      const message = BOOT_STATUS_MESSAGES_AR[status];
      assert.equal(typeof message, 'string');
      assert.ok(message.trim().length > 0, `status ${status} must have a message`);
    }
  });

  it('the default state is never active (anti-tamper) and the free units stay open', () => {
    const state = createDefaultSubscriptionState();
    assert.equal(isSubscriptionActive(state), false);
    for (const chapterId of FREE_TIER_CHAPTER_IDS) {
      assert.equal(isChapterUnlocked(chapterId, state), true);
    }
  });

  it('the beta access deadline constant is the documented one', () => {
    assert.equal(BETA_ACCESS_EXPIRES_AT_ISO, '2027-01-31T23:59:59Z');
    assert.equal(BETA_ACCESS_EXPIRES_AT_MS, Date.parse(BETA_ACCESS_EXPIRES_AT_ISO));
  });
});
