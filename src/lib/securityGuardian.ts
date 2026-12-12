// src/lib/securityGuardian.ts
// Security Guardian wrapper around sensitive App.tsx state-mutating actions
// (e.g., handleActivateSubscription, handleSetManualCurrentDay, paid Majal 2/3 transitions).
// Strictly verifies the user's server-issued session token (and paid entitlement token when
// applicable) against the backend before allowing any sensitive state update. Fails closed.

import type { DomainId, ProgramChapterId } from '../data/nationalProgramData';
import {
  clearInMemoryEntitlementToken,
  getClientDeviceId,
  getInMemoryEntitlementToken,
  hasInMemoryStudentSessionToken,
  initServerSession,
  verifyServerSession,
} from './entitlementClient';
import {
  validateSubscriptionTokenOnServer,
  type SubscriptionState,
} from './subscriptionEngine';

export type GuardianPolicy = 'require_valid_session' | 'require_paid_entitlement';

export interface GuardianViolation {
  actionName: string;
  policy: GuardianPolicy;
  reason: string;
  entitlementRevoked: boolean;
}

export interface GuardianExecutionResult<TResult = void> {
  allowed: boolean;
  result?: TResult;
  reason?: string;
  entitlementRevoked?: boolean;
  verifiedSubscription?: SubscriptionState;
}

export interface GuardianActionOptions {
  actionName: string;
  policy: GuardianPolicy;
  targetDomainId?: DomainId;
  targetChapterId?: ProgramChapterId;
  /**
   * When policy is 'require_valid_session', if the client currently believes it holds
   * an active paid subscription, the guardian also re-verifies the paid entitlement token
   * against the server so revoked/expired licenses are caught immediately.
   */
  hasActiveSubscription?: () => boolean;
  onViolation?: (violation: GuardianViolation) => void;
}

export interface GuardianServerVerifierDeps {
  hasSessionToken: () => boolean;
  initSession: () => Promise<{ ok: boolean; error?: string }>;
  verifySession: () => Promise<{
    valid: boolean;
    reason?: string;
    statusCode?: number;
  }>;
  verifyEntitlement: (input?: {
    targetDomainId?: DomainId;
    targetChapterId?: ProgramChapterId;
  }) => Promise<{
    valid: boolean;
    reason?: string;
    state?: SubscriptionState;
  }>;
  onClearEntitlementToken?: () => void;
}

export interface SecurityGuardian {
  verify: (options: GuardianActionOptions) => Promise<GuardianExecutionResult<undefined>>;
  wrap: <TArgs extends unknown[], TResult>(
    options: GuardianActionOptions,
    action: (...args: TArgs) => TResult | Promise<TResult>,
  ) => (...args: TArgs) => Promise<GuardianExecutionResult<TResult>>;
  resetBootstrapState: () => void;
}

const REVOKED_OR_EXPIRED_REASONS = new Set([
  'session_expired',
  'session_revoked',
  'session_device_mismatch',
  'invalid_session_signature',
]);

/**
 * VAGUE 3 (OFF-01): a network outage MUST NOT escalate to a revocation.
 *
 * When the backend is unreachable or times out, the action fails closed (it is
 * NOT allowed) but the in-memory entitlement token is KEPT and the violation is
 * reported with `entitlementRevoked = false`, so the encrypted lesson vault is
 * never destroyed because of a network glitch.
 */
const NETWORK_FAILURE_REASONS = new Set([
  'network_error',
  'network_unavailable',
  'request_timeout',
  'network_validation_failed',
  'entitlement_verification_error',
  'fetch_unavailable',
]);

export function isGuardianNetworkFailureReason(
  reason: string | undefined | null,
): boolean {
  if (!reason) return false;
  return NETWORK_FAILURE_REASONS.has(reason);
}

