// src/lib/subscriptionBootMachine.ts
// Pure boot/access state machine for the offline-first APK runtime (Vague 3 / OFF-01).
//
// WHY THIS FILE EXISTS
// A student holding a valid device-bound license MUST NEVER lose the encrypted
// IndexedDB lesson vault because of a network outage, an HTTP timeout, or a cold
// boot in airplane mode. Every decision that can touch the vault therefore goes
// through ONE pure, unit-testable resolver instead of being scattered across
// React effects, network helpers and UI components.
//
// STATUS CONTRACT
//   hydrating           -> restoration in progress, no entitlement decision taken yet
//   active_online       -> entitlement confirmed by the backend
//   active_offline      -> entitlement proven locally (Ed25519 signed device license)
//   network_unavailable -> backend unreachable / timed out (all local rights preserved)
//   expired             -> the proof's own expiry date has passed (vault preserved)
//   revoked             -> explicit backend-confirmed revocation (ONLY purge trigger)
//   free                -> no entitlement at all (free tier units 1..3 stay open)
//
// PURGE POLICY
// `shouldPurgeVault` is TRUE for `revoked` ONLY. It is NEVER true for
// `hydrating`, `network_unavailable`, `expired`, `free`, or any active state.

import {
  ANNUAL_PLAN_PRICE_DZD,
  createDefaultSubscriptionState,
  type SubscriptionState,
} from './subscriptionEngine';

export type SubscriptionBootStatus =
  | 'hydrating'
  | 'active_online'
  | 'active_offline'
  | 'network_unavailable'
  | 'expired'
  | 'revoked'
  | 'access_denied'
  | 'free';

export interface LocalSignedLicenseProof {
  /** Device-bound license id carried by the Ed25519 signed offline certificate. */
  entitlementId: string;
  /** Local proof seal derived from the verified public key fingerprint. */
  validationSeal: string;
  /** Explicit ISO expiry carried by the signed payload. */
  expiresAtIso: string;
  /** True for a beta license (capped by the beta access deadline). */
  isBeta: boolean;
}

export type ServerEntitlementProbe =
  | { outcome: 'valid'; state: SubscriptionState }
  | { outcome: 'revoked'; reason?: string }
  | { outcome: 'expired'; reason?: string }
  | { outcome: 'network_unavailable'; reason?: string }
  | { outcome: 'access_denied'; reason?: string }
  | { outcome: 'skipped' };

export interface BootResolution {
  status: SubscriptionBootStatus;
  state: SubscriptionState;
  /** TRUE only for an explicit, backend-confirmed revocation. */
  shouldPurgeVault: boolean;
  /** TRUE when local rights (vault, progress, settings) MUST be preserved. */
  preserveLocalRights: boolean;
  reason?: string;
  messageAr: string;
}

/** Human readable Arabic copy for every boot status (no Latin/foreign words). */
export const BOOT_STATUS_MESSAGES_AR: Readonly<
  Record<SubscriptionBootStatus, string>
> = {
  hydrating: 'جارٍ استعادة حالة الاشتراك على هذا الجهاز…',
  active_online: 'تم التحقق من اشتراكك عبر الخادم — كل الوحدات مفتوحة.',
  active_offline:
    'رخصة هذا الجهاز سارية — يعمل التطبيق بدون إنترنت باستعمال الدروس المنزّلة.',
  network_unavailable:
    'تعذّر الاتصال بالخادم — تم الاحتفاظ باشتراكك والدروس المنزّلة، وأعد المحاولة عند عودة الشبكة.',
  expired:
    'انتهت صلاحية الاشتراك — تم قفل الوحدات المدفوعة. الوحدات 1 إلى 3 مجانية دائماً.',
  revoked: 'تم إلغاء اشتراكك من الخادم. تم حذف الدروس المدفوعة المنزّلة.',
  access_denied:
    'تعذّر تأكيد صلاحية الوصول على هذا الجهاز — تم الاحتفاظ بالدروس المنزّلة.',
  free: 'النسخة المجانية — الوحدات 1 إلى 3 متاحة دائماً.',
};

/**
 * Reasons that mean the BACKEND EXPLICITLY CONFIRMED A REVOCATION.
 * This is the ONLY family of reasons allowed to wipe the encrypted vault.
 */
