// src/hooks/useSubscriptionGuard.ts
// Encapsulates annual subscription persistence, server-verified SecurityGuardian
// enforcement, Settings/Reminder modal state, and entitlement revocation handling.
//
// VAGUE 3 (OFF-01 / APK-01 / APK-02) — BOOT STATE MACHINE
// The subscription state is now driven by an explicit boot sequence:
//
//   hydrating -> active_online | active_offline | network_unavailable
//             | expired | revoked | free
//
// `onEntitlementDropped` (which wipes the encrypted IndexedDB lesson vault) is
// called ONLY for an explicit, backend-confirmed revocation, or for a voluntary
// logout. It is NEVER called during `hydrating`, on a network outage, or on a
// simple expiration, so a student in airplane mode never loses their vault.

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ProgramChapterId } from '../data/nationalProgramData';
import type { SettingsModalInitialView } from '../components/SubscriptionSettingsModal';
import {
  cancelAnnualSubscription,
  clearOfflineSignedGrants,
  isSubscriptionActive,
  loadSubscriptionState,
  registerOfflineSignedGrant,
  saveSubscriptionState,
  validateSubscriptionTokenOnServer,
  type SubscriptionState,
} from '../lib/subscriptionEngine';
import {
  resolveSubscriptionBoot,
  buildLocalProofFromApkSnapshot,
  classifyServerRejectionReason,
  type LocalSignedLicenseProof,
  type ServerEntitlementProbe,
  type SubscriptionBootStatus,
} from '../lib/subscriptionBootMachine';
import {
  BETA_ACCESS_EXPIRES_AT_MS,
  verifyActiveApkLicenseOnOpen,
} from '../lib/apkLicenseBridge';
import {
  clearInMemoryEntitlementToken,
  getInMemoryEntitlementToken,
} from '../lib/entitlementClient';
import { getClientDeviceId } from '../lib/entitlementClient';
import { wipeAllEncryptionKeys } from '../lib/webCryptoVault';
import {
  defaultSecurityGuardian,
  formatGuardianViolationAr,
  type GuardianViolation,
} from '../lib/securityGuardian';
import type { FloatingBubblePayload } from './useNotificationsAndReminders';

export interface SettingsModalState {
  isOpen: boolean;
  initialView: SettingsModalInitialView;
  requestedChapterId: ProgramChapterId | null;
}

interface UseSubscriptionGuardOptions {
  onShowFloatingBubble: (bubble: FloatingBubblePayload | null) => void;
  onEntitlementDropped?: (resetState: SubscriptionState) => void;
}

/** Machine-readable reasons that MUST NOT be treated as a revocation. */
const NETWORK_FAILURE_REASONS = new Set([
  'network_error',
  'network_unavailable',
  'request_timeout',
  'network_validation_failed',
  'entitlement_verification_error',
  'missing_token',
]);

