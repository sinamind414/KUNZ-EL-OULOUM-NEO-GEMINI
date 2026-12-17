// src/components/SubscriptionSettingsModal.tsx
// Annual Subscription Settings & Simulated In-App Algerian Payment Gateway
// (BaridiMob, Edahabia, CCP) with live Unit 1 / 2 / 3 lock/unlock management.

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BellRing,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Eye,
  EyeOff,
  HardDrive,
  Info,
  KeyRound,
  Loader2,
  Lock,
  LockOpen,
  LogOut,
  ReceiptText,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Users,
  X,
} from 'lucide-react';
import { DailyReminderSettingsPanel } from './DailyReminderSettingsPanel';
import { AdminSecurityPanel } from './AdminSecurityPanel';
import { OfflineStorageManagerPanel } from './OfflineStorageManagerPanel';
import { ParentsWhatsappPitchCard } from './ParentsWhatsappPitchCard';
import { useAppSession } from '../context/AppSessionContext';
import { wipeLayer1PremiumCorePack } from '../lib/contentStorageAdapter';
import {
  computeSmartReminderRecommendation,
  getEffectiveNotificationTime,
  loadActivityPaceSamples,
  type DailyNotificationPreference,
} from '../lib/dailyNotificationScheduler';
import {
  DOMAIN_MAP,
  PROGRAM_CHAPTERS,
  getProgramChapter,
  type DomainId,
  type ProgramChapterId,
} from '../data/nationalProgramData';
import {
  ANNUAL_PLAN_PRICE_DZD,
  ENABLE_TRIO_OFFER_IN_BETA,
  FREE_TIER_CHAPTER_IDS,
  PAYMENT_METHODS,
  PAYMENT_METHOD_MAP,
  SUBSCRIPTION_OFFERS,
  buildTrioShareInviteTextAr,
  createEmptyPaymentFields,
  formatArabicShortDate,
  formatDzd,
  getBacSeasonExpiryLabelAr,
  getSeasonalPlanLabelAr,
  getDomainsAccessList,
  getProgramUnlockSummary,
  getSubscriptionOffer,
  isSubscriptionActive,
  validatePaymentInput,
  type PaymentFormFields,
  type PaymentMethodId,
  type SubscriptionOfferId,
  type SubscriptionState,
} from '../lib/subscriptionEngine';
import {
  checkPendingPaymentOnServer,
  performSecureLogout,
  submitPaymentVerificationToServer,
} from '../lib/entitlementClient';
import {
  clearPersistedPendingTicket,
  loadPersistedPendingTicketAsync,
  savePersistedPendingTicket,
  savePersistedPendingTicketAsync,
  type PendingTicketStatus,
} from '../lib/pendingTicketStore';
import {
  activateApkLicenseOnServer,
  clearApkBridgeMemoryState,
  fetchApkSecurityConfig,
  getActiveApkLicenseSnapshot,
  transferApkLicenseOnServer,
  type ActiveApkLicenseSnapshot,
  type ApkSecurityPublicConfig,
} from '../lib/apkLicenseBridge';
import {
  getActiveEncryptionKeyStatus,
  type EncryptionKeyStatus,
} from '../lib/webCryptoVault';
import {
  createSafePaymentPayloadForTransmission,
  maskCardNumberOrLast4,
  maskCcpAccount,
  maskCcpKey,
  maskPayerLabelForDisplay,
  maskPaymentFieldValue,
  maskPhoneNumber,
  maskRipNumber,
  maskTransactionRef,
  purgeUnsafePaymentDataFromStorage,
  sanitizePaymentFieldInput,
} from '../lib/sensitivePaymentMasker';

export type SettingsModalInitialView =
  | 'overview'
  | 'storage'
  | 'payment'
  | 'reminders'
  | 'admin';

interface SubscriptionSettingsModalProps {
  isOpen: boolean;
  initialView?: SettingsModalInitialView;
  requestedChapterId?: ProgramChapterId | null;
  subscription: SubscriptionState;
  dailyNotificationPref: DailyNotificationPreference;
  lastActiveDate: string | null;
  currentDay: number;
  dayTitleAr: string;
  streakDays: number;
  completedDaysCount?: number;
  onUpdateDailyNotificationPref: (next: DailyNotificationPreference) => void;
  onStartDaily3MinReview: () => void;
  onFallbackInAppReminder?: (message: string) => void;
  /**
   * VAGUE 3 (PAY-02): resolves to `true` ONLY when the activation was REALLY
   * confirmed by the backend. The modal holds the "جارٍ التحقق والتفعيل…"
   * state until this promise settles, and NEVER shows a success receipt
   * before a real confirmation.
   */
  onActivateSubscription: (
    next: SubscriptionState,
  ) => void | Promise<boolean>;
  onCancelSubscription: () => void;
  onOpenUnlockedChapter: (domainId: DomainId, chapterId: ProgramChapterId) => void;
  onClose: () => void;
}

type ModalScreen = 'overview' | 'storage' | 'payment' | 'receipt' | 'reminders' | 'admin';

/**
 * VAGUE 3 (PAY-02) — the in-memory view of a pending payment ticket.
 *
 * Only the opaque server identifiers (`requestId` / `claimSecret`) are durable.
 * The masked payer label and the payment method are memory-only conveniences.
 */
interface ModalPendingTicket {
  requestId: string;
  claimSecret: string;
  submittedAtIso: string;
  requestedChapterId: ProgramChapterId | null;
  status: PendingTicketStatus;
  payerLabel?: string;
  method?: PaymentMethodId;
}

const METHOD_ICON: Record<PaymentMethodId, typeof Smartphone> = {
  baridimob: Smartphone,
  edahabia: CreditCard,
  ccp: Building2,
};

/**
 * VAGUE 3 (PAY-02): the three honest states of a pending payment request.
 * `قيد المراجعة` = under review, `مقبول` = accepted (activation pending),
 * `مرفوض` = rejected.
 */
export function pendingTicketStatusLabelAr(status: PendingTicketStatus): string {
  if (status === 'approved') return 'مقبول';
  if (status === 'rejected') return 'مرفوض';
  return 'قيد المراجعة';
}

function pendingTicketStatusMessageAr(
  status: PendingTicketStatus,
  submittedAt: string,
): string {
  if (status === 'approved') {
    return `تم قبول طلبك بتاريخ ${submittedAt} — اضغط "تحقق من حالة التفعيل الآن" لتفعيل اشتراكك على هذا الجهاز.`;
  }
  if (status === 'rejected') {
    return `تم رفض الطلب بتاريخ ${submittedAt} — تواصل مع الإدارة أو أعد إرسال وصل صحيح.`;
  }
  return `طلبك بتاريخ ${submittedAt} لا يزال قيد المراجعة الأمنية من الإدارة — لا حاجة لإعادة الدفع.`;
}

/**
 * Guards the restored `requestedChapterId`: only a real program chapter id is
 * accepted, so a tampered storage entry can never navigate the student to an
 * arbitrary location.
 */
const KNOWN_PROGRAM_CHAPTER_IDS: readonly string[] = PROGRAM_CHAPTERS.map(
  (chapter) => chapter.id,
);

function isKnownProgramChapterId(value: string): value is ProgramChapterId {
  return KNOWN_PROGRAM_CHAPTER_IDS.includes(value);
}