export const EXPLICIT_REVOCATION_REASONS: ReadonlySet<string> = new Set([
  'license_revoked',
  'license_revoked_or_inactive',
  'session_revoked',
]);

/** Reasons that mean the access simply ENDED because of a date. Never a purge. */
export const EXPLICIT_EXPIRY_REASONS: ReadonlySet<string> = new Set([
  'season_expired',
  'token_expired',
  'license_expired',
  'offline_license_expired',
  'beta_license_expired',
  'session_expired',
]);

/** Reasons that mean the backend was unreachable or timed out. Never a purge. */
export const NETWORK_FAILURE_REASONS: ReadonlySet<string> = new Set([
  'network_error',
  'network_unavailable',
  'request_timeout',
  'network_validation_failed',
  'entitlement_verification_error',
  'fetch_unavailable',
]);

/**
 * Classifies a backend rejection reason into a boot probe outcome.
 * Anything unknown is treated as `access_denied` (fail closed, keep the vault)
 * rather than as a revocation, so a new server reason can never silently
 * destroy a student's downloaded lessons.
 */
export function classifyServerRejectionReason(
  reason: string | undefined | null,
): ServerEntitlementProbe {
  const normalized = (reason ?? '').trim().toLowerCase();
  if (EXPLICIT_REVOCATION_REASONS.has(normalized)) {
    return { outcome: 'revoked', reason: normalized };
  }
  if (EXPLICIT_EXPIRY_REASONS.has(normalized)) {
    return { outcome: 'expired', reason: normalized };
  }
  if (NETWORK_FAILURE_REASONS.has(normalized)) {
    return { outcome: 'network_unavailable', reason: normalized };
  }
  return { outcome: 'access_denied', reason: normalized || 'access_denied' };
}

/**
 * Checks the local proof against its OWN explicit expiry.
 * A beta license is additionally capped by the beta access deadline, while a
 * distinct paid annual license is NEVER capped by the beta deadline.
 */
export function isLocalProofExpired(
  proof: LocalSignedLicenseProof,
  now: Date = new Date(),
  betaExpiryMs: number = Number.POSITIVE_INFINITY,
): boolean {
  const expiresMs = Date.parse(proof.expiresAtIso);
  if (!Number.isFinite(expiresMs)) return true;
  const ceilingMs = proof.isBeta
    ? Math.min(expiresMs, betaExpiryMs)
    : expiresMs;
  return now.getTime() > ceilingMs;
}

/**
 * Builds the in-memory entitlement state backed by a locally verified
 * (Ed25519, device-bound) signed APK license. `serverVerified` stays FALSE on
 * purpose: this path is NOT a backend validation and must never be mistaken
 * for one. The separate `offlineProof` flag selects the local grant registry.
 */
export function buildOfflineSubscriptionState(
  proof: LocalSignedLicenseProof,
): SubscriptionState {
  return {
    status: 'active',
    planId: 'annual_bac_svt',
    priceDzd: ANNUAL_PLAN_PRICE_DZD,
    activatedAtIso: null,
    expiresAtIso: proof.expiresAtIso,
    paymentMethod: null,
    transactionRef: null,
    payerLabel: null,
    serverVerified: false,
    offlineProof: true,
    entitlementId: proof.entitlementId,
    validationSeal: proof.validationSeal,
    lastServerValidatedAtIso: null,
    devicesUsed: 1,
    maxDevices: 1,
  };
}

/**
 * Derives the local proof seal from the verified APK license snapshot.
 * The seal is only ever produced AFTER a successful Ed25519 + device check,
 * so it cannot be forged from localStorage/DevTools.
 */
export function buildLocalProofFromApkSnapshot(
  snapshot: {
    publicKeyFingerprint: string;
    sqlCipherKeyId: string;
    expiresAtIso: string;
    isBeta?: boolean;
  },
  entitlementId: string,
): LocalSignedLicenseProof {
  return {
    entitlementId,
    validationSeal: `offline:${snapshot.publicKeyFingerprint}:${snapshot.sqlCipherKeyId}`,
    expiresAtIso: snapshot.expiresAtIso,
    isBeta: Boolean(snapshot.isBeta),
  };
}