export function isNetworkFailureReason(reason?: string | null): boolean {
  if (!reason) return false;
  return NETWORK_FAILURE_REASONS.has(reason);
}
export function useSubscriptionGuard({
  onShowFloatingBubble,
  onEntitlementDropped,
}: UseSubscriptionGuardOptions) {
  const [subscriptionState, setSubscriptionState] = useState<SubscriptionState>(
    () => loadSubscriptionState(),
  );
  const subscriptionStateRef = useRef<SubscriptionState>(subscriptionState);
  subscriptionStateRef.current = subscriptionState;

  /**
   * Explicit boot status. Starts as `hydrating` so that NO entitlement decision
   * (and therefore no vault purge) can happen before the local offline license
   * verification has completed.
   */
  const [bootStatus, setBootStatus] = useState<SubscriptionBootStatus>(
    'hydrating',
  );
  const [bootMessageAr, setBootMessageAr] = useState<string | null>(null);

  const [settingsModal, setSettingsModal] = useState<SettingsModalState>({
    isOpen: false,
    initialView: 'overview',
    requestedChapterId: null,
  });

  const onEntitlementDroppedRef = useRef(onEntitlementDropped);
  onEntitlementDroppedRef.current = onEntitlementDropped;

  /**
   * BOOT SEQUENCE — runs exactly once at React boot.
   *
   * 1. Verify the local Ed25519 signed, device-bound APK license (100% offline).
   * 2. Probe the backend for a live server-verified entitlement.
   * 3. Resolve the outcome through the pure `resolveSubscriptionBoot` machine.
   *
   * A network error NEVER downgrades to a revocation and NEVER purges the vault.
   */
  const bootSequenceRunRef = useRef(false);
  useEffect(() => {
    if (bootSequenceRunRef.current) return;
    bootSequenceRunRef.current = true;

    let cancelled = false;

    const runBootSequence = async () => {
      // --- 1. LOCAL, OFFLINE, CRYPTOGRAPHIC PROOF ---------------------------
      let localProof: LocalSignedLicenseProof | null = null;
      let localProofExpired = false;

      try {
        const local = await verifyActiveApkLicenseOnOpen();
        if (cancelled) return;

        if (
          local.valid &&
          local.apkSnapshot &&
          local.entitlementId &&
          local.expiresAtIso
        ) {
          localProof = buildLocalProofFromApkSnapshot(
            local.apkSnapshot,
            local.entitlementId,
          );
          registerOfflineSignedGrant(
            localProof.entitlementId,
            localProof.validationSeal,
            localProof.expiresAtIso,
          );
        } else if (
          local.code === 'BETA_LICENSE_EXPIRED' ||
          local.code === 'OFFLINE_LICENSE_EXPIRED'
        ) {
          localProofExpired = true;
        }
      } catch {
        // A local verification failure must never escalate to a revocation.
        localProof = null;
      }

      // --- 2. BACKEND PROBE (best effort, never blocks the boot) ----------
      let serverProbe: ServerEntitlementProbe = { outcome: 'skipped' };
      const token = getInMemoryEntitlementToken();
      if (token) {
        try {
          const verdict = await validateSubscriptionTokenOnServer({
            token,
            deviceId: getClientDeviceId(),
            targetDomainId: 'd2',
            preserveOfflineGrantsOnNetworkError: true,
          });
          if (cancelled) return;

          if (verdict.valid) {
            serverProbe = { outcome: 'valid', state: verdict.state };
          } else {
            // A rejection is classified strictly: only an EXPLICIT revocation
            // may ever purge the vault. Timeouts, network errors and unknown
            // refusals all preserve the student's local rights.
            serverProbe = classifyServerRejectionReason(verdict.reason);
          }
        } catch {
          if (cancelled) return;
          serverProbe = { outcome: 'network_unavailable', reason: 'network_error' };
        }
      }

      if (cancelled) return;

      // --- 3. PURE RESOLUTION ----------------------------------------------
      const resolution = resolveSubscriptionBoot({
        localProof,
        serverProbe,
        betaExpiryMs: BETA_ACCESS_EXPIRES_AT_MS,
      });

      // An expired local proof without any usable server verdict must land on
      // `expired`, never on a generic free/network state.
      const finalResolution =
        resolution.status === 'free' && localProofExpired
          ? {
              ...resolution,
              status: 'expired' as SubscriptionBootStatus,
              reason: 'license_expired',
              messageAr:
                'انتهت صلاحية الاشتراك — تم قفل الوحدات المدفوعة. الوحدات 1 إلى 3 مجانية دائماً.',
            }
          : resolution;

      setBootStatus(finalResolution.status);
      setBootMessageAr(finalResolution.messageAr);
      setSubscriptionState(finalResolution.state);
      saveSubscriptionState(finalResolution.state);

      // The vault is wiped ONLY on an explicit backend-confirmed revocation.
      if (finalResolution.shouldPurgeVault) {
        onEntitlementDroppedRef.current?.(finalResolution.state);
      }
    };

    void runBootSequence();
    return () => {
      cancelled = true;
    };
  }, []);

  /**
   * Persist the state, and notify the session ONLY when the entitlement was
   * explicitly revoked by the backend. `hydrating`, `network_unavailable`,
   * `expired` and `free` NEVER purge the encrypted vault.
   */
  useEffect(() => {
    saveSubscriptionState(subscriptionState);
    if (bootStatus === 'hydrating') return;
    if (bootStatus === 'revoked') {
      onEntitlementDroppedRef.current?.(subscriptionState);
    }
  }, [subscriptionState, bootStatus]);

  const handleOpenSettings = useCallback(() => {
    onShowFloatingBubble(null);
    setSettingsModal({
      isOpen: true,
      initialView: 'overview',
      requestedChapterId: null,
    });
  }, [onShowFloatingBubble]);

  const handleOpenReminderSettings = useCallback(() => {
    onShowFloatingBubble(null);
    setSettingsModal({
      isOpen: true,
      initialView: 'reminders',
      requestedChapterId: null,
    });
  }, [onShowFloatingBubble]);

  const handleRequestUnlockChapter = useCallback(
    (chapterId: ProgramChapterId) => {
      onShowFloatingBubble(null);
      setSettingsModal({
        isOpen: true,
        initialView: 'overview',
        requestedChapterId: chapterId,
      });
    },
    [onShowFloatingBubble],
  );

  const handleCloseSettings = useCallback(() => {
    setSettingsModal((prev) => ({
      ...prev,
      isOpen: false,
      requestedChapterId: null,
    }));
  }, []);

  /** Voluntary logout: the ONLY user-initiated path that wipes the vault. */
  const handleCancelSubscription = useCallback(() => {
    clearInMemoryEntitlementToken();
    clearOfflineSignedGrants();
    wipeAllEncryptionKeys({ purgeSessionVaultKeys: true });
    const reset = cancelAnnualSubscription();
    setBootStatus('free');
    setSubscriptionState(reset);
    saveSubscriptionState(reset);
    onEntitlementDroppedRef.current?.(reset);
  }, []);

  /**
   * Called when the backend explicitly invalidated the entitlement.
   * The network-failure case is filtered upstream so it can never reach here.
   */
  const handleSubscriptionInvalidated = useCallback(() => {
    handleCancelSubscription();
    onShowFloatingBubble({
      isTrap: true,
      label: 'تم التحقق من صلاحية الاشتراك',
      message:
        'انتهت جلسة الاشتراك أو تم إلغاؤها من الخادم. يمكنك إعادة إدخال رمز التفعيل الرسمي من نافذة الاشتراك.',
    });
  }, [handleCancelSubscription, onShowFloatingBubble]);

  const handleGuardianViolation = useCallback(
    (violation: GuardianViolation) => {
      // A network outage is NOT a revocation: keep the entitlement, just report.
      if (violation.entitlementRevoked && !isNetworkFailureReason(violation.reason)) {
        handleSubscriptionInvalidated();
        return;
      }
      const alertCopy = formatGuardianViolationAr(violation);
      onShowFloatingBubble({
        isTrap: true,
        label: alertCopy.label,
        message: alertCopy.message,
      });
    },
    [handleSubscriptionInvalidated, onShowFloatingBubble],
  );

  /**
   * Activates a subscription ONLY after the SecurityGuardian has validated the
   * entitlement against the backend.
   *
   * VAGUE 3 (PAY-02): the returned promise resolves to `true` ONLY when the
   * activation was REALLY confirmed by the server. The payment modal uses it
   * to hold the "جارٍ التحقق والتفعيل…" state and to NEVER display a success
   * receipt before a real confirmation.
   */
  const handleActivateSubscription = useCallback(
    (next: SubscriptionState): Promise<boolean> => {
      const guardedActivate = defaultSecurityGuardian.wrap(
        {
          actionName: 'handleActivateSubscription',
          policy: 'require_paid_entitlement',
          targetDomainId: 'd2',
          onViolation: handleGuardianViolation,
        },
        (verifiedNext: SubscriptionState) => {
          setBootStatus('active_online');
          setSubscriptionState(verifiedNext);
          saveSubscriptionState(verifiedNext);
          onShowFloatingBubble({
            isTrap: false,
            label: 'تم تفعيل الاشتراك السنوي',
            message:
              'مبروك يا بطل! تم تفعيل اشتراكك السنوي وفتح الوحدة 4 (المناعة) والوحدة 5 (الاتصال العصبي) والمجال 2 (التحولات الطاقوية) والمجال 3 (التكتونية العامة) وجميع الوحدات الـ 11 بنجاح!',
          });
        },
      );
      return guardedActivate(next).then((result) => result.allowed === true);
    },
    [handleGuardianViolation, onShowFloatingBubble],
  );

  return {
    subscriptionState,
    subscriptionStateRef,
    subscriptionActive: isSubscriptionActive(subscriptionState),
    /** Explicit boot/offline status exposed to every screen. */
    bootStatus,
    bootMessageAr,
    settingsModal,
    handleOpenSettings,
    handleOpenReminderSettings,
    handleRequestUnlockChapter,
    handleCloseSettings,
    handleActivateSubscription,
    handleCancelSubscription,
    handleSubscriptionInvalidated,
    handleGuardianViolation,
  };
}