export function createSecurityGuardian(deps: GuardianServerVerifierDeps): SecurityGuardian {
  // Tracks whether a session was already established (or rejected as revoked/expired)
  // so a revoked/expired session is NEVER silently re-initialized to bypass enforcement.
  let sessionBootstrappedOnce = false;
  let sessionRevokedOrExpired = false;

  const verify = async (
    options: GuardianActionOptions,
  ): Promise<GuardianExecutionResult<undefined>> => {
    const fail = (reason: string, entitlementRevoked = false): GuardianExecutionResult<undefined> => {
      options.onViolation?.({
        actionName: options.actionName,
        policy: options.policy,
        reason,
        entitlementRevoked,
      });
      return {
        allowed: false,
        reason,
        entitlementRevoked,
      };
    };

    if (options.policy === 'require_paid_entitlement') {
      try {
        const verdict = await deps.verifyEntitlement({
          targetDomainId: options.targetDomainId ?? 'd2',
          targetChapterId: options.targetChapterId,
        });
        if (!verdict.valid) {
          const reason = verdict.reason ?? 'entitlement_invalid';
          // NETWORK FAILURE: fail closed but NEVER clear the token and NEVER
          // report a revocation — the student keeps the vault and the rights.
          if (isGuardianNetworkFailureReason(reason)) {
            return fail(reason, false);
          }
          deps.onClearEntitlementToken?.();
          return fail(reason, true);
        }
        return {
          allowed: true,
          verifiedSubscription: verdict.state,
        };
      } catch {
        return fail('entitlement_verification_error', false);
      }
    }

    // Policy: 'require_valid_session'
    try {
      // Allow one-time initial bootstrap only if no session has ever been obtained yet
      // and the session has not been flagged as revoked/expired.
      if (!deps.hasSessionToken()) {
        if (sessionRevokedOrExpired || sessionBootstrappedOnce) {
          return fail('session_missing_or_revoked', false);
        }
        const booted = await deps.initSession();
        if (!booted.ok || !deps.hasSessionToken()) {
          return fail('session_init_failed', false);
        }
        sessionBootstrappedOnce = true;
      } else {
        sessionBootstrappedOnce = true;
      }

      const sessionCheck = await deps.verifySession();
      if (!sessionCheck.valid) {
        const reason = sessionCheck.reason ?? 'session_invalid';
        if (
          REVOKED_OR_EXPIRED_REASONS.has(reason) ||
          sessionCheck.statusCode === 401 ||
          sessionCheck.statusCode === 403
        ) {
          sessionRevokedOrExpired = true;
        }
        return fail(reason, false);
      }

      // If the client claims an active subscription, verify it hasn't been revoked server-side
      if (options.hasActiveSubscription?.()) {
        const entCheck = await deps.verifyEntitlement({
          targetDomainId: options.targetDomainId ?? 'd2',
          targetChapterId: options.targetChapterId,
        });
        if (!entCheck.valid) {
          const reason = entCheck.reason ?? 'entitlement_revoked';
          // Same rule as the paid-entitlement policy: a network outage fails
          // closed WITHOUT clearing the token and WITHOUT a revocation.
          if (isGuardianNetworkFailureReason(reason)) {
            return fail(reason, false);
          }
          deps.onClearEntitlementToken?.();
          return fail(reason, true);
        }
        return {
          allowed: true,
          verifiedSubscription: entCheck.state,
        };
      }

      return { allowed: true };
    } catch {
      return fail('session_verification_error', false);
    }
  };

  const wrap = <TArgs extends unknown[], TResult>(
    options: GuardianActionOptions,
    action: (...args: TArgs) => TResult | Promise<TResult>,
  ): ((...args: TArgs) => Promise<GuardianExecutionResult<TResult>>) => {
    return async (...args: TArgs): Promise<GuardianExecutionResult<TResult>> => {
      const check = await verify(options);
      if (!check.allowed) {
        return {
          allowed: false,
          reason: check.reason,
          entitlementRevoked: check.entitlementRevoked,
        };
      }
      const result = await action(...args);
      return {
        allowed: true,
        result,
        verifiedSubscription: check.verifiedSubscription,
      };
    };
  };

  const resetBootstrapState = () => {
    sessionBootstrappedOnce = false;
    sessionRevokedOrExpired = false;
  };

  return {
    verify,
    wrap,
    resetBootstrapState,
  };
}

export const defaultSecurityGuardian: SecurityGuardian = createSecurityGuardian({
  hasSessionToken: () => hasInMemoryStudentSessionToken(),
  initSession: () => initServerSession(),
  verifySession: () => verifyServerSession(),
  verifyEntitlement: async (input) => {
    const verdict = await validateSubscriptionTokenOnServer({
      token: getInMemoryEntitlementToken(),
      deviceId: getClientDeviceId(),
      targetDomainId: input?.targetDomainId ?? 'd2',
      targetChapterId: input?.targetChapterId,
      // VAGUE 3 (OFF-01): a transient network error must NOT destroy the
      // already validated in-memory grants.
      preserveOfflineGrantsOnNetworkError: true,
    });
    return {
      valid: verdict.valid,
      reason: verdict.reason,
      state: verdict.state,
    };
  },
  onClearEntitlementToken: () => clearInMemoryEntitlementToken(),
});

export function formatGuardianViolationAr(violation: GuardianViolation): {
  label: string;
  message: string;
} {
  if (violation.entitlementRevoked) {
    return {
      label: 'الحارس الأمني · تحقق الاشتراك',
      message:
        'تعذّر التحقق من صلاحية اشتراكك لدى الخادم (منتهي أو ملغى). تم إيقاف التعديل وإعادة قفل المجالات المحمية.',
    };
  }
  if (
    isGuardianNetworkFailureReason(violation.reason) ||
    violation.reason === 'network_error' ||
    violation.reason.endsWith('_error')
  ) {
    return {
      label: 'الحارس الأمني · تعذّر التحقق',
      message:
        'تعذّر الاتصال بخادم التحقق الأمني لتأكيد جلستك. لم يتم حفظ التعديل حمايةً لبياناتك، وبقيت دروسك المنزّلة كما هي.',
    };
  }
  return {
    label: 'الحارس الأمني · انتهاء الجلسة',
    message:
      'انتهت جلستك الأمنية أو تم إلغاؤها من الخادم، لذا تم حظر التعديل. أعد تحميل الصفحة لبدء جلسة جديدة موثّقة.',
  };
}