/**
 * THE single decision point of the boot sequence.
 *
 * Priority order (highest first):
 *   1. explicit backend revocation -> `revoked`   (the ONLY purge trigger)
 *   2. backend-confirmed entitlement -> `active_online`
 *   3. backend-confirmed expiry     -> `expired`   (vault preserved)
 *   4. valid local signed proof      -> `active_offline` (honored with no network)
 *   5. local proof past its expiry    -> `expired`   (vault preserved)
 *   6. backend unreachable           -> `network_unavailable` (vault preserved)
 *   7. backend refused without proof -> `access_denied` (vault preserved)
 *   8. nothing at all                -> `free`
 */
export function resolveSubscriptionBoot(input: {
  localProof: LocalSignedLicenseProof | null;
  serverProbe: ServerEntitlementProbe;
  now?: Date;
  betaExpiryMs?: number;
}): BootResolution {
  const now = input.now ?? new Date();
  const betaExpiryMs = input.betaExpiryMs ?? Number.POSITIVE_INFINITY;

  // 1) An explicit, backend-confirmed revocation ALWAYS wins: it is the only
  //    situation in which the encrypted vault may be wiped.
  if (input.serverProbe.outcome === 'revoked') {
    return {
      status: 'revoked',
      state: createDefaultSubscriptionState(),
      shouldPurgeVault: true,
      preserveLocalRights: false,
      reason: input.serverProbe.reason ?? 'entitlement_revoked',
      messageAr: BOOT_STATUS_MESSAGES_AR.revoked,
    };
  }

  // 2) A backend-confirmed live entitlement wins over any local proof.
  if (input.serverProbe.outcome === 'valid') {
    return {
      status: 'active_online',
      state: input.serverProbe.state,
      shouldPurgeVault: false,
      preserveLocalRights: true,
      messageAr: BOOT_STATUS_MESSAGES_AR.active_online,
    };
  }

  // 3) The backend confirmed the access simply ENDED because of a date.
  if (input.serverProbe.outcome === 'expired') {
    return {
      status: 'expired',
      state: createDefaultSubscriptionState(),
      shouldPurgeVault: false,
      preserveLocalRights: true,
      reason: input.serverProbe.reason ?? 'license_expired',
      messageAr: BOOT_STATUS_MESSAGES_AR.expired,
    };
  }

  // 4) Local, cryptographically proven entitlement: honored even with no network.
  if (input.localProof) {
    if (isLocalProofExpired(input.localProof, now, betaExpiryMs)) {
      return {
        status: 'expired',
        state: createDefaultSubscriptionState(),
        shouldPurgeVault: false,
        preserveLocalRights: true,
        reason: 'license_expired',
        messageAr: BOOT_STATUS_MESSAGES_AR.expired,
      };
    }
    return {
      status: 'active_offline',
      state: buildOfflineSubscriptionState(input.localProof),
      shouldPurgeVault: false,
      preserveLocalRights: true,
      messageAr: BOOT_STATUS_MESSAGES_AR.active_offline,
    };
  }

  // 5) Backend unreachable: keep every local right, never purge.
  if (input.serverProbe.outcome === 'network_unavailable') {
    return {
      status: 'network_unavailable',
      state: createDefaultSubscriptionState(),
      shouldPurgeVault: false,
      preserveLocalRights: true,
      reason: input.serverProbe.reason ?? 'network_error',
      messageAr: BOOT_STATUS_MESSAGES_AR.network_unavailable,
    };
  }

  // 6) The backend refused WITHOUT confirming a revocation: fail closed but
  //    keep every local right (the vault is never destroyed on a guess).
  if (input.serverProbe.outcome === 'access_denied') {
    return {
      status: 'access_denied',
      state: createDefaultSubscriptionState(),
      shouldPurgeVault: false,
      preserveLocalRights: true,
      reason: input.serverProbe.reason ?? 'access_denied',
      messageAr: BOOT_STATUS_MESSAGES_AR.access_denied,
    };
  }

  // 7) No entitlement at all: plain free tier, free units stay open.
  return {
    status: 'free',
    state: createDefaultSubscriptionState(),
    shouldPurgeVault: false,
    preserveLocalRights: true,
    messageAr: BOOT_STATUS_MESSAGES_AR.free,
  };
}
