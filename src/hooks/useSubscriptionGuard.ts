// src/hooks/useSubscriptionGuard.ts
// Encapsulates annual subscription persistence, server-verified SecurityGuardian
// enforcement, Settings/Reminder modal state, and entitlement revocation handling.

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ProgramChapterId } from '../data/nationalProgramData';
import type { SettingsModalInitialView } from '../components/SubscriptionSettingsModal';
import {
  cancelAnnualSubscription,
  isSubscriptionActive,
  loadSubscriptionState,
  saveSubscriptionState,
  type SubscriptionState,
} from '../lib/subscriptionEngine';
import { clearInMemoryEntitlementToken } from '../lib/entitlementClient';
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

export function useSubscriptionGuard({
  onShowFloatingBubble,
  onEntitlementDropped,
}: UseSubscriptionGuardOptions) {
  const [subscriptionState, setSubscriptionState] = useState<SubscriptionState>(
    () => loadSubscriptionState(),
  );
  const subscriptionStateRef = useRef<SubscriptionState>(subscriptionState);
  subscriptionStateRef.current = subscriptionState;

  const [settingsModal, setSettingsModal] = useState<SettingsModalState>({
    isOpen: false,
    initialView: 'overview',
    requestedChapterId: null,
  });

  const onEntitlementDroppedRef = useRef(onEntitlementDropped);
  onEntitlementDroppedRef.current = onEntitlementDropped;

  useEffect(() => {
    saveSubscriptionState(subscriptionState);
    if (!isSubscriptionActive(subscriptionState)) {
      onEntitlementDroppedRef.current?.(subscriptionState);
    }
  }, [subscriptionState]);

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

  const handleCancelSubscription = useCallback(() => {
    clearInMemoryEntitlementToken();
    wipeAllEncryptionKeys({ purgeSessionVaultKeys: true });
    const reset = cancelAnnualSubscription();
    setSubscriptionState(reset);
    saveSubscriptionState(reset);
    onEntitlementDroppedRef.current?.(reset);
  }, []);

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
      if (violation.entitlementRevoked) {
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

  const handleActivateSubscription = useCallback(
    (next: SubscriptionState) => {
      const guardedActivate = defaultSecurityGuardian.wrap(
        {
          actionName: 'handleActivateSubscription',
          policy: 'require_paid_entitlement',
          targetDomainId: 'd2',
          onViolation: handleGuardianViolation,
        },
        (verifiedNext: SubscriptionState) => {
          setSubscriptionState(verifiedNext);
          saveSubscriptionState(verifiedNext);
          onShowFloatingBubble({
            isTrap: false,
            label: 'تم تفعيل الاشتراك السنوي',
            message:
              'مبروك يا بطل! تم تفعيل اشتراكك السنوي وفتح المجال 2 (التحولات الطاقوية) والمجال 3 (التكتونية العامة) وجميع الوحدات الـ 11 بنجاح!',
          });
        },
      );
      void guardedActivate(next);
    },
    [handleGuardianViolation, onShowFloatingBubble],
  );

  return {
    subscriptionState,
    subscriptionStateRef,
    subscriptionActive: isSubscriptionActive(subscriptionState),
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