export function SubscriptionSettingsModal({
  isOpen,
  initialView = 'overview',
  requestedChapterId = null,
  subscription,
  dailyNotificationPref,
  lastActiveDate,
  currentDay,
  dayTitleAr,
  streakDays,
  completedDaysCount = 0,
  onUpdateDailyNotificationPref,
  onStartDaily3MinReview,
  onFallbackInAppReminder,
  onActivateSubscription,
  onCancelSubscription,
  onOpenUnlockedChapter,
  onClose,
}: SubscriptionSettingsModalProps) {
  const titleId = useId();
  const { methodologySync } = useAppSession();
  const [screen, setScreen] = useState<ModalScreen>(initialView);
  const [selectedOfferId, setSelectedOfferId] =
    useState<SubscriptionOfferId>('individual');
  const [trioInviteCopied, setTrioInviteCopied] = useState(false);
  // PATCH beta-rc2 Lot 4 — Coordonnées bénéficiaire pilotées par l'environnement
  // (vides en bêta publique : message propre, aucun numéro inventé affiché).
  const [paymentDetailCopied, setPaymentDetailCopied] = useState<string | null>(null);
  const paymentRip =
    (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_PAYMENT_RIP?.trim() ?? '';
  const paymentCcp =
    (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_PAYMENT_CCP?.trim() ?? '';
  const paymentBeneficiary =
    (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_PAYMENT_BENEFICIARY?.trim() ?? '';
  const paymentSupportWhatsappRaw =
    (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_SUPPORT_WHATSAPP?.trim() ?? '';
  const paymentSupportWhatsapp = paymentSupportWhatsappRaw.replace(/[^\d]/g, '');
  const hasPaymentDetails = Boolean(paymentRip || paymentCcp);
  const handleCopyPaymentDetail = async (value: string) => {
    try {
      await navigator.clipboard?.writeText(value);
      setPaymentDetailCopied(value);
      window.setTimeout(() => setPaymentDetailCopied(null), 2000);
    } catch {
      // Presse-papiers indisponible : sélection manuelle toujours possible.
    }
  };
  const [selectedMethod, setSelectedMethod] =
    useState<PaymentMethodId>('baridimob');
  const [fields, setFields] = useState<PaymentFormFields>(() =>
    createEmptyPaymentFields(),
  );
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<keyof PaymentFormFields, string>>
  >({});
  const [serverPaymentError, setServerPaymentError] = useState<string | null>(null);
  const [panGuardWarning, setPanGuardWarning] = useState<string | null>(null);
  const [focusedField, setFocusedField] = useState<keyof PaymentFormFields | null>(null);
  const [revealedFields, setRevealedFields] = useState<
    Partial<Record<keyof PaymentFormFields, boolean>>
  >({});
  const [revealReceiptRef, setRevealReceiptRef] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);

  // Server-verified Activation Code Redemption state
  const [activationCodeInput, setActivationCodeInput] = useState('');
  const [codeRedeemError, setCodeRedeemError] = useState<string | null>(null);
  const [isRedeemingCode, setIsRedeemingCode] = useState(false);

  // Pending BaridiMob / Edahabia / CCP receipt ticket.
  // VAGUE 3 (PAY-02): the ticket is NOT held only in React state anymore — it
  // is persisted in the encrypted secure local storage so a student who closes
  // the app (or loses the network) never has to pay twice.
  const [pendingTicket, setPendingTicket] = useState<ModalPendingTicket | null>(
    null,
  );
  const [pendingStatusMsg, setPendingStatusMsg] = useState<string | null>(null);
  const [checkingTicket, setCheckingTicket] = useState(false);
  /**
   * TRUE while the final server-side activation validation is running.
   * The success receipt is NEVER displayed before it resolves.
   */
  const [isActivating, setIsActivating] = useState(false);
  /**
   * Set when the final activation validation could not complete (network cut).
   * The ticket is kept: the student is told to WAIT and RETRY, never to pay
   * again.
   */
  const [activationWaitMsg, setActivationWaitMsg] = useState<string | null>(
    null,
  );

  // Web Crypto AES-256-GCM key lifecycle & secure logout state
  const [keyStatus, setKeyStatus] = useState<EncryptionKeyStatus>(() =>
    getActiveEncryptionKeyStatus(),
  );
  const [loggingOut, setLoggingOut] = useState(false);
  const [keysWipedMsg, setKeysWipedMsg] = useState<string | null>(null);

  // Android APK v1 Anti-Piracy & 1-Transfer-Per-Season state
  const [apkConfig, setApkConfig] = useState<ApkSecurityPublicConfig | null>(null);
  const [apkSnapshot, setApkSnapshot] = useState<ActiveApkLicenseSnapshot | null>(() =>
    getActiveApkLicenseSnapshot(),
  );
  const [showTransferForm, setShowTransferForm] = useState(false);
  const [transferCodeInput, setTransferCodeInput] = useState('');
  const [isTransferring, setIsTransferring] = useState(false);
  const [transferError, setTransferError] = useState<string | null>(null);
  const [transferSuccessMsg, setTransferSuccessMsg] = useState<string | null>(null);

  const processingTimerRef = useRef<number | null>(null);
  const inviteCopiedTimerRef = useRef<number | null>(null);

  /**
   * VAGUE 3 (CONV-01): the Trio offer is suspended during the public beta.
   * The flag lives in `subscriptionEngine.ts` and is re-enabled in v1.2 by
   * flipping it back to `true` — the typing and the server code are untouched.
   */
  const visibleOffers = SUBSCRIPTION_OFFERS.filter(
    (offer) => offer.id !== 'trio' || ENABLE_TRIO_OFFER_IN_BETA,
  );
  const resolvedOfferId: SubscriptionOfferId =
    selectedOfferId === 'trio' && !ENABLE_TRIO_OFFER_IN_BETA
      ? 'individual'
      : selectedOfferId;
  const selectedOffer = getSubscriptionOffer(resolvedOfferId);
  const isActive = isSubscriptionActive(subscription);
  const managedDomains = getDomainsAccessList(subscription);
  const unlockSummary = getProgramUnlockSummary(subscription);
  const seasonExpiryLabel = getBacSeasonExpiryLabelAr();
  const seasonalPlanLabel = getSeasonalPlanLabelAr();
  /**
   * VAGUE 3 (PAY-02): the requested chapter is kept until the activation
   * completes, so the student can be sent straight to the chapter they were
   * viewing.
   */
  const effectiveRequestedChapterId: ProgramChapterId | null =
    requestedChapterId ?? pendingTicket?.requestedChapterId ?? null;
  const requestedChapter = effectiveRequestedChapterId
    ? getProgramChapter(effectiveRequestedChapterId)
    : null;
  const requestedDomain = requestedChapter
    ? DOMAIN_MAP[requestedChapter.domainId]
    : null;
  /**
   * VAGUE 3 (CONV-01): when the modal is opened from a LOCKED chapter, the
   * student sees a focused paywall: no technical tabs (Administration /
   * Stockage / Keystore / SQLCipher), only the requested chapter, the free
   * units reminder, the 890 DA individual offer and the activation paths.
   * Opened directly from the Settings menu, the technical tabs stay available.
   */
  const isChapterUnlockContext = Boolean(effectiveRequestedChapterId);
  const firstFreeChapterId = FREE_TIER_CHAPTER_IDS[0] ?? null;

  /**
   * Clears all sensitive payment inputs from React memory and actively scrubs
   * any unsafe payment/card entries from localStorage & sessionStorage.
   */
  const wipeSensitivePaymentState = () => {
    setFields(createEmptyPaymentFields());
    setFieldErrors({});
    setServerPaymentError(null);
    setPanGuardWarning(null);
    setFocusedField(null);
    setRevealedFields({});
    setRevealReceiptRef(false);
    purgeUnsafePaymentDataFromStorage();
  };

  /**
   * VAGUE 3 (PAY-02): reloads the durable pending ticket from the encrypted
   * secure local storage.
   *
   * The restored ticket carries ONLY the opaque server identifiers, the date of
   * submission, the last known status and the requested chapter id. No CCP /
   * BaridiMob coordinate is ever written to disk nor restored.
   */
  const restorePendingTicket = async () => {
    const persisted = await loadPersistedPendingTicketAsync();
    if (!persisted) return;
    const restoredChapterId = persisted.requestedChapterId;
    setPendingTicket({
      requestId: persisted.requestId,
      claimSecret: persisted.claimSecret,
      submittedAtIso: persisted.submittedAtIso,
      requestedChapterId:
        restoredChapterId && isKnownProgramChapterId(restoredChapterId)
          ? restoredChapterId
          : null,
      status: persisted.status,
    });
    setPendingStatusMsg(
      pendingTicketStatusMessageAr(
        persisted.status,
        formatArabicShortDate(persisted.submittedAtIso),
      ),
    );
  };

  const handleSafeClose = () => {
    wipeSensitivePaymentState();
    setActivationCodeInput('');
    onClose();
  };

  useEffect(() => {
    if (!isOpen) {
      // Wipe sensitive fields whenever the modal transitions to closed
      setFields(createEmptyPaymentFields());
      setRevealedFields({});
      setFocusedField(null);
      setPanGuardWarning(null);
      setRevealReceiptRef(false);
      purgeUnsafePaymentDataFromStorage();
      return;
    }
    purgeUnsafePaymentDataFromStorage();
    /**
     * VAGUE 3 (PAY-02): when the modal is opened from a locked chapter, the
     * technical screens are not reachable — the student always lands on the
     * focused paywall.
     */
    setScreen(isActive && initialView === 'payment' ? 'overview' : initialView);
    setFieldErrors({});
    setServerPaymentError(null);
    setPanGuardWarning(null);
    setCodeRedeemError(null);
    setIsProcessing(false);
    setConfirmCancel(false);
    setFocusedField(null);
    setRevealedFields({});
    setRevealReceiptRef(false);
    setKeysWipedMsg(null);
    setTrioInviteCopied(false);
    setKeyStatus(getActiveEncryptionKeyStatus());
    setApkSnapshot(getActiveApkLicenseSnapshot());
    setTransferError(null);
    setTransferSuccessMsg(null);
    setIsActivating(false);
    setActivationWaitMsg(null);
    /**
     * VAGUE 3 (PAY-02): auto-reload the in-progress ticket so the student
     * sees "قيد المراجعة" / "مقبول" / "مرفوض", the copyable reference and the
     * verify button — without ever paying again.
     */
    void restorePendingTicket();
    void fetchApkSecurityConfig().then((cfg) => {
      if (cfg) setApkConfig(cfg);
    });
    if (initialView === 'payment') {
      setFields(createEmptyPaymentFields());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialView]);

  useEffect(() => {
    const timerRef = processingTimerRef;
    const inviteTimer = inviteCopiedTimerRef;
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      if (inviteTimer.current !== null) {
        window.clearTimeout(inviteTimer.current);
      }
      purgeUnsafePaymentDataFromStorage();
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isProcessing) {
        setFields(createEmptyPaymentFields());
        setRevealedFields({});
        setFocusedField(null);
        setPanGuardWarning(null);
        setRevealReceiptRef(false);
        setActivationCodeInput('');
        purgeUnsafePaymentDataFromStorage();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isProcessing, onClose]);

  if (!isOpen) return null;

  const isFieldRevealed = (key: keyof PaymentFormFields): boolean =>
    focusedField === key || Boolean(revealedFields[key]);

  const getDisplayFieldValue = (key: keyof PaymentFormFields): string => {
    const raw = fields[key];
    if (!raw) return '';
    return isFieldRevealed(key) ? raw : maskPaymentFieldValue(key, raw);
  };

  const toggleFieldReveal = (key: keyof PaymentFormFields) => {
    setRevealedFields((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const updateField = <K extends keyof PaymentFormFields>(
    key: K,
    rawValue: PaymentFormFields[K],
  ) => {
    const sanitized = sanitizePaymentFieldInput(key, rawValue);
    setFields((prev) => ({ ...prev, [key]: sanitized.value }));
    setServerPaymentError(null);
    if (sanitized.panDetected && sanitized.warningAr) {
      setPanGuardWarning(sanitized.warningAr);
    } else if (panGuardWarning) {
      setPanGuardWarning(null);
    }
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleSelectMethod = (method: PaymentMethodId) => {
    // Wipe previous method's sensitive values when switching payment methods
    wipeSensitivePaymentState();
    setSelectedMethod(method);
  };

  const handleStartPayment = () => {
    wipeSensitivePaymentState();
    setConfirmCancel(false);
    setScreen('payment');
  };

  const handleCopyTrioInvite = async () => {
    // VAGUE 3 (CONV-01): the Trio invitation is unavailable during the beta.
    if (!ENABLE_TRIO_OFFER_IN_BETA) return;
    const inviteText = buildTrioShareInviteTextAr();
    try {
      if (
        navigator.clipboard &&
        typeof navigator.clipboard.writeText === 'function'
      ) {
        await navigator.clipboard.writeText(inviteText);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = inviteText;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
    } catch {
      // Clipboard API may be restricted in some preview iframes; still confirm gracefully
    }
    setTrioInviteCopied(true);
    if (inviteCopiedTimerRef.current !== null) {
      window.clearTimeout(inviteCopiedTimerRef.current);
    }
    inviteCopiedTimerRef.current = window.setTimeout(() => {
      setTrioInviteCopied(false);
      inviteCopiedTimerRef.current = null;
    }, 3200);
  };

  const handleBackToOverviewFromPayment = () => {
    wipeSensitivePaymentState();
    setScreen('overview');
  };

  const handleRedeemActivationCode = async (event: FormEvent) => {
    event.preventDefault();
    if (isRedeemingCode) return;
    setCodeRedeemError(null);
    const trimmed = activationCodeInput.trim();
    if (!trimmed) {
      setCodeRedeemError('أدخل كود التفعيل الرسمي أولاً (مثال: KUNZ-XXXX-XXXX-XXXX).');
      return;
    }

    setIsRedeemingCode(true);
    const res = await activateApkLicenseOnServer(trimmed);
    setIsRedeemingCode(false);

    if (!res.ok || !res.subscription) {
      setCodeRedeemError(res.error ?? 'كود التفعيل غير صالح.');
      return;
    }

    setActivationCodeInput('');
    // VAGUE 3 (PAY-02): a redeemed code supersedes any pending receipt ticket.
    clearPersistedPendingTicket();
    setPendingTicket(null);
    setPendingStatusMsg(null);
    setActivationWaitMsg(null);
    setApkSnapshot(res.apkSnapshot ?? getActiveApkLicenseSnapshot());
    purgeUnsafePaymentDataFromStorage();

    // VAGUE 3 (PAY-02): the success receipt is NEVER displayed before the
    // real, async, server-side entitlement validation has completed.
    setIsActivating(true);
    let activated = false;
    try {
      const activationResult = onActivateSubscription(res.subscription);
      activated =
        typeof activationResult === 'boolean'
          ? activationResult
          : await Promise.resolve(activationResult ?? true);
    } catch {
      activated = false;
    }
    setIsActivating(false);

    if (!activated) {
      setCodeRedeemError(
        'تعذّر تأكيد تفعيل الكود على هذا الجهاز. تحقّق من الاتصال ثم أعد المحاولة.',
      );
      return;
    }
    setScreen('receipt');
  };

  const handleTransferLicenseToDevice = async (event: FormEvent) => {
    event.preventDefault();
    if (isTransferring) return;
    setTransferError(null);
    setTransferSuccessMsg(null);

    const trimmed = transferCodeInput.trim();
    if (!trimmed) {
      setTransferError('أدخل كود التفعيل الأصلي لنقل الاشتراك إلى هذا الجهاز.');
      return;
    }

    setIsTransferring(true);
    const res = await transferApkLicenseOnServer(trimmed);
    setIsTransferring(false);

    if (!res.ok || !res.subscription) {
      setTransferError(res.error ?? 'تعذّر نقل الاشتراك إلى هذا الجهاز.');
      return;
    }

    setTransferCodeInput('');
    setApkSnapshot(res.apkSnapshot ?? getActiveApkLicenseSnapshot());
    setTransferSuccessMsg(
      'تم نقل الاشتراك بنجاح إلى هذا الجهاز، وأُلغيت صلاحية الهاتف السابق تلقائياً مع إصدار شهادة Ed25519 ومفتاح SQLCipher جديدين (تم استهلاك النقل 1/1 لهذا الموسم).',
    );
    purgeUnsafePaymentDataFromStorage();
    onActivateSubscription(res.subscription);
  };

  const handleSubmitPayment = async (event: FormEvent) => {
    event.preventDefault();
    if (isProcessing) return;

    const safeFields = createSafePaymentPayloadForTransmission(selectedMethod, fields);
    const validation = validatePaymentInput(selectedMethod, safeFields);
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      return;
    }

    setFieldErrors({});
    setServerPaymentError(null);
    setIsProcessing(true);

    const res = await submitPaymentVerificationToServer(selectedMethod, safeFields);
    setIsProcessing(false);

    if (!res.ok || !res.ticket) {
      setServerPaymentError(res.error ?? 'تعذّر إرسال وصل الدفع للتحقق.');
      return;
    }

    // SECURITY: Domains 2 & 3 remain LOCKED until server Admin verifies the receipt.
    // Wipe all sensitive in-memory payment fields immediately after submission.
    //
    // VAGUE 3 (PAY-02): the ticket is persisted in the encrypted secure local
    // storage so it survives a close / a crash / a network cut. ONLY the
    // opaque server identifiers, the date, the status and the requested
    // chapter id are stored — never the CCP / BaridiMob coordinates.
    const nextTicket: ModalPendingTicket = {
      requestId: res.ticket.requestId,
      claimSecret: res.ticket.claimSecret,
      submittedAtIso: res.ticket.submittedAtIso,
      requestedChapterId: effectiveRequestedChapterId,
      status: 'pending',
      payerLabel: res.ticket.payerLabel,
      method: res.ticket.method,
    };
    setPendingTicket(nextTicket);
    setActivationWaitMsg(null);
    setPendingStatusMsg(
      'تم استلام وصل الدفع وإرساله للإدارة للتحقق الأمني. لن تُفتح المجالات إلا بعد التحقق الرسمي.',
    );
    savePersistedPendingTicket({
      requestId: nextTicket.requestId,
      claimSecret: nextTicket.claimSecret,
      submittedAtIso: nextTicket.submittedAtIso,
      lastCheckedAtIso: null,
      status: 'pending',
      requestedChapterId: nextTicket.requestedChapterId,
    });
    void savePersistedPendingTicketAsync({
      requestId: nextTicket.requestId,
      claimSecret: nextTicket.claimSecret,
      submittedAtIso: nextTicket.submittedAtIso,
      lastCheckedAtIso: null,
      status: 'pending',
      requestedChapterId: nextTicket.requestedChapterId,
    });
    wipeSensitivePaymentState();
    setScreen('overview');
  };

  /**
   * VAGUE 3 (PAY-02): explicitly cancels the pending ticket (the student does
   * not want to wait anymore). The durable record is deleted so the student is
   * never asked to pay again for a cancelled request.
   */
  const handleCancelPendingTicket = () => {
    clearPersistedPendingTicket();
    setPendingTicket(null);
    setPendingStatusMsg(null);
    setActivationWaitMsg(null);
    setCheckingTicket(false);
    setIsActivating(false);
  };

  /**
   * VAGUE 3 (PAY-02): polls the server for the pending ticket and, ONLY when
   * the server really confirms the activation, unlocks the subscription and
   * shows the success receipt.
   *
   * Failure modes are strictly separated:
   *   * network / server error  -> "wait and retry" state, ticket kept,
   *                                NO false success, NO new payment asked.
   *   * server says `pending`   -> "قيد المراجعة" state.
   *   * server says `rejected`  -> "مرفوض" state (ticket kept for the record).
   *   * server says `approved`  -> the final async entitlement validation runs
   *                                behind the "جارٍ التحقق والتفعيل…" gate.
   */
  const handleCheckPendingTicket = async () => {
    if (!pendingTicket || checkingTicket || isActivating) return;
    setCheckingTicket(true);
    setPendingStatusMsg(null);
    setActivationWaitMsg(null);
    const res = await checkPendingPaymentOnServer(pendingTicket);
    setCheckingTicket(false);

    if (!res.ok) {
      // Could not complete the check (network cut, server unavailable).
      // WAIT + RETRY: the ticket is preserved and no payment is requested.
      setPendingStatusMsg(
        res.error ?? 'تعذّر التحقق من حالة الطلب — أعد المحاولة عند عودة الاتصال.',
      );
      setActivationWaitMsg(
        'طلبك محفوظ ولا يحتاج إلى إعادة دفع. أعد المحاولة عند عودة الاتصال.',
      );
      return;
    }

    if (res.paymentStatus === 'approved' && res.subscription) {
      // --- ACTIVATION GATE ------------------------------------------------
      // The success receipt is NEVER displayed before the real, async,
      // server-side entitlement validation has completed.
      setIsActivating(true);
      setPendingStatusMsg(null);
      let activated = false;
      try {
        const activationResult = onActivateSubscription(res.subscription);
        activated =
          typeof activationResult === 'boolean'
            ? activationResult
            : await Promise.resolve(activationResult ?? true);
      } catch {
        activated = false;
      }
      setIsActivating(false);

      if (!activated) {
        // The final validation could not be confirmed (usually a network cut).
        // WAIT + RETRY, NO false success, NO re-payment request.
        setPendingStatusMsg(
          'تم قبول الطلب لدى الخادم، لكن تعذّر تأكيد التفعيل على هذا الجهاز.',
        );
        setActivationWaitMsg(
          'طلبك محفوظ ولا يحتاج إلى إعادة دفع. أعد المحاولة عند عودة الاتصال لتفعيل الاشتراك.',
        );
        persistPendingTicketStatus('approved');
        return;
      }

      // REALLY CONFIRMED: the durable record can be dropped.
      clearPersistedPendingTicket();
      setPendingTicket(null);
      setPendingStatusMsg(null);
      setActivationWaitMsg(null);
      setScreen('receipt');
      return;
    }

    if (res.paymentStatus === 'rejected') {
      setPendingStatusMsg(
        `تم رفض الطلب: ${res.rejectionReason ?? 'تعذّر مطابقة وصل الدفع.'}`,
      );
      persistPendingTicketStatus('rejected');
      return;
    }

    // Still under review.
    setPendingStatusMsg(
      'الطلب لا يزال قيد المراجعة الأمنية من الإدارة — أعد المحاولة بعد التحقق من التحويل.',
    );
    persistPendingTicketStatus('pending');
  };

  /**
   * Persists the latest known status of the pending ticket (dated), so the
   * student sees an honest "قيد المراجعة" / "مقبول" / "مرفوض" state after a
   * re-open of the modal.
   */
  const persistPendingTicketStatus = (status: PendingTicketStatus) => {
    if (!pendingTicket) return;
    const updated: ModalPendingTicket = { ...pendingTicket, status };
    setPendingTicket(updated);
    const payload = {
      requestId: updated.requestId,
      claimSecret: updated.claimSecret,
      submittedAtIso: updated.submittedAtIso,
      lastCheckedAtIso: new Date().toISOString(),
      status,
      requestedChapterId: updated.requestedChapterId,
    };
    savePersistedPendingTicket(payload);
    void savePersistedPendingTicketAsync(payload);
  };

  const handleConfirmCancelSubscription = () => {
    onCancelSubscription();
    // VAGUE 3 (PAY-02): an explicit cancellation also drops the durable
    // pending ticket so the student is never asked to pay again.
    clearPersistedPendingTicket();
    setPendingTicket(null);
    setPendingStatusMsg(null);
    setActivationWaitMsg(null);
    setConfirmCancel(false);
    setKeyStatus(getActiveEncryptionKeyStatus());
    setScreen('overview');
  };

  const handleSecureLogoutAndWipeKeys = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    setKeysWipedMsg(null);
    wipeSensitivePaymentState();
    setActivationCodeInput('');
    // VAGUE 3 (PAY-02): a secure logout also drops the durable pending ticket.
    clearPersistedPendingTicket();
    setPendingTicket(null);
    setPendingStatusMsg(null);
    setActivationWaitMsg(null);
    setIsActivating(false);
    clearApkBridgeMemoryState();
    setApkSnapshot(null);
    await wipeLayer1PremiumCorePack();
    await methodologySync.wipeEncryptedLessonVault();
    await performSecureLogout();
    if (isActive) {
      onCancelSubscription();
    }
    setKeyStatus(getActiveEncryptionKeyStatus());
    setLoggingOut(false);
    setKeysWipedMsg(
      'تم تسجيل الخروج ومسح جميع مفاتيح التشفير (AES-256-GCM و SQLCipher) ورموز الجلسة من الذاكرة بأمان.',
    );
  };

  const activeMethodMeta = PAYMENT_METHOD_MAP[selectedMethod];
  const paidMethodMeta =
    subscription.paymentMethod === 'activation_code'
      ? { nameAr: 'كود تفعيل رسمي', shortNameAr: 'كود تفعيل' }
      : subscription.paymentMethod
        ? PAYMENT_METHOD_MAP[subscription.paymentMethod]
        : null;

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-testid="subscription-settings-modal"
      className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isProcessing) {
          handleSafeClose();
        }
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-stone-200 bg-[#FAFAF9] text-stone-900 shadow-2xl sm:rounded-3xl dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100">
        {/* Top Modal Header */}
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-stone-200/90 bg-white px-4 py-3.5 sm:px-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex min-w-0 items-center gap-2.5">
            {screen === 'payment' && (
              <button
                type="button"
                data-testid="payment-back-to-overview"
                disabled={isProcessing}
                onClick={handleBackToOverviewFromPayment}
                aria-label="العودة إلى إعدادات الاشتراك"
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-stone-200 bg-stone-50 text-stone-700 transition-colors hover:bg-stone-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            <div className="min-w-0">
              <h2
                id={titleId}
                className="truncate text-base font-extrabold text-stone-950 sm:text-lg dark:text-white"
              >
                {screen === 'overview'
                  ? isChapterUnlockContext
                    ? 'فتح الوحدة المطلوبة'
                    : 'إعدادات الاشتراك السنوي والحماية'
                  : screen === 'storage'
                    ? 'التخزين والأوفلاين · بنية 3 طبقات'
                    : screen === 'reminders'
                      ? 'إعدادات التنبيهات · تحدّي الـ 15 دقيقة'
                      : screen === 'admin'
                        ? 'لوحة الإدارة · الأكواد والتحقق الأمني'
                        : screen === 'payment'
                          ? 'إرسال وصل الدفع للتحقق الرسمي'
                          : 'تم تفعيل اشتراكك السنوي بنجاح'}
              </h2>
              <p className="truncate text-xs font-medium text-stone-500 dark:text-slate-400">
                {screen === 'overview'
                  ? isChapterUnlockContext
                    ? 'الوحدات 1–3 مجانية دائماً · فتح هذه الوحدة باشتراك موسمي واحد'
                    : 'الوحدات 1–3 مجانية · فتح المناعة والاتصال العصبي والمجال 2 و 3 بالاشتراك'
                  : screen === 'storage'
                    ? 'حزمة النصوص (أقل من 1 م.ب) + اللوحات العلمية والصوتيات حسب الوحدة'
                    : screen === 'reminders'
                      ? 'اختر وقتك المفضل أو فعّل التذكير الذكي'
                      : screen === 'admin'
                        ? 'توليد أكواد أحادية مقيّدة بالأجهزة ومراجعة وصولات الدفع وإلغاء التراخيص'
                        : screen === 'payment'
                          ? 'أرسل مرجع BaridiMob أو Edahabia أو CCP للتحقق الرسمي من الإدارة'
                          : 'تم التحقق الأمني من اشتراكك وفتح المجال 2 والمجال 3 على جهازك'}
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="subscription-modal-close"
            disabled={isProcessing}
            onClick={handleSafeClose}
            aria-label="إغلاق نافذة الإعدادات"
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-950 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </header>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-5 sm:px-6">
          {/* Primary Settings Section Switcher (Subscription | Storage | Reminders | Admin)
           * VAGUE 3 (CONV-01): when the modal is opened from a LOCKED chapter,
           * the technical sections (Stockage / Administration / Keystore /
           * SQLCipher) are NOT reachable — the student gets a focused paywall.
           * Opened directly from the Settings menu, all the tabs stay available.
           */}
          {!isChapterUnlockContext &&
            (screen === 'overview' ||
              screen === 'storage' ||
              screen === 'reminders' ||
              screen === 'admin') && (
            <div
              role="tablist"
              aria-label="أقسام الإعدادات"
              className="grid grid-cols-4 gap-1 rounded-2xl border border-stone-200 bg-stone-100/80 p-1.5 sm:gap-1.5 dark:border-slate-800 dark:bg-slate-900"
            >
              <button
                type="button"
                role="tab"
                aria-selected={screen === 'overview'}
                data-testid="settings-tab-subscription"
                onClick={() => setScreen('overview')}
                className={`inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1 rounded-xl px-1 py-2 text-[11px] font-extrabold transition-colors sm:gap-1.5 sm:px-2 sm:text-xs ${
                  screen === 'overview'
                    ? 'bg-stone-900 text-white shadow-xs dark:bg-teal-500 dark:text-slate-950'
                    : 'text-stone-600 hover:bg-stone-200/70 hover:text-stone-950 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
                <span className="truncate">الاشتراك</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={screen === 'storage'}
                data-testid="settings-tab-storage"
                onClick={() => setScreen('storage')}
                className={`inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1 rounded-xl px-1 py-2 text-[11px] font-extrabold transition-colors sm:gap-1.5 sm:px-2 sm:text-xs ${
                  screen === 'storage'
                    ? 'bg-stone-900 text-white shadow-xs dark:bg-teal-500 dark:text-slate-950'
                    : 'text-stone-600 hover:bg-stone-200/70 hover:text-stone-950 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                }`}
              >
                <HardDrive className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
                <span className="truncate">التخزين</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={screen === 'reminders'}
                data-testid="settings-tab-reminders"
                onClick={() => setScreen('reminders')}
                className={`inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1 rounded-xl px-1 py-2 text-[11px] font-extrabold transition-colors sm:gap-1.5 sm:px-2 sm:text-xs ${
                  screen === 'reminders'
                    ? 'bg-stone-900 text-white shadow-xs dark:bg-teal-500 dark:text-slate-950'
                    : 'text-stone-600 hover:bg-stone-200/70 hover:text-stone-950 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                }`}
              >
                <BellRing className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
                <span className="truncate">التنبيهات</span>
                {dailyNotificationPref.enabled && (
                  <span
                    dir="ltr"
                    className={`hidden rounded-md px-1.5 py-0.5 font-mono text-[10px] font-extrabold tabular-nums md:inline-block ${
                      screen === 'reminders'
                        ? 'bg-white/20 text-white dark:bg-slate-950/20 dark:text-slate-950'
                        : 'bg-teal-100 text-teal-800 dark:bg-teal-500/20 dark:text-teal-300'
                    }`}
                  >
                    {getEffectiveNotificationTime(
                      dailyNotificationPref,
                      computeSmartReminderRecommendation({
                        samples: loadActivityPaceSamples(),
                        streakDays,
                        completedDaysCount,
                        fallbackTime: dailyNotificationPref.preferredTime,
                      }),
                    )}
                  </span>
                )}
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={screen === 'admin'}
                data-testid="settings-tab-admin"
                onClick={() => setScreen('admin')}
                className={`inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1 rounded-xl px-1 py-2 text-[11px] font-extrabold transition-colors sm:gap-1.5 sm:px-2 sm:text-xs ${
                  screen === 'admin'
                    ? 'bg-stone-900 text-white shadow-xs dark:bg-teal-500 dark:text-slate-950'
                    : 'text-stone-600 hover:bg-stone-200/70 hover:text-stone-950 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                }`}
              >
                <KeyRound className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
                <span className="truncate">الإدارة</span>
              </button>
            </div>
          )}

          {/* VIEW STORAGE: 3-LAYER OFFLINE STORAGE & UNIT MEDIA MANAGER */}
          {screen === 'storage' && (
            <OfflineStorageManagerPanel
              isSubscriptionActive={isActive}
              onGoToSubscriptionTab={() => setScreen('overview')}
            />
          )}

          {/* VIEW 0: DAILY 15-MINUTE CHALLENGE NOTIFICATION SETTINGS */}
          {screen === 'reminders' && (
            <DailyReminderSettingsPanel
              preference={dailyNotificationPref}
              lastActiveDate={lastActiveDate}
              currentDay={currentDay}
              dayTitleAr={dayTitleAr}
              streakDays={streakDays}
              completedDaysCount={completedDaysCount}
              onUpdatePreference={onUpdateDailyNotificationPref}
              onStartDaily3MinReview={() => {
                onClose();
                onStartDaily3MinReview();
              }}
              onFallbackInAppReminder={onFallbackInAppReminder}
            />
          )}

          {/* VIEW ADMIN: SERVER-AUTHENTICATED ANTI-PIRACY CONTROL PANEL */}
          {screen === 'admin' && (
            <AdminSecurityPanel onLicenseRevoked={onCancelSubscription} />
          )}

          {/* ==============================================================
           * VIEW 1: SETTINGS OVERVIEW & UNITS (1, 2, 3) STATUS
           * ============================================================ */}
          {screen === 'overview' && (
            <>
              {/* Contextual banner when opened from clicking a locked chapter/domain */}
              {requestedChapter && requestedDomain && !isActive && (
                <div
                  data-testid="locked-unit-context-notice"
                  className="flex items-start gap-2.5 rounded-2xl border border-amber-300/80 bg-amber-50/80 p-3.5 text-right dark:border-amber-500/35 dark:bg-amber-950/30"
                >
                  <Lock
                    className="mt-0.5 h-4.5 w-4.5 shrink-0 text-amber-700 dark:text-amber-400"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 text-xs leading-relaxed text-amber-950 dark:text-amber-100">
                    {requestedChapter.domainId === 'd1' ? (
                      <>
                        <span className="font-extrabold">
                          {requestedChapter.code}: {requestedChapter.titleAr}
                        </span>{' '}
                        مقفلة حالياً في النسخة المجانية. فعّل اشتراكك السنوي ({formatDzd(ANNUAL_PLAN_PRICE_DZD)}) لفتح وحدتي المناعة والاتصال العصبي والمجال 2 والمجال 3 بعد مراجعة الإدارة (أو فوراً عبر كود التفعيل الرسمي).
                      </>
                    ) : (
                      <>
                        <span className="font-extrabold">
                          {requestedDomain.codeAr}: {requestedDomain.titleAr}
                        </span>{' '}
                        ({requestedDomain.chapterIds.length} وحدات) مقفل حالياً في النسخة المجانية. فعّل اشتراكك السنوي ({formatDzd(ANNUAL_PLAN_PRICE_DZD)}) لفتح جميع الوحدات المقفلة بعد مراجعة الإدارة (أو فوراً عبر كود التفعيل الرسمي).
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* VAGUE 3 (CONV-01) — FOCUSED CHAPTER-UNLOCK PANEL.
               *
               * When the modal is opened from a LOCKED chapter, the student
               * gets ONE focused screen: the requested chapter, the honest
               * reminder that U1–U3 stay free, the single 890 DA individual
               * offer, and a "return to the free units" shortcut.
               *
               * The technical panels (Domains status list / APK security &
               * transfer card / AES-256-GCM card) are hidden in this context —
               * they remain fully reachable when the modal is opened directly
               * from the Settings menu.
               */}
              {isChapterUnlockContext && requestedChapter && (
                <section
                  aria-label="فتح الوحدة المطلوبة"
                  data-testid="chapter-unlock-focus-panel"
                  className="space-y-3 rounded-2xl border border-teal-300/70 bg-teal-50/50 p-4 sm:p-5 dark:border-teal-600/40 dark:bg-teal-950/25"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-teal-900 dark:text-teal-200">
                      <LockOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>الوحدة التي تريد فتحها</span>
                    </div>
                    <h3 className="text-base font-extrabold text-stone-950 sm:text-lg dark:text-white">
                      {requestedChapter.code}: {requestedChapter.titleAr}
                    </h3>
                    <p className="text-xs leading-relaxed text-stone-700 dark:text-slate-300">
                      هذه الوحدة مقفلة في النسخة المجانية. تفعيل الاشتراك السنوي
                      بـ {formatDzd(ANNUAL_PLAN_PRICE_DZD)} يفتحها مع بقية
                      البرنامج (11 وحدة) والمنهجية التفاعلية، ويكون التفعيل
                      بعد مراجعة الإدارة (أو فوراً عبر كود التفعيل الرسمي).
                    </p>
                  </div>

                  {/* Honest reminder: the 3 free units stay free. */}
                  <div
                    data-testid="chapter-unlock-free-reminder"
                    className="rounded-xl border border-emerald-300/70 bg-emerald-50/80 px-3.5 py-2.5 text-xs font-bold text-emerald-950 dark:border-emerald-600/40 dark:bg-emerald-950/30 dark:text-emerald-100"
                  >
                    <span className="font-extrabold">
                      الوحدات 1 و2 و3 مجانية دائماً
                    </span>{' '}
                    — يمكنك متابعة هذه الوحدات الآن دون أي دفع.
                  </div>

                  {/* The single honest offer (890 DA, one payment). */}
                  <div
                    data-testid="chapter-unlock-offer-line"
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 bg-white px-3.5 py-3 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-stone-950 dark:text-white">
                        الاشتراك الفردي الشامل
                      </p>
                      <p className="text-[11px] font-semibold text-stone-500 dark:text-slate-400">
                        {seasonalPlanLabel}
                      </p>
                    </div>
                    <div className="text-2xl font-extrabold text-teal-800 tabular-nums dark:text-teal-300">
                      {formatDzd(ANNUAL_PLAN_PRICE_DZD)}
                    </div>
                  </div>

                  {/* Return to the free units (no payment required). */}
                  {firstFreeChapterId && (
                    <button
                      type="button"
                      data-testid="return-to-free-units-btn"
                      onClick={() => {
                        onClose();
                        onOpenUnlockedChapter('d1', firstFreeChapterId);
                      }}
                      className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-xs font-extrabold text-stone-800 transition-colors hover:border-teal-600 hover:text-teal-800 sm:w-auto sm:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-teal-400 dark:hover:text-teal-300"
                    >
                      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>العودة إلى الوحدات المجانية (و1–و3)</span>
                    </button>
                  )}
                </section>
              )}

              {/* Annual Subscription Plan Card (Option B: 890 DA All-Inclusive + 2,250 DA Pack Trio) */}
              <section
                aria-label="حالة الاشتراك والباقات المتاحة"
                data-testid="subscription-status-card"
                className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold">
                      {isActive ? (
                        <span
                          data-testid="subscription-status-label"
                          className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400"
                        >
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          <span>اشتراك موسم البكالوريا مفعّل · وصول كامل</span>
                        </span>
                      ) : (
                        <span
                          data-testid="subscription-status-label"
                          className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-400"
                        >
                          <Lock className="h-4 w-4" aria-hidden="true" />
                          <span>النسخة المجانية · و1–و3 مجانية دائماً</span>
                        </span>
                      )}
                      <span aria-hidden="true" className="text-stone-300 dark:text-slate-600">
                        ·
                      </span>
                      <span className="text-stone-500 dark:text-slate-400">
                        بكالوريا علوم تجريبية 3AS
                      </span>
                    </div>

                    <h3 className="text-lg font-extrabold text-stone-950 sm:text-xl dark:text-white">
                      {isActive
                        ? 'المجالات الثلاثة (11 وحدة) مفتوحة لك حتى نهاية جوان (بعد الباك)'
                        : 'اختر باقتك الشاملة لموسم البكالوريا'}
                    </h3>

                    <p className="text-xs leading-relaxed text-stone-600 sm:text-sm dark:text-slate-300">
                      {isActive
                        ? 'يمكنك الآن الوصول غير المحدود إلى المجال 1 (5 وحدات كاملة، منها الوحدات 1 إلى 3 مجانية دائماً) والمجال 2 (التحولات الطاقوية) والمجال 3 (التكتونية العامة) بجميع الوحدات الـ 11 حتى نهاية جوان بعد امتحان البكالوريا.'
                        : `باقة واحدة واضحة وشاملة لكل البرنامج (11 وحدة) + المنهجية التفاعلية الكاملة + الباكالوريات التجريبية بدون إنترنت حتى نهاية جوان (${seasonExpiryLabel}).`}
                    </p>
                  </div>

                  {isActive && (
                    <div className="shrink-0 text-right sm:text-left">
                      <div className="text-2xl font-extrabold text-stone-950 tabular-nums dark:text-white">
                        {formatDzd(subscription.priceDzd)}
                      </div>
                      <div className="text-xs font-semibold text-stone-500 dark:text-slate-400">
                        حتى نهاية جوان (بعد الباك)
                      </div>
                    </div>
                  )}
                </div>

                {/* Option B: All-Inclusive Offers Selector.
                 * VAGUE 3 (CONV-01): the Trio offer is hidden during the public
                 * beta (ENABLE_TRIO_OFFER_IN_BETA = false). Its selector, its
                 * recap and its parent invitation are all suppressed. The
                 * offer can be re-enabled in v1.2 by flipping the flag.
                 */}
                {!isActive && (
                  <div
                    role="radiogroup"
                    aria-label="خيارات باقات الاشتراك الشامل"
                    data-testid="subscription-offers-grid"
                    className={`mt-4 grid grid-cols-1 gap-3 ${
                      visibleOffers.length > 1 ? 'sm:grid-cols-2' : ''
                    }`}
                  >
                    {visibleOffers.map((offer) => {
                      const isSelected = resolvedOfferId === offer.id;
                      const isTrio = offer.id === 'trio';
                      return (
                        <div
                          key={offer.id}
                          className={`flex flex-col overflow-hidden rounded-2xl border transition-colors ${
                            isSelected
                              ? 'border-teal-700 bg-teal-50/45 ring-1 ring-teal-700/25 dark:border-teal-400 dark:bg-teal-950/30 dark:ring-teal-400/25'
                              : 'border-stone-200 bg-[#FAFAF9] hover:border-stone-300 dark:border-slate-800 dark:bg-slate-950/70 dark:hover:border-slate-700'
                          }`}
                        >
                          <button
                            type="button"
                            role="radio"
                            aria-checked={isSelected}
                            data-testid={`offer-card-${offer.id}`}
                            onClick={() => setSelectedOfferId(offer.id)}
                            className="flex flex-1 cursor-pointer flex-col justify-between p-4 text-right outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-inset dark:focus-visible:ring-teal-400"
                          >
                            <div className="space-y-3">
                              <div className="flex items-start justify-between gap-2">
                                <span
                                  className={`text-[11px] font-extrabold ${
                                    isSelected
                                      ? 'text-teal-800 dark:text-teal-300'
                                      : 'text-stone-500 dark:text-slate-400'
                                  }`}
                                >
                                  {offer.kickerAr}
                                </span>
                                <span
                                  aria-hidden="true"
                                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                                    isSelected
                                      ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-400 dark:text-slate-950'
                                      : 'border-stone-300 bg-white dark:border-slate-600 dark:bg-slate-900'
                                  }`}
                                >
                                  {isSelected && <Check className="h-3 w-3" />}
                                </span>
                              </div>

                              <div>
                                <div className="flex items-center gap-1.5 text-sm font-extrabold text-stone-950 dark:text-white">
                                  {isTrio && (
                                    <Users
                                      className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400"
                                      aria-hidden="true"
                                    />
                                  )}
                                  <span>{offer.titleAr}</span>
                                </div>
                                <div className="mt-1.5 flex items-baseline gap-2">
                                  <span className="text-2xl font-extrabold text-stone-950 tabular-nums dark:text-white">
                                    {formatDzd(offer.priceDzd)}
                                  </span>
                                  {/* VAGUE 3 (PAY-01): the misleading fixed
                                   * "99 دج / شهر" display is gone. The honest
                                   * wording is the seasonal package label:
                                   * "باقة البكالوريا • 890 دج دفعة واحدة •
                                   * صالحة حتى 30 جوان <سنة الموسم>". */}
                                  <span className="text-xs font-bold text-teal-800 tabular-nums dark:text-teal-300">
                                    {isTrio
                                      ? `${formatDzd(offer.pricePerStudentDzd)} / تلميذ`
                                      : 'دفعة واحدة'}
                                  </span>
                                </div>
                                <p className="mt-0.5 text-[11px] font-semibold text-stone-500 tabular-nums dark:text-slate-400">
                                  {offer.subtitleAr}
                                </p>
                              </div>

                              <ul className="space-y-1.5 text-xs leading-snug text-stone-700 dark:text-slate-300">
                                {offer.featuresAr.map((feat) => (
                                  <li key={feat} className="flex items-start gap-1.5">
                                    <Check
                                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-700 dark:text-teal-400"
                                      aria-hidden="true"
                                    />
                                    <span>{feat}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>

                            <div className="mt-3.5 border-t border-stone-200/80 pt-2.5 text-[11px] font-bold text-stone-600 dark:border-slate-800 dark:text-slate-400">
                              {offer.paymentChannelsAr}
                            </div>
                          </button>

                          {/* VAGUE 3 (CONV-01): the Trio parent invitation is
                           * suppressed together with the Trio offer itself
                           * during the public beta. */}
                          {isTrio && ENABLE_TRIO_OFFER_IN_BETA && (
                            <div className="border-t border-stone-200/80 bg-white/80 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-900/70">
                              <button
                                type="button"
                                data-testid="trio-copy-invite-btn"
                                onClick={() => void handleCopyTrioInvite()}
                                className="inline-flex min-h-[38px] w-full cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-extrabold text-stone-800 transition-colors hover:border-teal-600 hover:text-teal-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-teal-400 dark:hover:text-teal-300"
                              >
                                {trioInviteCopied ? (
                                  <>
                                    <Check
                                      className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                                      aria-hidden="true"
                                    />
                                    <span
                                      data-testid="trio-invite-copied-msg"
                                      className="text-emerald-700 dark:text-emerald-400"
                                    >
                                      تم نسخ دعوة الثلاثي (750 دج للتلميذ)
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                    <span>شارك مع زميلين (750 دج للتلميذ)</span>
                                  </>
                                )}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Active subscription metadata strip */}
                {isActive && (
                  <div
                    data-testid="subscription-active-meta"
                    className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-stone-200/80 pt-3.5 text-xs font-semibold text-stone-600 tabular-nums dark:border-slate-800 dark:text-slate-300"
                  >
                    <span>
                      الوسيلة:{' '}
                      <strong className="font-extrabold text-stone-950 dark:text-white">
                        {paidMethodMeta?.shortNameAr ?? '—'}
                      </strong>
                    </span>
                    <span aria-hidden="true" className="text-stone-300 dark:text-slate-700">
                      ·
                    </span>
                    <span>
                      المرجع:{' '}
                      <strong
                        dir="ltr"
                        data-testid="overview-masked-transaction-ref"
                        className="inline-block font-mono font-extrabold text-stone-950 dark:text-white"
                      >
                        {maskTransactionRef(subscription.transactionRef)}
                      </strong>
                    </span>
                    <span aria-hidden="true" className="text-stone-300 dark:text-slate-700">
                      ·
                    </span>
                    <span>
                      صالح إلى غاية (نهاية جوان · بعد الباك):{' '}
                      <strong className="font-extrabold text-emerald-700 dark:text-emerald-400">
                        {formatArabicShortDate(subscription.expiresAtIso)}
                      </strong>
                    </span>
                  </div>
                )}

                {/* Pending Payment Verification Ticket Card.
                 * VAGUE 3 (PAY-02): the ticket survives a close / a crash /
                 * a network cut. It shows the honest status (قيد المراجعة /
                 * مقبول / مرفوض), a COPYABLE reference, the verify button and
                 * an explicit cancel action. The success receipt is NEVER
                 * shown from this card. */}
                {!isActive && pendingTicket && (
                  <div
                    data-testid="pending-payment-ticket-card"
                    data-ticket-status={pendingTicket.status}
                    className="mt-4 space-y-2.5 rounded-xl border border-amber-300/90 bg-amber-50/80 p-3.5 dark:border-amber-500/40 dark:bg-amber-950/30"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-900 dark:text-amber-200">
                        <Clock className="h-4 w-4" aria-hidden="true" />
                        <span data-testid="pending-payment-status-label">
                          طلب تفعيل · {pendingTicketStatusLabelAr(pendingTicket.status)}
                        </span>
                      </span>
                      <span
                        dir="ltr"
                        data-testid="pending-payment-request-id"
                        className="rounded-md bg-white px-2 py-0.5 font-mono text-xs font-extrabold text-stone-900 dark:bg-slate-900 dark:text-amber-300"
                      >
                        {pendingTicket.requestId}
                      </span>
                    </div>

                    {/* Copyable reference (VAGUE 3 / PAY-02) */}
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-bold text-amber-900/90 dark:text-amber-200/90">
                        مرجع الطلب (يمكن نسخه):
                      </span>
                      <button
                        type="button"
                        data-testid="copy-pending-request-id-btn"
                        onClick={() => {
                          try {
                            void navigator.clipboard?.writeText(pendingTicket.requestId);
                          } catch {
                            // Clipboard may be restricted in preview iframes.
                          }
                        }}
                        className="inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-lg border border-amber-300 bg-white px-2 py-0.5 font-mono text-[11px] font-extrabold text-amber-900 transition-colors hover:bg-amber-100 dark:border-amber-600 dark:bg-slate-900 dark:text-amber-200"
                      >
                        <Copy className="h-3 w-3" aria-hidden="true" />
                        <span dir="ltr">{pendingTicket.requestId}</span>
                      </button>
                    </div>

                    {pendingTicket.payerLabel && (
                      <p className="text-[11px] font-bold text-amber-900/90 dark:text-amber-200/90">
                        الحساب المعمّى:{' '}
                        <span
                          dir="ltr"
                          data-testid="pending-payment-masked-payer"
                          className="inline-block font-mono font-extrabold"
                        >
                          {maskPayerLabelForDisplay(pendingTicket.payerLabel)}
                        </span>
                      </p>
                    )}
                    {pendingStatusMsg && (
                      <p className="text-xs font-semibold text-amber-900/90 dark:text-amber-100/90">
                        {pendingStatusMsg}
                      </p>
                    )}

                    {/* ACTIVATION GATE (VAGUE 3 / PAY-02) */}
                    {isActivating && (
                      <p
                        role="status"
                        data-testid="activation-pending-banner"
                        className="flex items-center gap-1.5 rounded-lg border border-teal-300 bg-teal-50/80 px-2.5 py-1.5 text-xs font-extrabold text-teal-950 dark:border-teal-600 dark:bg-teal-950/40 dark:text-teal-100"
                      >
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        <span>جارٍ التحقق والتفعيل…</span>
                      </p>
                    )}

                    {/* WAIT + RETRY (VAGUE 3 / PAY-02): no false success and
                     * never a new payment request. */}
                    {activationWaitMsg && (
                      <p
                        role="status"
                        data-testid="activation-wait-retry-notice"
                        className="rounded-lg border border-amber-300 bg-amber-50/90 px-2.5 py-1.5 text-xs font-bold text-amber-950 dark:border-amber-600 dark:bg-amber-950/40 dark:text-amber-100"
                      >
                        {activationWaitMsg}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={checkingTicket || isActivating}
                        data-testid="check-payment-status-btn"
                        onClick={() => void handleCheckPendingTicket()}
                        className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-1.5 text-xs font-extrabold text-white transition-colors hover:bg-amber-700 disabled:opacity-60 dark:bg-amber-500 dark:text-slate-950 dark:hover:bg-amber-400"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${checkingTicket ? 'animate-spin' : ''}`}
                          aria-hidden="true"
                        />
                        <span>تحقق من حالة التفعيل الآن</span>
                      </button>
                      <button
                        type="button"
                        disabled={checkingTicket || isActivating}
                        data-testid="cancel-pending-ticket-btn"
                        onClick={handleCancelPendingTicket}
                        className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-1.5 text-xs font-extrabold text-stone-700 transition-colors hover:bg-stone-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>إلغاء الطلب</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Official Server-Verified Activation Code Redemption Box */}
                {!isActive && (
                  <form
                    onSubmit={(e) => void handleRedeemActivationCode(e)}
                    data-testid="activation-code-form"
                    className="mt-4 space-y-2.5 border-t border-stone-200/80 pt-4 dark:border-slate-800"
                  >
                    <label
                      htmlFor="official-activation-code"
                      className="flex items-center gap-1.5 text-xs font-extrabold text-stone-800 dark:text-slate-100"
                    >
                      <KeyRound className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                      <span>لديك كود تفعيل رسمي؟ أدخله للفتح الفوري والموثّق</span>
                    </label>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        id="official-activation-code"
                        type="text"
                        dir="ltr"
                        autoComplete="off"
                        spellCheck={false}
                        data-lpignore="true"
                        data-testid="activation-code-input"
                        value={activationCodeInput}
                        disabled={isRedeemingCode}
                        onChange={(e) => {
                          setActivationCodeInput(e.target.value);
                          setCodeRedeemError(null);
                        }}
                        placeholder="KUNZ-XXXX-XXXX-XXXX"
                        className="min-h-[42px] flex-1 rounded-xl border border-stone-300 bg-[#FAFAF9] px-3.5 py-2 text-left font-mono text-sm font-extrabold uppercase tracking-wider text-stone-950 outline-none focus:border-teal-700 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-teal-400"
                      />
                      <button
                        type="submit"
                        disabled={isRedeemingCode}
                        data-testid="activation-code-submit-btn"
                        className="inline-flex min-h-[42px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-teal-700 disabled:opacity-60 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
                      >
                        {isRedeemingCode ? (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                        )}
                        <span>تحقّق وفعّل الكود</span>
                      </button>
                    </div>
                    {codeRedeemError && (
                      <p
                        role="alert"
                        data-testid="activation-code-error"
                        className="text-xs font-bold text-rose-600 dark:text-rose-400"
                      >
                        {codeRedeemError}
                      </p>
                    )}
                    <p className="text-[11px] font-medium text-stone-500 dark:text-slate-400">
                      اشتراكك محميّ على جهازك ويعمل دون إنترنت بعد التفعيل، مع نقل واحد مسموح في الموسم إلى هاتف جديد.
                    </p>
                  </form>
                )}

                {/* Primary Management Actions */}
                <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-stone-200/80 pt-4 dark:border-slate-800">
                  {!isActive ? (
                    <button
                      type="button"
                      data-testid="open-payment-gateway-btn"
                      onClick={handleStartPayment}
                      className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-center text-xs font-extrabold text-white transition-colors hover:bg-teal-800 sm:w-auto sm:px-5 sm:text-sm dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
                    >
                      <ShieldCheck className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
                      <span>
                        {selectedOffer.id === 'trio'
                          ? `طلب باقة الثلاثي (${formatDzd(selectedOffer.priceDzd)})`
                          : `إرسال وصل الدفع (${formatDzd(selectedOffer.priceDzd)})`}
                      </span>
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        data-testid="view-receipt-btn"
                        onClick={() => setScreen('receipt')}
                        className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-4 py-2 text-xs font-extrabold text-stone-800 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                      >
                        <ReceiptText className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>عرض وصل الدفع</span>
                      </button>

                      {!confirmCancel ? (
                        <button
                          type="button"
                          data-testid="cancel-subscription-btn"
                          onClick={() => setConfirmCancel(true)}
                          className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-white px-4 py-2 text-xs font-extrabold text-rose-700 transition-colors hover:bg-rose-50 dark:border-rose-500/35 dark:bg-slate-900 dark:text-rose-300 dark:hover:bg-rose-950/30"
                        >
                          <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>إلغاء الاشتراك والعودة للمجاني</span>
                        </button>
                      ) : (
                        <div
                          data-testid="cancel-subscription-confirm-box"
                          className="flex flex-wrap items-center gap-2 rounded-xl border border-rose-300 bg-rose-50/80 px-3 py-2 dark:border-rose-500/40 dark:bg-rose-950/30"
                        >
                          <span className="text-xs font-bold text-rose-900 dark:text-rose-200">
                            سيتم قفل المجال 2 والمجال 3 مجدداً. تبقى الوحدات 1 إلى 3 من المجال 1 مجانية دائماً، وتُقفل وحدتا المناعة والاتصال العصبي. هل تؤكد؟
                          </span>
                          <button
                            type="button"
                            data-testid="confirm-cancel-subscription-btn"
                            onClick={handleConfirmCancelSubscription}
                            className="min-h-[34px] cursor-pointer rounded-lg bg-rose-600 px-3 py-1 text-xs font-extrabold text-white transition-colors hover:bg-rose-700"
                          >
                            تأكيد الإلغاء
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmCancel(false)}
                            className="min-h-[34px] cursor-pointer rounded-lg border border-stone-300 bg-white px-3 py-1 text-xs font-bold text-stone-700 hover:bg-stone-100 dark:hover:bg-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                          >
                            تراجع
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* Algerian Parents WhatsApp Pitch Card (890 DA).
                 * VAGUE 3 (CONV-01): the card never advertises the Trio offer
                 * while the Trio pack is suspended in the public beta. */}
                {!isActive && (
                  <ParentsWhatsappPitchCard
                    offerId={resolvedOfferId}
                    requestedUnitTitleAr={requestedChapter?.titleAr ?? null}
                  />
                )}
              </section>

              {/* Domains 1, 2, 3 Lock/Unlock Status List.
               * VAGUE 3 (CONV-01): hidden in the focused chapter-unlock
               * context — the student sees only the requested chapter, the
               * free-units reminder and the 890 DA offer. */}
              {!isChapterUnlockContext && (
                <section
                  aria-label="حالة المجالات الدراسية 1 و 2 و 3"
                  data-testid="settings-units-status-list"
                  className="overflow-hidden rounded-2xl border border-stone-200 bg-white dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200/80 px-4 py-3 sm:px-5 dark:border-slate-800">
                    <h3 className="text-sm font-extrabold text-stone-950 dark:text-white">
                      حالة المجالات الدراسية (المجال 1 · المجال 2 · المجال 3)
                    </h3>
                    <span
                      data-testid="settings-units-unlocked-ratio"
                      className="text-xs font-bold text-stone-500 tabular-nums dark:text-slate-400"
                    >
                      {unlockSummary.unlockedCount} / {unlockSummary.totalCount} وحدة مفتوحة في المنهاج
                    </span>
                  </div>

                  <ul className="divide-y divide-stone-200/80 dark:divide-slate-800">
                    {managedDomains.map((dom) => {
                      const statusText = dom.isFreeTier
                        ? isActive
                          ? 'مفتوح بالكامل · 5 وحدات (و1–و3 مجانية دائماً)'
                          : 'و1–و3 مجانية · و4 و5 بالاشتراك'
                        : dom.isUnlocked
                          ? 'مفتوح · اشتراك مفعّل'
                          : 'مقفل · يتطلب الاشتراك';

                      return (
                        <li
                          key={dom.domainId}
                          data-testid={`settings-domain-row-${dom.domainNumber}`}
                          data-domain-unlocked={dom.isUnlocked ? 'true' : 'false'}
                          className="flex flex-col justify-between gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:px-5"
                        >
                          <div className="flex min-w-0 items-start gap-3">
                            <span
                              className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                                dom.isUnlocked
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                                  : 'bg-stone-100 text-stone-500 dark:bg-slate-800 dark:text-slate-400'
                              }`}
                            >
                              {dom.isUnlocked ? (
                                <LockOpen className="h-4.5 w-4.5" aria-hidden="true" />
                              ) : (
                                <Lock className="h-4.5 w-4.5" aria-hidden="true" />
                              )}
                            </span>

                            <div className="min-w-0 space-y-0.5">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-bold">
                                <span className="text-stone-500 dark:text-slate-400">
                                  {dom.codeAr} · {dom.trimesterAr}
                                </span>
                                <span aria-hidden="true" className="text-stone-300 dark:text-slate-600">
                                  ·
                                </span>
                                <span
                                  data-testid={`settings-domain-status-${dom.domainNumber}`}
                                  className={
                                    dom.isUnlocked
                                      ? 'text-emerald-700 dark:text-emerald-400'
                                      : 'text-amber-700 dark:text-amber-400'
                                  }
                                >
                                  {statusText}
                                </span>
                              </div>
                              <p className="text-sm font-extrabold text-stone-950 dark:text-white">
                                {dom.titleAr}
                              </p>
                              <p className="text-[11px] font-semibold text-stone-500 tabular-nums dark:text-slate-400">
                                {dom.unitsCount} وحدات دراسية · {dom.hours} سا في التدرّج الوطني
                              </p>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center justify-end">
                            {dom.isUnlocked ? (
                              <button
                                type="button"
                                data-testid={`settings-open-domain-${dom.domainNumber}`}
                                onClick={() => {
                                  onClose();
                                  onOpenUnlockedChapter(dom.domainId, dom.firstChapterId);
                                }}
                                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-1.5 text-xs font-extrabold text-stone-800 transition-colors hover:border-teal-600 hover:text-teal-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-teal-400 dark:hover:text-teal-300"
                              >
                                <span>فتح المجال</span>
                                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                data-testid={`settings-unlock-domain-${dom.domainNumber}`}
                                onClick={handleStartPayment}
                                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl bg-stone-900 px-3.5 py-1.5 text-xs font-extrabold text-white transition-colors hover:bg-teal-700 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
                              >
                                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>افتح بالاشتراك</span>
                              </button>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>

                  <div className="border-t border-stone-200/80 bg-stone-50/70 px-4 py-2.5 text-xs font-medium text-stone-600 sm:px-5 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                    {isActive
                      ? 'جميع المجالات الدراسية الثلاثة (5 وحدات بروتينات + 3 وحدات طاقة + 3 وحدات تكتونية) مفتوحة بالكامل. الوحدات 1 إلى 3 من المجال 1 مجانية دائماً، والوحدات المتبقية مفتوحة بفضل الاشتراك السنوي.'
                      : `الوحدات 1 إلى 3 من المجال 1 مجانية دائماً. تفعيل الاشتراك السنوي بـ ${formatDzd(ANNUAL_PLAN_PRICE_DZD)} يفتح — بعد مراجعة الإدارة — و4 (المناعة) و5 (الاتصال العصبي) والمجال 2 (3 وحدات) والمجال 3 (3 وحدات).`}
                  </div>
                </section>
              )}

              {/* Android APK v1 Anti-Piracy & 1-Season Device Transfer Card.
               * VAGUE 3 (CONV-01): hidden in the focused chapter-unlock
               * context — the Keystore / SQLCipher / device-transfer
               * technical panel is only reachable from the Settings menu. */}
              {!isChapterUnlockContext && (
                <section
                  aria-label="حماية APK ضد القرصنة ونقل الاشتراك إلى هاتف جديد"
                  data-testid="apk-security-transfer-card"
                  className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex flex-col justify-between gap-2.5 sm:flex-row sm:items-start">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-start gap-1.5 text-xs font-extrabold text-stone-950 dark:text-white">
                        <Smartphone
                          className="mt-0.5 h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400"
                          aria-hidden="true"
                        />
                        <span>بنية حماية v1 Android (APK) · عمل 100% دون إنترنت بعد التفعيل</span>
                      </div>
                      <p className="text-xs leading-relaxed text-stone-600 dark:text-slate-300">
                        اشتراكك محميّ ضد النسخ والمشاركة، ويعمل دون إنترنت بعد التفعيل.
                      </p>
                      {/* PATCH beta-rc2 Lot 4 — détails techniques repliés */}
                      <details className="group rounded-xl border border-stone-200/80 bg-stone-50/70 px-3 py-2 dark:border-slate-700 dark:bg-slate-800/60">
                        <summary className="cursor-pointer text-[11px] font-extrabold text-stone-600 dark:text-slate-300">
                          الأمان المتقدم
                        </summary>
                        <p className="mt-1.5 text-[11px] leading-relaxed text-stone-600 dark:text-slate-300">
                          تحقّق أولي مرن خلال ثانيتين عبر{' '}
                          <strong dir="ltr" className="font-mono font-bold text-stone-900 dark:text-white">
                            Play Integrity (BASIC)
                          </strong>{' '}
                          مع دعم هواتف Huawei دون Google Play، ثم شهادة{' '}
                          <strong dir="ltr" className="font-mono font-bold text-stone-900 dark:text-white">
                            Ed25519
                          </strong>{' '}
                          مقيّدة بجهازك ومفتاح{' '}
                          <strong dir="ltr" className="font-mono font-bold text-stone-900 dark:text-white">
                            SQLCipher
                          </strong>{' '}
                          يُختَم داخل{' '}
                          <strong dir="ltr" className="font-mono font-bold text-stone-900 dark:text-white">
                            Android Keystore
                          </strong>{' '}
                          لمنع مشاركة الأكواد أو فك التشفير على Telegram.
                        </p>
                      </details>
                    </div>

                    <button
                      type="button"
                      data-testid="apk-transfer-toggle-btn"
                      aria-expanded={showTransferForm}
                      onClick={() => {
                        setShowTransferForm((prev) => !prev);
                        setTransferError(null);
                      }}
                      className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-teal-300 bg-teal-50/80 px-3 py-1.5 text-xs font-extrabold text-teal-900 transition-colors hover:bg-teal-100 dark:border-teal-500/40 dark:bg-teal-500/15 dark:text-teal-200 dark:hover:bg-teal-500/25"
                    >
                      <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>نقل لهاتف جديد (1× في الموسم)</span>
                    </button>
                  </div>

                  {/* Live Offline Certificate / Policy Status Strip */}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-stone-200/80 pt-2.5 text-[11px] font-bold text-stone-600 tabular-nums dark:border-slate-800 dark:text-slate-300">
                    <span>
                      بصمة المفتاح العمومي:{' '}
                      <strong dir="ltr" className="font-mono font-extrabold text-stone-900 dark:text-white">
                        {apkSnapshot?.publicKeyFingerprint ?? apkConfig?.publicKeyFingerprint ?? 'Ed25519'}
                      </strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      سياسة النقل:{' '}
                      <strong className="font-extrabold text-teal-800 dark:text-teal-300">
                        {apkSnapshot
                          ? `${apkSnapshot.transfersUsed}/${apkSnapshot.maxTransfers} مستعمل`
                          : '1 نقل مسموح في الموسم'}
                      </strong>
                    </span>
                    {apkSnapshot && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          معرّف مفتاح الاشتراك:{' '}
                          <strong
                            dir="ltr"
                            data-testid="apk-sealed-key-id"
                            className="font-mono font-extrabold text-emerald-700 dark:text-emerald-400"
                          >
                            {apkSnapshot.sqlCipherKeyId}
                          </strong>
                        </span>
                      </>
                    )}
                  </div>

                  {showTransferForm && (
                    <form
                      onSubmit={(e) => void handleTransferLicenseToDevice(e)}
                      data-testid="apk-transfer-form"
                      className="space-y-2.5 rounded-xl border border-stone-200 bg-[#FAFAF9] p-3.5 dark:border-slate-800 dark:bg-slate-950/75"
                    >
                      <div className="space-y-0.5">
                        <label
                          htmlFor="apk-transfer-code-input"
                          className="block text-xs font-extrabold text-stone-900 dark:text-white"
                        >
                          غيّرت هاتفك أو فرمتّه قبل الباك؟ انقل اشتراكك مرة واحدة في الموسم:
                        </label>
                        <p className="text-[11px] font-medium text-stone-500 dark:text-slate-400">
                          عند تأكيد النقل يُلغى الترخيص تلقائياً على الهاتف السابق ويُصدَر ترخيص جديد لهذا الجهاز.
                        </p>
                      </div>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <input
                          id="apk-transfer-code-input"
                          type="text"
                          dir="ltr"
                          autoComplete="off"
                          spellCheck={false}
                          data-testid="apk-transfer-code-input"
                          value={transferCodeInput}
                          disabled={isTransferring}
                          onChange={(e) => {
                            setTransferCodeInput(e.target.value);
                            setTransferError(null);
                          }}
                          placeholder="KUNZ-XXXX-XXXX-XXXX"
                          className="min-h-[40px] flex-1 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-left font-mono text-sm font-extrabold uppercase tracking-wider text-stone-950 outline-none focus:border-teal-700 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:focus:border-teal-400"
                        />
                        <button
                          type="submit"
                          disabled={isTransferring}
                          data-testid="apk-transfer-submit-btn"
                          className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-teal-700 px-4 py-1.5 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 disabled:opacity-60 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
                        >
                          {isTransferring ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>تأكيد النقل وإلغاء القديم</span>
                        </button>
                      </div>

                      {transferError && (
                        <p
                          role="alert"
                          data-testid="apk-transfer-error"
                          className="text-xs font-bold text-rose-600 dark:text-rose-400"
                        >
                          {transferError}
                        </p>
                      )}
                    </form>
                  )}

                  {transferSuccessMsg && (
                    <p
                      role="status"
                      data-testid="apk-transfer-success"
                      className="rounded-xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-2 text-xs font-bold text-emerald-900 dark:border-emerald-500/35 dark:bg-emerald-950/35 dark:text-emerald-200"
                    >
                      {transferSuccessMsg}
                    </p>
                  )}
                </section>
              )}

              {/* Web Crypto AES-256-GCM Storage Encryption & Secure Logout Card.
               * VAGUE 3 (CONV-01): hidden in the focused chapter-unlock
               * context — the key-lifecycle / secure-logout technical panel
               * is only reachable from the Settings menu. */}
              {!isChapterUnlockContext && (
                <section
                  aria-label="تشفير التخزين المحلي وإدارة مفاتيح الجلسة"
                  data-testid="aes-gcm-security-card"
                  className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-teal-800 dark:text-teal-300">
                        <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>تشفير البيانات المحلية</span>
                      </div>
                      <p className="text-xs leading-relaxed text-stone-600 dark:text-slate-300">
                        تُشفَّر بيانات التقدّم والمحادثات في التخزين المحلي عبر{' '}
                        <strong dir="ltr" className="font-mono font-bold text-stone-900 dark:text-white">
                          {keyStatus.algorithm}
                        </strong>{' '}
                        بمفاتيح غير قابلة للاستخراج محفوظة في الذاكرة فقط (لا تُخزَّن المفاتيح أبداً في المتصفح وتُمحى فوراً عند تسجيل الخروج).
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={loggingOut}
                      data-testid="secure-logout-wipe-keys-btn"
                      onClick={() => void handleSecureLogoutAndWipeKeys()}
                      className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2 text-xs font-extrabold text-stone-800 transition-colors hover:border-rose-400 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-rose-500/50 dark:hover:bg-rose-950/30 dark:hover:text-rose-300"
                    >
                      {loggingOut ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      )}
                      <span>تسجيل الخروج ومسح مفاتيح التشفير</span>
                    </button>
                  </div>

                  {keysWipedMsg && (
                    <p
                      role="status"
                      data-testid="keys-wiped-confirmation"
                      className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-2 text-xs font-bold text-emerald-900 dark:border-emerald-500/35 dark:bg-emerald-950/35 dark:text-emerald-200"
                    >
                      {keysWipedMsg}
                    </p>
                  )}
                </section>
              )}
            </>
          )}

          {/* VIEW 2: SERVER-VERIFIED PAYMENT RECEIPT SUBMISSION (BaridiMob / Edahabia / CCP) */}
          {screen === 'payment' && (
            <form
              onSubmit={(e) => void handleSubmitPayment(e)}
              noValidate
              data-testid="simulated-payment-form"
              className="space-y-5"
            >
              {/* Security Verification Notice + Selected Option B Order Summary */}
              <div
                data-testid="payment-order-summary"
                className="flex flex-col justify-between gap-2 rounded-2xl border border-stone-200 bg-white p-4 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-start gap-2.5">
                  <Info
                    className="mt-0.5 h-4.5 w-4.5 shrink-0 text-teal-700 dark:text-teal-400"
                    aria-hidden="true"
                  />
                  <div className="space-y-0.5">
                    <p
                      data-testid="payment-selected-offer-title"
                      className="text-xs font-extrabold text-stone-950 dark:text-white"
                    >
                      {selectedOffer.titleAr} · بكالوريا علوم تجريبية
                    </p>
                    <p className="text-xs text-stone-500 dark:text-slate-400">
                      {selectedOffer.seats > 1
                        ? 'يشمل 3 أكواد تفعيل مستقلة شاملة لكل البرنامج والمنهجية (مؤهلة أيضاً للدفع عند الاستلام Stop-Desk Yalidine / ZR Express). لا يتم حفظ أرقام البطاقة الكاملة أو CVV.'
                        : 'يُرسل مرجع التحويل للإدارة للتحقق الرسمي قبل فتح الوحدات المقفلة والمنهجية الكاملة (لا يتم حفظ أرقام البطاقة الكاملة أو CVV).'}
                    </p>
                  </div>
                </div>
                <div className="shrink-0 text-right sm:text-left">
                  <span
                    data-testid="payment-selected-offer-price"
                    className="text-lg font-extrabold text-teal-800 tabular-nums dark:text-teal-300"
                  >
                    {formatDzd(selectedOffer.priceDzd)}
                  </span>
                  <span className="block text-[11px] font-semibold text-stone-500 tabular-nums dark:text-slate-400">
                    {selectedOffer.seats > 1
                      ? `${formatDzd(selectedOffer.pricePerStudentDzd)} للتلميذ · 3 رخص حتى نهاية جوان`
                      : /* VAGUE 3 (PAY-01): the misleading fixed "99 دج / شهر"
                         * display is replaced by the honest seasonal package
                         * label: one payment of 890 DA valid until 30 June of
                         * the current BAC season. */
                        seasonalPlanLabel}
                  </span>
                </div>
              </div>

              {/* PATCH beta-rc2 Lot 4 — Carte bénéficiaire (étape 1 du paiement) :
                  coordonnées pilotées par VITE_PAYMENT_* ; message bêta propre
                  si elles sont vides (aucun numéro inventé). */}
              <div
                data-testid="payment-beneficiary-card"
                className="space-y-2.5 rounded-2xl border border-teal-200/90 bg-teal-50/60 p-4 dark:border-teal-500/35 dark:bg-teal-950/30"
              >
                <p className="text-xs font-extrabold text-teal-950 sm:text-sm dark:text-teal-100">
                  حوّل {formatDzd(selectedOffer.priceDzd)} إلى هذا الحساب
                </p>
                {hasPaymentDetails ? (
                  <div className="space-y-2">
                    {paymentBeneficiary && (
                      <p className="text-xs font-bold text-teal-950 dark:text-teal-100">
                        المستفيد: {paymentBeneficiary}
                      </p>
                    )}
                    {paymentCcp && (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-stone-700 dark:text-slate-200">
                          CCP:{' '}
                          <strong dir="ltr" className="font-mono tabular-nums text-stone-950 dark:text-white">
                            {paymentCcp}
                          </strong>
                        </span>
                        <button
                          type="button"
                          data-testid="payment-copy-ccp"
                          onClick={() => void handleCopyPaymentDetail(paymentCcp)}
                          className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center rounded-xl border border-teal-300 bg-white px-3.5 text-xs font-extrabold text-teal-900 transition-colors hover:bg-teal-50 dark:border-teal-500/40 dark:bg-slate-900 dark:text-teal-200 dark:hover:bg-teal-950/50"
                        >
                          {paymentDetailCopied === paymentCcp ? 'تم النسخ' : 'نسخ'}
                        </button>
                      </div>
                    )}
                    {paymentRip && (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-stone-700 dark:text-slate-200">
                          RIP:{' '}
                          <strong dir="ltr" className="font-mono tabular-nums text-stone-950 dark:text-white">
                            {paymentRip}
                          </strong>
                        </span>
                        <button
                          type="button"
                          data-testid="payment-copy-rip"
                          onClick={() => void handleCopyPaymentDetail(paymentRip)}
                          className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center rounded-xl border border-teal-300 bg-white px-3.5 text-xs font-extrabold text-teal-900 transition-colors hover:bg-teal-50 dark:border-teal-500/40 dark:bg-slate-900 dark:text-teal-200 dark:hover:bg-teal-950/50"
                        >
                          {paymentDetailCopied === paymentRip ? 'تم النسخ' : 'نسخ'}
                        </button>
                      </div>
                    )}
                    {paymentSupportWhatsapp && (
                      <a
                        href={`https://wa.me/${paymentSupportWhatsapp}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-testid="payment-support-whatsapp"
                        className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-teal-700 px-4 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
                      >
                        إرسال الوصل عبر واتساب
                      </a>
                    )}
                  </div>
                ) : (
                  <p className="text-xs font-semibold leading-relaxed text-teal-900 dark:text-teal-100">
                    معلومات الحساب الرسمية ستظهر هنا قريباً — مرحلة الدفع التجريبية مفتوحة للمدعوين حالياً.
                    يمكنك أيضاً تفعيل اشتراكك عبر كود التفعيل من الإدارة.
                  </p>
                )}
              </div>

              {/* Payment Method Selector */}
              <fieldset className="space-y-2.5">
                <legend className="text-xs font-extrabold text-stone-600 dark:text-slate-300">
                  1. اختر وسيلة الدفع
                </legend>

                <div
                  role="radiogroup"
                  aria-label="خيارات الدفع المتاحة"
                  className="grid grid-cols-1 gap-2.5 sm:grid-cols-3"
                >
                  {PAYMENT_METHODS.map((method) => {
                    const Icon = METHOD_ICON[method.id];
                    const selected = selectedMethod === method.id;
                    return (
                      <button
                        key={method.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        data-testid={`payment-method-${method.id}`}
                        disabled={isProcessing}
                        onClick={() => handleSelectMethod(method.id)}
                        className={`flex min-h-[82px] cursor-pointer flex-col justify-between rounded-2xl border p-3.5 text-right transition-colors disabled:opacity-60 ${
                          selected
                            ? 'border-teal-700 bg-teal-50/70 text-stone-950 ring-1 ring-teal-700/30 dark:border-teal-400 dark:bg-teal-950/40 dark:text-white'
                            : 'border-stone-200 bg-white text-stone-800 hover:border-stone-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                              selected
                                ? 'bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950'
                                : 'bg-stone-100 text-stone-700 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                          </span>
                          {method.recommended && (
                            <span className="text-[11px] font-extrabold text-teal-700 dark:text-teal-400">
                              الأكثر استخداماً
                            </span>
                          )}
                        </div>
                        <div className="pt-2">
                          <span className="block text-sm font-extrabold">
                            {method.shortNameAr}
                          </span>
                          <span className="mt-0.5 block text-[11px] leading-snug text-stone-500 dark:text-slate-400">
                            {method.subtitleAr}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              {/* Dynamic Payment Details Form */}
              <div className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-stone-200/80 pb-3 dark:border-slate-800">
                  <span className="text-xs font-extrabold text-stone-800 dark:text-slate-100">
                    2. بيانات التحويل عبر {activeMethodMeta.nameAr}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-700 dark:text-teal-400">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>توثيق آمن عبر الخادم</span>
                  </span>
                </div>

                {/* Privacy & Sensitive Data Masking Guarantee */}
                <div
                  data-testid="payment-privacy-shield-banner"
                  className="mb-4 flex items-start gap-2.5 rounded-xl border border-teal-200/90 bg-teal-50/70 px-3.5 py-2.5 text-xs font-semibold leading-relaxed text-teal-950 dark:border-teal-800/70 dark:bg-teal-950/35 dark:text-teal-100"
                >
                  <ShieldCheck
                    className="mt-0.5 h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400"
                    aria-hidden="true"
                  />
                  <span>
                    تعمية جزئية وحماية كاملة للخصوصية: لا يُطلب رقم البطاقة الكامل (16 رقماً) أو رمز CVV أبداً، وتُعمّى الأرقام الحساسة تلقائياً عند مغادرة الحقل، ولا يُخزَّن أي رقم بطاقة أو حساب في التخزين المحلي على الجهاز، مع مسح فوري عند الإغلاق أو الإرسال.
                  </span>
                </div>

                {/* Full-PAN Paste Protection Alert */}
                {panGuardWarning && (
                  <div
                    role="alert"
                    data-testid="pan-guard-warning"
                    className="mb-4 flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-bold leading-relaxed text-amber-950 dark:border-amber-500/45 dark:bg-amber-950/40 dark:text-amber-100"
                  >
                    <ShieldAlert
                      className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400"
                      aria-hidden="true"
                    />
                    <span>{panGuardWarning}</span>
                  </div>
                )}

                {/* BaridiMob Fields */}
                {selectedMethod === 'baridimob' && (
                  <div className="space-y-3.5">
                    <div>
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <label
                          htmlFor="baridimob-phone"
                          className="block text-xs font-extrabold text-stone-700 dark:text-slate-200"
                        >
                          رقم الهاتف المرتبط بحساب بريدي موب
                        </label>
                        {fields.baridimobPhone && (
                          <button
                            type="button"
                            data-testid="toggle-mask-baridimobPhone"
                            onClick={() => toggleFieldReveal('baridimobPhone')}
                            aria-label={
                              revealedFields.baridimobPhone
                                ? 'إخفاء رقم الهاتف وتفعيل التعمية الجزئية'
                                : 'إظهار رقم الهاتف كاملاً'
                            }
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-bold text-teal-700 transition-colors hover:bg-teal-50 dark:text-teal-400 dark:hover:bg-teal-950/50"
                          >
                            {revealedFields.baridimobPhone ? (
                              <>
                                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>تعمية</span>
                              </>
                            ) : (
                              <>
                                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>إظهار</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                      <input
                        id="baridimob-phone"
                        type="text"
                        dir="ltr"
                        inputMode="numeric"
                        autoComplete="off"
                        spellCheck={false}
                        data-lpignore="true"
                        placeholder="0550123456"
                        value={getDisplayFieldValue('baridimobPhone')}
                        disabled={isProcessing}
                        onFocus={() => setFocusedField('baridimobPhone')}
                        onBlur={() =>
                          setFocusedField((cur) =>
                            cur === 'baridimobPhone' ? null : cur,
                          )
                        }
                        onChange={(e) =>
                          updateField('baridimobPhone', e.target.value)
                        }
                        aria-invalid={Boolean(fieldErrors.baridimobPhone)}
                        className={`min-h-[44px] w-full rounded-xl border bg-[#FAFAF9] px-3.5 py-2 text-left font-mono text-sm font-bold text-stone-950 transition-colors outline-none focus:border-teal-700 dark:bg-slate-950 dark:text-white dark:focus:border-teal-400 ${
                          fieldErrors.baridimobPhone
                            ? 'border-rose-500'
                            : 'border-stone-300 dark:border-slate-700'
                        }`}
                      />
                      {fields.baridimobPhone && (
                        <p className="mt-1 flex items-center justify-between text-[11px] font-semibold text-stone-500 dark:text-slate-400">
                          <span>الصيغة المعمّاة للعرض:</span>
                          <span
                            dir="ltr"
                            data-testid="masked-preview-baridimobPhone"
                            className="font-mono font-extrabold text-stone-700 dark:text-slate-200"
                          >
                            {maskPhoneNumber(fields.baridimobPhone)}
                          </span>
                        </p>
                      )}
                      {fieldErrors.baridimobPhone && (
                        <p
                          role="alert"
                          data-testid="error-baridimobPhone"
                          className="mt-1 text-xs font-bold text-rose-600 dark:text-rose-400"
                        >
                          {fieldErrors.baridimobPhone}
                        </p>
                      )}
                    </div>

                    <div>
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <label
                          htmlFor="baridimob-rip"
                          className="block text-xs font-extrabold text-stone-700 dark:text-slate-200"
                        >
                          رقم الهوية البريدية (RIP · 20 رقماً)
                        </label>
                        {fields.baridimobRip && (
                          <button
                            type="button"
                            data-testid="toggle-mask-baridimobRip"
                            onClick={() => toggleFieldReveal('baridimobRip')}
                            aria-label={
                              revealedFields.baridimobRip
                                ? 'إخفاء رقم RIP وتفعيل التعمية الجزئية'
                                : 'إظهار رقم RIP كاملاً'
                            }
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-bold text-teal-700 transition-colors hover:bg-teal-50 dark:text-teal-400 dark:hover:bg-teal-950/50"
                          >
                            {revealedFields.baridimobRip ? (
                              <>
                                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>تعمية</span>
                              </>
                            ) : (
                              <>
                                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>إظهار</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                      <input
                        id="baridimob-rip"
                        type="text"
                        dir="ltr"
                        inputMode="numeric"
                        autoComplete="off"
                        spellCheck={false}
                        data-lpignore="true"
                        placeholder="00799999001234567890"
                        value={getDisplayFieldValue('baridimobRip')}
                        disabled={isProcessing}
                        onFocus={() => setFocusedField('baridimobRip')}
                        onBlur={() =>
                          setFocusedField((cur) =>
                            cur === 'baridimobRip' ? null : cur,
                          )
                        }
                        onChange={(e) =>
                          updateField('baridimobRip', e.target.value)
                        }
                        aria-invalid={Boolean(fieldErrors.baridimobRip)}
                        className={`min-h-[44px] w-full rounded-xl border bg-[#FAFAF9] px-3.5 py-2 text-left font-mono text-sm font-bold text-stone-950 transition-colors outline-none focus:border-teal-700 dark:bg-slate-950 dark:text-white dark:focus:border-teal-400 ${
                          fieldErrors.baridimobRip
                            ? 'border-rose-500'
                            : 'border-stone-300 dark:border-slate-700'
                        }`}
                      />
                      {fields.baridimobRip && (
                        <p className="mt-1 flex items-center justify-between text-[11px] font-semibold text-stone-500 dark:text-slate-400">
                          <span>الصيغة المعمّاة للعرض:</span>
                          <span
                            dir="ltr"
                            data-testid="masked-preview-baridimobRip"
                            className="font-mono font-extrabold text-stone-700 dark:text-slate-200"
                          >
                            {maskRipNumber(fields.baridimobRip)}
                          </span>
                        </p>
                      )}
                      {fieldErrors.baridimobRip && (
                        <p
                          role="alert"
                          data-testid="error-baridimobRip"
                          className="mt-1 text-xs font-bold text-rose-600 dark:text-rose-400"
                        >
                          {fieldErrors.baridimobRip}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* Edahabia Manual Transfer Receipt Fields (No Full PAN / Expiry / CVV Collected) */}
                {selectedMethod === 'edahabia' && (
                  <div className="space-y-3.5">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="sm:col-span-2">
                        <label
                          htmlFor="edahabia-receipt-ref"
                          className="mb-1.5 block text-xs font-extrabold text-stone-700 dark:text-slate-200"
                        >
                          رقم وصل أو مرجع تحويل الذهبية
                        </label>
                        <input
                          id="edahabia-receipt-ref"
                          type="text"
                          dir="ltr"
                          autoComplete="off"
                          spellCheck={false}
                          data-lpignore="true"
                          placeholder="EDH-2026-449102"
                          maxLength={48}
                          value={fields.edahabiaReceiptRef}
                          disabled={isProcessing}
                          onChange={(e) =>
                            updateField('edahabiaReceiptRef', e.target.value)
                          }
                          aria-invalid={Boolean(fieldErrors.edahabiaReceiptRef)}
                          className={`min-h-[44px] w-full rounded-xl border bg-[#FAFAF9] px-3.5 py-2 text-left font-mono text-sm font-bold text-stone-950 transition-colors outline-none focus:border-teal-700 dark:bg-slate-950 dark:text-white dark:focus:border-teal-400 ${
                            fieldErrors.edahabiaReceiptRef
                              ? 'border-rose-500'
                              : 'border-stone-300 dark:border-slate-700'
                          }`}
                        />
                        {fieldErrors.edahabiaReceiptRef && (
                          <p
                            role="alert"
                            className="mt-1 text-xs font-bold text-rose-600 dark:text-rose-400"
                          >
                            {fieldErrors.edahabiaReceiptRef}
                          </p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="edahabia-last4"
                          className="mb-1.5 block text-xs font-extrabold text-stone-700 dark:text-slate-200"
                        >
                          آخر 4 أرقام فقط
                        </label>
                        <input
                          id="edahabia-last4"
                          type="text"
                          dir="ltr"
                          inputMode="numeric"
                          autoComplete="off"
                          spellCheck={false}
                          data-lpignore="true"
                          placeholder="4321"
                          value={fields.edahabiaLast4}
                          disabled={isProcessing}
                          onChange={(e) =>
                            updateField('edahabiaLast4', e.target.value)
                          }
                          aria-invalid={Boolean(fieldErrors.edahabiaLast4)}
                          className={`min-h-[44px] w-full rounded-xl border bg-[#FAFAF9] px-3.5 py-2 text-left font-mono text-sm font-bold text-stone-950 transition-colors outline-none focus:border-teal-700 dark:bg-slate-950 dark:text-white dark:focus:border-teal-400 ${
                            fieldErrors.edahabiaLast4
                              ? 'border-rose-500'
                              : 'border-stone-300 dark:border-slate-700'
                          }`}
                        />
                        {fieldErrors.edahabiaLast4 && (
                          <p
                            role="alert"
                            className="mt-1 text-xs font-bold text-rose-600 dark:text-rose-400"
                          >
                            {fieldErrors.edahabiaLast4}
                          </p>
                        )}
                      </div>
                    </div>

                    {fields.edahabiaLast4 && (
                      <div className="flex items-center justify-between rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-xs dark:border-slate-800 dark:bg-slate-950/70">
                        <span className="font-semibold text-stone-600 dark:text-slate-400">
                          معاينة البطاقة المعمّاة:
                        </span>
                        <span
                          dir="ltr"
                          data-testid="masked-preview-edahabiaLast4"
                          className="font-mono font-extrabold tracking-wider text-stone-900 dark:text-teal-300"
                        >
                          {maskCardNumberOrLast4(fields.edahabiaLast4)}
                        </span>
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor="edahabia-holder"
                        className="mb-1.5 block text-xs font-extrabold text-stone-700 dark:text-slate-200"
                      >
                        اسم صاحب التحويل
                      </label>
                      <input
                        id="edahabia-holder"
                        type="text"
                        autoComplete="off"
                        spellCheck={false}
                        data-lpignore="true"
                        placeholder="مثال: أمين بن علي"
                        maxLength={60}
                        value={fields.edahabiaHolderName}
                        disabled={isProcessing}
                        onChange={(e) =>
                          updateField('edahabiaHolderName', e.target.value)
                        }
                        aria-invalid={Boolean(fieldErrors.edahabiaHolderName)}
                        className={`min-h-[44px] w-full rounded-xl border bg-[#FAFAF9] px-3.5 py-2 text-right text-sm font-bold text-stone-950 transition-colors outline-none focus:border-teal-700 dark:bg-slate-950 dark:text-white dark:focus:border-teal-400 ${
                          fieldErrors.edahabiaHolderName
                            ? 'border-rose-500'
                            : 'border-stone-300 dark:border-slate-700'
                        }`}
                      />
                      {fieldErrors.edahabiaHolderName && (
                        <p
                          role="alert"
                          className="mt-1 text-xs font-bold text-rose-600 dark:text-rose-400"
                        >
                          {fieldErrors.edahabiaHolderName}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* CCP Fields */}
                {selectedMethod === 'ccp' && (
                  <div className="space-y-3.5">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="sm:col-span-2">
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                          <label
                            htmlFor="ccp-account"
                            className="block text-xs font-extrabold text-stone-700 dark:text-slate-200"
                          >
                            رقم الحساب البريدي (CCP)
                          </label>
                          {fields.ccpAccount && (
                            <button
                              type="button"
                              data-testid="toggle-mask-ccpAccount"
                              onClick={() => toggleFieldReveal('ccpAccount')}
                              aria-label={
                                revealedFields.ccpAccount
                                  ? 'إخفاء رقم CCP وتفعيل التعمية الجزئية'
                                  : 'إظهار رقم CCP كاملاً'
                              }
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-bold text-teal-700 transition-colors hover:bg-teal-50 dark:text-teal-400 dark:hover:bg-teal-950/50"
                            >
                              {revealedFields.ccpAccount ? (
                                <>
                                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>تعمية</span>
                                </>
                              ) : (
                                <>
                                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>إظهار</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
                        <input
                          id="ccp-account"
                          type="text"
                          dir="ltr"
                          inputMode="numeric"
                          autoComplete="off"
                          spellCheck={false}
                          data-lpignore="true"
                          placeholder="12345678"
                          value={getDisplayFieldValue('ccpAccount')}
                          disabled={isProcessing}
                          onFocus={() => setFocusedField('ccpAccount')}
                          onBlur={() =>
                            setFocusedField((cur) =>
                              cur === 'ccpAccount' ? null : cur,
                            )
                          }
                          onChange={(e) =>
                            updateField('ccpAccount', e.target.value)
                          }
                          aria-invalid={Boolean(fieldErrors.ccpAccount)}
                          className={`min-h-[44px] w-full rounded-xl border bg-[#FAFAF9] px-3.5 py-2 text-left font-mono text-sm font-bold text-stone-950 transition-colors outline-none focus:border-teal-700 dark:bg-slate-950 dark:text-white dark:focus:border-teal-400 ${
                            fieldErrors.ccpAccount
                              ? 'border-rose-500'
                              : 'border-stone-300 dark:border-slate-700'
                          }`}
                        />
                        {fieldErrors.ccpAccount && (
                          <p
                            role="alert"
                            className="mt-1 text-xs font-bold text-rose-600 dark:text-rose-400"
                          >
                            {fieldErrors.ccpAccount}
                          </p>
                        )}
                      </div>

                      <div>
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                          <label
                            htmlFor="ccp-key"
                            className="block text-xs font-extrabold text-stone-700 dark:text-slate-200"
                          >
                            المفتاح (Clé)
                          </label>
                          {fields.ccpKey && (
                            <button
                              type="button"
                              data-testid="toggle-mask-ccpKey"
                              onClick={() => toggleFieldReveal('ccpKey')}
                              aria-label={
                                revealedFields.ccpKey
                                  ? 'إخفاء مفتاح CCP'
                                  : 'إظهار مفتاح CCP'
                              }
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-1.5 py-0.5 text-[11px] font-bold text-teal-700 transition-colors hover:bg-teal-50 dark:text-teal-400 dark:hover:bg-teal-950/50"
                            >
                              {revealedFields.ccpKey ? (
                                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                              ) : (
                                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                            </button>
                          )}
                        </div>
                        <input
                          id="ccp-key"
                          type="text"
                          dir="ltr"
                          inputMode="numeric"
                          autoComplete="off"
                          spellCheck={false}
                          data-lpignore="true"
                          placeholder="42"
                          maxLength={2}
                          value={getDisplayFieldValue('ccpKey')}
                          disabled={isProcessing}
                          onFocus={() => setFocusedField('ccpKey')}
                          onBlur={() =>
                            setFocusedField((cur) =>
                              cur === 'ccpKey' ? null : cur,
                            )
                          }
                          onChange={(e) => updateField('ccpKey', e.target.value)}
                          aria-invalid={Boolean(fieldErrors.ccpKey)}
                          className={`min-h-[44px] w-full rounded-xl border bg-[#FAFAF9] px-3.5 py-2 text-left font-mono text-sm font-bold text-stone-950 transition-colors outline-none focus:border-teal-700 dark:bg-slate-950 dark:text-white dark:focus:border-teal-400 ${
                            fieldErrors.ccpKey
                              ? 'border-rose-500'
                              : 'border-stone-300 dark:border-slate-700'
                          }`}
                        />
                        {fieldErrors.ccpKey && (
                          <p
                            role="alert"
                            className="mt-1 text-xs font-bold text-rose-600 dark:text-rose-400"
                          >
                            {fieldErrors.ccpKey}
                          </p>
                        )}
                      </div>
                    </div>

                    {(fields.ccpAccount || fields.ccpKey) && (
                      <div className="flex items-center justify-between rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-xs dark:border-slate-800 dark:bg-slate-950/70">
                        <span className="font-semibold text-stone-600 dark:text-slate-400">
                          معاينة الحساب المعمّى:
                        </span>
                        <span
                          dir="ltr"
                          data-testid="masked-preview-ccpAccount"
                          className="font-mono font-extrabold text-stone-900 dark:text-teal-300"
                        >
                          CCP {maskCcpAccount(fields.ccpAccount) || '••••'} /{' '}
                          {maskCcpKey(fields.ccpKey) || '••'}
                        </span>
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor="ccp-receipt"
                        className="mb-1.5 block text-xs font-extrabold text-stone-700 dark:text-slate-200"
                      >
                        رقم وصل الحوالة البريدية
                      </label>
                      <input
                        id="ccp-receipt"
                        type="text"
                        dir="ltr"
                        autoComplete="off"
                        spellCheck={false}
                        data-lpignore="true"
                        placeholder="DZ-2026-88412"
                        value={fields.ccpReceiptRef}
                        disabled={isProcessing}
                        onChange={(e) =>
                          updateField('ccpReceiptRef', e.target.value)
                        }
                        aria-invalid={Boolean(fieldErrors.ccpReceiptRef)}
                        className={`min-h-[44px] w-full rounded-xl border bg-[#FAFAF9] px-3.5 py-2 text-left font-mono text-sm font-bold text-stone-950 transition-colors outline-none focus:border-teal-700 dark:bg-slate-950 dark:text-white dark:focus:border-teal-400 ${
                          fieldErrors.ccpReceiptRef
                            ? 'border-rose-500'
                            : 'border-stone-300 dark:border-slate-700'
                        }`}
                      />
                      {fieldErrors.ccpReceiptRef && (
                        <p
                          role="alert"
                          className="mt-1 text-xs font-bold text-rose-600 dark:text-rose-400"
                        >
                          {fieldErrors.ccpReceiptRef}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {serverPaymentError && (
                <p
                  role="alert"
                  data-testid="payment-server-error"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-700 dark:border-rose-500/35 dark:bg-rose-950/30 dark:text-rose-300"
                >
                  {serverPaymentError}
                </p>
              )}

              {/* Submit Bar */}
              <div className="flex flex-col-reverse items-stretch justify-between gap-2.5 sm:flex-row sm:items-center">
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={handleBackToOverviewFromPayment}
                  className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-extrabold text-stone-700 transition-colors hover:bg-stone-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  رجوع للإعدادات
                </button>

                <button
                  type="submit"
                  data-testid="payment-submit-btn"
                  disabled={isProcessing}
                  aria-busy={isProcessing}
                  className="inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-teal-700 px-6 py-2.5 text-sm font-extrabold text-white transition-colors hover:bg-teal-800 disabled:cursor-wait disabled:opacity-80 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
                >
                  {isProcessing ? (
                    <>
                      <Loader2 className="h-4.5 w-4.5 animate-spin" aria-hidden="true" />
                      <span>جاري إرسال الوصل للتحقق الأمني...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
                      <span>
                        إرسال الوصل للتحقق الرسمي ({formatDzd(selectedOffer.priceDzd)})
                      </span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* ==============================================================
           * VIEW 3: PAYMENT SUCCESS RECEIPT & UNLOCK CONFIRMATION
           * ============================================================ */}
          {screen === 'receipt' && (
            <div data-testid="payment-success-receipt" className="space-y-4">
              <div className="rounded-2xl border border-emerald-300/80 bg-emerald-50/70 p-5 text-right dark:border-emerald-500/35 dark:bg-emerald-950/30">
                <div className="flex items-start gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950">
                    <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <div className="space-y-1">
                    <h3 className="text-base font-extrabold text-emerald-950 sm:text-lg dark:text-emerald-100">
                      تمت العملية بنجاح وتم فتح جميع المجالات الدراسية!
                    </h3>
                    <p className="text-xs leading-relaxed text-emerald-900/90 dark:text-emerald-200/90">
                      أصبح اشتراكك السنوي مفعّلاً الآن في التطبيق، وتم فتح المجال 2 (التحولات الطاقوية) والمجال 3 (التكتونية العامة) وكافة الوحدات الـ 11 بشكل فوري.
                    </p>
                  </div>
                </div>
              </div>

              {/* Structured Receipt Metadata (Partially Masked by Default) */}
              <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between gap-2 border-b border-stone-200/80 px-4 py-3 text-xs font-extrabold text-stone-600 sm:px-5 dark:border-slate-800 dark:text-slate-300">
                  <span>تفاصيل وصل الاشتراك الموثّق (بيانات معمّاة)</span>
                  {subscription.transactionRef && (
                    <button
                      type="button"
                      data-testid="toggle-mask-receipt-ref"
                      onClick={() => setRevealReceiptRef((prev) => !prev)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-bold text-teal-700 transition-colors hover:bg-teal-50 dark:text-teal-400 dark:hover:bg-teal-950/50"
                    >
                      {revealReceiptRef ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>إخفاء المرجع</span>
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>إظهار المرجع</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
                <dl className="divide-y divide-stone-200/80 text-xs sm:text-sm dark:divide-slate-800">
                  <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-5">
                    <dt className="font-semibold text-stone-500 dark:text-slate-400">
                      رقم المرجع
                    </dt>
                    <dd
                      dir="ltr"
                      data-testid="receipt-transaction-ref"
                      className="font-mono font-extrabold text-stone-950 dark:text-white"
                    >
                      {revealReceiptRef
                        ? subscription.transactionRef ?? '—'
                        : maskTransactionRef(subscription.transactionRef)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-5">
                    <dt className="font-semibold text-stone-500 dark:text-slate-400">
                      وسيلة الدفع
                    </dt>
                    <dd className="font-extrabold text-stone-950 dark:text-white">
                      {paidMethodMeta?.nameAr ?? '—'}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-5">
                    <dt className="font-semibold text-stone-500 dark:text-slate-400">
                      الحساب / الهاتف (معمّى)
                    </dt>
                    <dd
                      dir="ltr"
                      data-testid="receipt-masked-payer"
                      className="font-mono font-bold text-stone-800 dark:text-slate-200"
                    >
                      {maskPayerLabelForDisplay(subscription.payerLabel)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-5">
                    <dt className="font-semibold text-stone-500 dark:text-slate-400">
                      المبلغ المدفوع
                    </dt>
                    <dd className="font-extrabold text-teal-800 tabular-nums dark:text-teal-300">
                      {formatDzd(subscription.priceDzd)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-5">
                    <dt className="font-semibold text-stone-500 dark:text-slate-400">
                      صلاحية الاشتراك (حتى بعد البكالوريا)
                    </dt>
                    <dd className="font-extrabold text-emerald-700 tabular-nums dark:text-emerald-400">
                      {formatArabicShortDate(subscription.activatedAtIso)} ←{' '}
                      {formatArabicShortDate(subscription.expiresAtIso)} (نهاية جوان)
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Live Confirmation of Unlocked Domains 1, 2, 3 */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-stone-200 bg-white px-4 py-3 text-xs font-extrabold dark:border-slate-800 dark:bg-slate-900">
                {managedDomains.map((dom) => (
                  <span
                    key={dom.domainId}
                    className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400"
                  >
                    <LockOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {dom.codeAr}: {dom.shortAr} (مفتوح)
                    </span>
                  </span>
                ))}
              </div>

              <div className="flex flex-col-reverse items-stretch justify-between gap-2.5 sm:flex-row sm:items-center">
                <div className="flex flex-wrap items-center gap-2">
                  {/* VAGUE 3 (CONV-01): the offline-pack download shortcut is
                   * hidden in the focused chapter-unlock context — the
                   * technical "Stockage" panel is not reachable there, so
                   * offering the shortcut would strand the student on a
                   * screen with no way back. */}
                  {!isChapterUnlockContext && (
                    <button
                      type="button"
                      data-testid="receipt-go-storage-btn"
                      onClick={() => setScreen('storage')}
                      className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-teal-700/25 bg-teal-50 px-3.5 py-2 text-xs font-extrabold text-teal-800 transition-colors hover:bg-teal-100 dark:border-teal-500/30 dark:bg-teal-500/15 dark:text-teal-300 dark:hover:bg-teal-500/25"
                    >
                      <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>تحميل الحزمة أوفلاين (أقل من 1 م.ب)</span>
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="receipt-go-overview-btn"
                    onClick={() => setScreen('overview')}
                    className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-extrabold text-stone-800 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                  >
                    عرض حالة الاشتراك
                  </button>
                </div>

                {requestedChapter ? (
                  <button
                    type="button"
                    data-testid="receipt-open-requested-unit-btn"
                    onClick={() => {
                      onClose();
                      onOpenUnlockedChapter(
                        requestedChapter.domainId,
                        requestedChapter.id,
                      );
                    }}
                    className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
                  >
                    <span>افتح {requestedDomain?.codeAr ?? requestedChapter.officialUnitNum} الآن</span>
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid="receipt-done-btn"
                    onClick={onClose}
                    className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
                  >
                    <span>العودة للتعلم الآن</span>
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
