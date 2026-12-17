// src/lib/subscriptionEngine.ts
// Pure logic & localStorage persistence for the Annual Subscription Manager
// and Simulated Algerian Payment Gateway (BaridiMob, Edahabia, CCP).

import {
  NATIONAL_DOMAINS,
  PROGRAM_CHAPTERS,
  getProgramChapter,
  type DomainId,
  type ProgramChapterId,
} from '../data/nationalProgramData.ts';
import type { UnitId } from './curriculumEngine.ts';
import { purgeUnsafePaymentDataFromStorage } from './sensitivePaymentMasker.ts';
import {
  INTERACTIVE_NETWORK_TIMEOUT_MS,
  fetchWithInteractiveTimeout,
} from './clickLatencyBudget.ts';
import {
  APK_NETWORK_TIMEOUT_MS,
  ApkLicenseNetworkError,
  fetchWithApkTimeout,
  isNativeApkRuntime,
  resolveLicenseApiUrl,
} from './apkNetworkUtils.ts';

export type PaymentMethodId = 'baridimob' | 'edahabia' | 'ccp';
export type SubscriptionPaymentMethod = PaymentMethodId | 'activation_code';
export type SubscriptionStatus = 'free' | 'active';

export interface SubscriptionState {
  status: SubscriptionStatus;
  planId: 'annual_bac_svt';
  priceDzd: number;
  activatedAtIso: string | null;
  expiresAtIso: string | null;
  paymentMethod: SubscriptionPaymentMethod | null;
  transactionRef: string | null;
  payerLabel: string | null;
  /** True ONLY when validated by the backend cryptographic entitlement service */
  serverVerified: boolean;
  /**
   * True ONLY when the entitlement derives from a locally verified, Ed25519
   * signed, device-bound APK license (offline proof). It is NEVER set for a
   * backend-validated paid entitlement, and it is checked against a separate
   * module-private grant registry so it cannot be forged from localStorage.
   */
  offlineProof?: boolean;
  /** Server-issued license ID (required alongside serverVerified to unlock Domains 2 & 3) */
  entitlementId: string | null;
  /** Cryptographic proof seal returned by POST /api/entitlement/validate */
  validationSeal?: string | null;
  /** Timestamp of the most recent successful backend token validation */
  lastServerValidatedAtIso?: string | null;
  devicesUsed?: number;
  maxDevices?: number;
}

export interface ServerSubscriptionValidationResult {
  valid: boolean;
  unlockedDomains: DomainId[];
  state: SubscriptionState;
  validationSeal?: string;
  validatedAtIso?: string;
  reason?: string;
}

interface VerifiedGrantRecord {
  seal: string;
  expiresAtMs: number;
  validatedAtMs: number;
}

/**
 * Non-forgable module-private registry of active server-validated entitlements.
 * Client-side edits to localStorage or manually crafted SubscriptionState objects
 * cannot insert entries here; only a successful backend validation response can.
 */
const verifiedServerGrants = new Map<string, VerifiedGrantRecord>();

/**
 * Non-forgable module-private registry of LOCALLY proven (Ed25519 signed,
 * device-bound APK license) entitlements.
 *
 * This is the offline counterpart of `verifiedServerGrants`. It exists so a
 * student in airplane mode keeps full access to the chapters already downloaded
 * on the device, WITHOUT weakening the backend-verified paid path: a state
 * flagged `serverVerified` can only match a server grant, and a state flagged
 * `offlineProof` can only match an offline grant. LocalStorage/DevTools edits
 * can never insert an entry here.
 */
const verifiedOfflineGrants = new Map<string, VerifiedGrantRecord>();

export const ENTITLEMENT_VALIDATE_ENDPOINT = '/api/entitlement/validate';

export function registerServerVerifiedGrant(
  entitlementId: string,
  validationSeal: string,
  expiresAtIso: string,
  validatedAtMs: number = Date.now(),
): void {
  const expiresAtMs = new Date(expiresAtIso).getTime();
  if (!entitlementId || !validationSeal || Number.isNaN(expiresAtMs)) return;
  verifiedServerGrants.set(entitlementId, {
    seal: validationSeal,
    expiresAtMs,
    validatedAtMs,
  });
}

/**
 * Registers a locally proven entitlement (Ed25519 signed device license).
 * Called ONLY after `verifyActiveApkLicenseOnOpen` succeeded, i.e. after the
 * signature, the device binding and the expiration date were all verified
 * locally without any network access.
 */
export function registerOfflineSignedGrant(
  entitlementId: string,
  validationSeal: string,
  expiresAtIso: string,
  validatedAtMs: number = Date.now(),
): void {
  const expiresAtMs = new Date(expiresAtIso).getTime();
  if (!entitlementId || !validationSeal || Number.isNaN(expiresAtMs)) return;
  verifiedOfflineGrants.set(entitlementId, {
    seal: validationSeal,
    expiresAtMs,
    validatedAtMs,
  });
}

export function clearVerifiedServerGrants(): void {
  verifiedServerGrants.clear();
}

export function clearOfflineSignedGrants(): void {
  verifiedOfflineGrants.clear();
}

export interface PaymentMethodMeta {
  id: PaymentMethodId;
  nameAr: string;
  shortNameAr: string;
  subtitleAr: string;
  recommended?: boolean;
  refPrefix: string;
}

export interface PaymentFormFields {
  // BaridiMob
  baridimobPhone: string;
  baridimobRip: string;
  // Edahabia (manual receipt verification — full PAN, expiry, and CVV are NEVER collected)
  edahabiaReceiptRef: string;
  edahabiaLast4: string;
  edahabiaHolderName: string;
  // CCP
  ccpAccount: string;
  ccpKey: string;
  ccpReceiptRef: string;
}

export interface PaymentValidationResult {
  valid: boolean;
  errors: Partial<Record<keyof PaymentFormFields, string>>;
}

export interface ManagedUnitAccess {
  chapterId: ProgramChapterId;
  unitNumber: 1 | 2 | 3;
  code: string;
  officialUnitNum: string;
  titleAr: string;
  shortAr: string;
  hours: number;
  isFreeTier: boolean;
  isUnlocked: boolean;
}

export interface ManagedDomainAccess {
  domainId: DomainId;
  domainNumber: 1 | 2 | 3;
  codeAr: string;
  titleAr: string;
  shortAr: string;
  trimesterAr: string;
  hours: number;
  unitsCount: number;
  firstChapterId: ProgramChapterId;
  isFreeTier: boolean;
  isUnlocked: boolean;
}

export const SUBSCRIPTION_STORAGE_KEY = 'kunz_annual_subscription_v1';
/** Option B (100% Volume): Individual All-Inclusive Season Pass under the 1,000 DA psychological threshold */
export const ANNUAL_PLAN_PRICE_DZD = 890;
export const INDIVIDUAL_MONTHLY_EQUIV_DZD = 99;
/** Option B Pack Trio: 3 independent all-inclusive licenses (750 DA/student, saves 420 DA) */
export const TRIO_PLAN_PRICE_DZD = 2250;
export const TRIO_PLAN_SEATS = 3;
export const TRIO_PRICE_PER_STUDENT_DZD = 750;
export const TRIO_SAVINGS_DZD =
  ANNUAL_PLAN_PRICE_DZD * TRIO_PLAN_SEATS - TRIO_PLAN_PRICE_DZD;

export type SubscriptionOfferId = 'individual' | 'trio';

/**
 * VAGUE 3 (CONV-01) — Feature flag for the "Pack Trio" offer.
 *
 * The Trio pack is SUSPENDED for the public beta: the offer selector, its
 * recap and its parent invitation are hidden from every student-facing
 * surface. The server-side implementation and the typing are intentionally
 * left untouched so the offer can be re-enabled in v1.2 by flipping this flag
 * back to `true`.
 *
 * The explicit `: boolean` annotation is REQUIRED: without it TypeScript
 * narrows the constant to the literal `false` and every `&& ENABLE_TRIO_OFFER_IN_BETA`
 * branch is reported as unreachable / always-false by the compiler.
 */
export const ENABLE_TRIO_OFFER_IN_BETA: boolean = false;

export interface SubscriptionOfferSpec {
  id: SubscriptionOfferId;
  titleAr: string;
  kickerAr: string;
  subtitleAr: string;
  priceDzd: number;
  seats: number;
  pricePerStudentDzd: number;
  monthlyEquivDzd: number;
  savingsDzd: number;
  recommended?: boolean;
  codEligible: boolean;
  paymentChannelsAr: string;
  featuresAr: readonly string[];
}

/**
 * Subscription runs for the BAC academic season and ends on June 30
 * (end of June, right after the BAC exam).
 *
 * IMPORTANT (VAGUE 3 / PAY-01): these two constants MUST be declared BEFORE
 * `SUBSCRIPTION_OFFERS`, because the offers array calls
 * `getSeasonalPlanLabelAr()` at module-evaluation time and that helper reads
 * them. Declaring them later would trigger a temporal-dead-zone crash at
 * application startup.
 */
export const BAC_SEASON_EXPIRY_MONTH_INDEX = 5; // June (0-indexed)
export const BAC_SEASON_EXPIRY_DAY = 30;

export const SUBSCRIPTION_OFFERS: ReadonlyArray<SubscriptionOfferSpec> = [
  {
    id: 'individual',
    titleAr: 'الاشتراك الفردي الشامل',
    kickerAr: 'دفعة واحدة · موسم BAC كامل · بلا اشتراك شهري',
    subtitleAr: getSeasonalPlanLabelAr(),
    priceDzd: ANNUAL_PLAN_PRICE_DZD,
    seats: 1,
    pricePerStudentDzd: ANNUAL_PLAN_PRICE_DZD,
    monthlyEquivDzd: INDIVIDUAL_MONTHLY_EQUIV_DZD,
    savingsDzd: 0,
    recommended: true,
    codEligible: false,
    paymentChannelsAr: 'إرسال الوصل، والتفعيل خلال أقل من ساعتين بعد التحقق من الوصل · بريدي موب / الذهبية / CCP',
    featuresAr: [
      'كل البرنامج (11 وحدة كاملة) والعمل بدون إنترنت',
      'المنهجية التفاعلية الكاملة + الباكالوريات التجريبية والحوليات',
      'صالح لموسم البكالوريا كاملاً حتى نهاية جوان',
    ],
  },
  {
    id: 'trio',
    titleAr: 'باقة الثلاثي · 3 رخص شاملة',
    kickerAr: 'وفّر 420 دج · 3 أكواد مستقلة',
    subtitleAr: '750 دج لكل تلميذ بدل 890 دج',
    priceDzd: TRIO_PLAN_PRICE_DZD,
    seats: TRIO_PLAN_SEATS,
    pricePerStudentDzd: TRIO_PRICE_PER_STUDENT_DZD,
    monthlyEquivDzd: 83,
    savingsDzd: TRIO_SAVINGS_DZD,
    codEligible: true,
    paymentChannelsAr:
      'بريدي موب / الذهبية / CCP + مؤهلة للدفع عند الاستلام (Stop-Desk)',
    featuresAr: [
      '3 أكواد تفعيل مستقلة شاملة لكل الوحدات والمنهجية',
      'توفير 420 دج مقارنة بـ 3 اشتراكات فردية (2,670 دج)',
      'الباقة الوحيدة المؤهلة للدفع عند الاستلام (Yalidine / ZR Express)',
    ],
  },
] as const;

export function getSubscriptionOffer(
  offerId: SubscriptionOfferId,
): SubscriptionOfferSpec {
  return (
    SUBSCRIPTION_OFFERS.find((offer) => offer.id === offerId) ??
    SUBSCRIPTION_OFFERS[0]
  );
}

export function buildTrioShareInviteTextAr(): string {
  return 'السلام عليكم! تطبيق كوتش سينا (BAC علوم تجريبية) يوفّر باقة الثلاثي بـ 2,250 دج لـ 3 تلاميذ (750 دج فقط لكل واحد بدل 890 دج)، شاملة لكل الوحدات الـ 11 والمنهجية التفاعلية والباكالوريات التجريبية حتى نهاية جوان. واش نشاركوا فيها في ثلاثة؟';
}

/** Free tier grants open entry to Domain 1 (units u1..u3 free; u4 Immunity & u5 Nervous require subscription) */
export const FREE_TIER_DOMAIN_IDS: readonly DomainId[] = ['d1'] as const;
/** Free tier chapter IDs (Units 1, 2, and 3 of Domain 1 only; u4 & u5 require active subscription) */
export const FREE_TIER_CHAPTER_IDS: readonly ProgramChapterId[] = [
  'u1',
  'u2',
  'u3',
] as const;

/** Legacy tracked chapter IDs kept for backwards compatibility */
export const CORE_TRACKED_CHAPTER_IDS: readonly ProgramChapterId[] = [
  'u1',
  'u2',
  'u3',
] as const;

export const PAYMENT_METHODS: ReadonlyArray<PaymentMethodMeta> = [
  {
    id: 'baridimob',
    nameAr: 'بريدي موب (BaridiMob)',
    shortNameAr: 'بريدي موب',
    subtitleAr: 'التفعيل خلال أقل من ساعتين بعد التحقق من الوصل',
    recommended: true,
    refPrefix: 'BM',
  },
  {
    id: 'edahabia',
    nameAr: 'البطاقة الذهبية (Edahabia)',
    shortNameAr: 'البطاقة الذهبية',
    subtitleAr: 'تأكيد التحويل عبر رقم الوصل وآخر 4 أرقام فقط (دون طلب رقم البطاقة الكامل أو CVV)',
    refPrefix: 'EDH',
  },
  {
    id: 'ccp',
    nameAr: 'حوالة بريدية (CCP)',
    shortNameAr: 'حوالة CCP',
    subtitleAr: 'التفعيل خلال أقل من ساعتين بعد التحقق من الوصل',
    refPrefix: 'CCP',
  },
];

export const PAYMENT_METHOD_MAP: Record<PaymentMethodId, PaymentMethodMeta> =
  Object.fromEntries(PAYMENT_METHODS.map((m) => [m.id, m])) as Record<
    PaymentMethodId,
    PaymentMethodMeta
  >;

export function createEmptyPaymentFields(): PaymentFormFields {
  return {
    baridimobPhone: '',
    baridimobRip: '',
    edahabiaReceiptRef: '',
    edahabiaLast4: '',
    edahabiaHolderName: '',
    ccpAccount: '',
    ccpKey: '',
    ccpReceiptRef: '',
  };
}

export function createDemoPaymentFields(
  method: PaymentMethodId,
): PaymentFormFields {
  const base = createEmptyPaymentFields();
  if (method === 'baridimob') {
    return {
      ...base,
      baridimobPhone: '0550123456',
      baridimobRip: '00799999001234567890',
    };
  }
  if (method === 'edahabia') {
    return {
      ...base,
      edahabiaReceiptRef: 'EDH-2026-449102',
      edahabiaLast4: '4321',
      edahabiaHolderName: 'أمين بن علي',
    };
  }
  return {
    ...base,
    ccpAccount: '12345678',
    ccpKey: '42',
    ccpReceiptRef: 'DZ-2026-88412',
  };
}

export function createDefaultSubscriptionState(): SubscriptionState {
  return {
    status: 'free',
    planId: 'annual_bac_svt',
    priceDzd: ANNUAL_PLAN_PRICE_DZD,
    activatedAtIso: null,
    expiresAtIso: null,
    paymentMethod: null,
    transactionRef: null,
    payerLabel: null,
    serverVerified: false,
    entitlementId: null,
    validationSeal: null,
    lastServerValidatedAtIso: null,
    devicesUsed: 0,
    maxDevices: 2,
  };
}

/**
 * Computes the end-of-June (30 June, 23:59:59 UTC) expiration date for the current BAC academic season:
 * - Purchases from July 1 to Dec 31 of year Y expire on June 30 of year Y + 1 (after that season's BAC).
 * - Purchases from Jan 1 to June 30 of year Y expire on June 30 of year Y (after that season's BAC).
 */
export function computeBacSeasonExpiry(now: Date = new Date()): Date {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  const targetYear = month <= BAC_SEASON_EXPIRY_MONTH_INDEX ? year : year + 1;
  return new Date(
    Date.UTC(
      targetYear,
      BAC_SEASON_EXPIRY_MONTH_INDEX,
      BAC_SEASON_EXPIRY_DAY,
      23,
      59,
      59,
      0,
    ),
  );
}

export function getBacSeasonExpiryLabelAr(now: Date = new Date()): string {
  const expiry = computeBacSeasonExpiry(now);
  return `30 جوان ${expiry.getUTCFullYear()}`;
}

/**
 * VAGUE 3 (PAY-01) — Single source of truth for the student-facing offer copy.
 *
 * Replaces the misleading fixed "99 دج / شهر" display with the honest seasonal
 * package wording: one single payment of 890 DA valid until 30 June of the
 * current BAC season.
 */
export function getSeasonalPlanLabelAr(now: Date = new Date()): string {
  return `باقة البكالوريا • ${formatDzd(
    ANNUAL_PLAN_PRICE_DZD,
  )} دفعة واحدة • صالحة حتى ${getBacSeasonExpiryLabelAr(now)}`;
}

/**
 * Entitlement gate.
 *
 * Two INDEPENDENT proof channels, never mixed:
 *  - `serverVerified === true`  -> must match a backend-issued grant.
 *  - `offlineProof === true`     -> must match a locally verified (Ed25519,
 *                                   device-bound) APK license grant.
 *
 * A state that declares neither is never active, even if it carries a
 * hand-crafted `validationSeal` (anti-tamper).
 */
export function isSubscriptionActive(
  state: SubscriptionState,
  now: Date = new Date(),
): boolean {
  if (state.status !== 'active') return false;
  if (!state.entitlementId || state.entitlementId.trim().length < 4) return false;
  if (!state.validationSeal || state.validationSeal.trim().length < 8) return false;
  if (!state.expiresAtIso) return false;

  const grant =
    state.serverVerified === true
      ? verifiedServerGrants.get(state.entitlementId)
      : state.offlineProof === true
        ? verifiedOfflineGrants.get(state.entitlementId)
        : null;
  if (!grant || grant.seal !== state.validationSeal) {
    return false;
  }

  const expiresMs = new Date(state.expiresAtIso).getTime();
  if (Number.isNaN(expiresMs)) return false;
  const effectiveExpiryMs = Math.min(expiresMs, grant.expiresAtMs);
  return now.getTime() <= effectiveExpiryMs;
}

export function isDomainUnlocked(
  domainId: DomainId,
  state: SubscriptionState,
  now: Date = new Date(),
): boolean {
  if (FREE_TIER_DOMAIN_IDS.includes(domainId)) return true;
  return isSubscriptionActive(state, now);
}

export function isChapterUnlocked(
  chapterId: ProgramChapterId,
  state: SubscriptionState,
  now: Date = new Date(),
): boolean {
  if (FREE_TIER_CHAPTER_IDS.includes(chapterId)) return true;
  return isSubscriptionActive(state, now);
}

export function isUnitUnlocked(
  unitId: UnitId,
  state: SubscriptionState,
  now: Date = new Date(),
): boolean {
  // u1..u3 are free tier; u4 (Immunity), u5 (Nervous Communication), and u6 (Energy) require active subscription
  if (unitId === 'u1' || unitId === 'u2' || unitId === 'u3') return true;
  return isSubscriptionActive(state, now);
}

export function getDomainsAccessList(
  state: SubscriptionState,
): ManagedDomainAccess[] {
  return NATIONAL_DOMAINS.map((dom, idx) => ({
    domainId: dom.id,
    domainNumber: (idx + 1) as 1 | 2 | 3,
    codeAr: dom.codeAr,
    titleAr: dom.titleAr,
    shortAr: dom.shortAr,
    trimesterAr: dom.trimesterAr,
    hours: dom.hours,
    unitsCount: dom.chapterIds.length,
    firstChapterId: dom.chapterIds[0],
    isFreeTier: FREE_TIER_DOMAIN_IDS.includes(dom.id),
    isUnlocked: isDomainUnlocked(dom.id, state),
  }));
}

export function getCoreUnitsAccessList(
  state: SubscriptionState,
): ManagedUnitAccess[] {
  return CORE_TRACKED_CHAPTER_IDS.map((chapterId, idx) => {
    const ch = getProgramChapter(chapterId);
    const isFreeTier = FREE_TIER_CHAPTER_IDS.includes(chapterId);
    return {
      chapterId,
      unitNumber: (idx + 1) as 1 | 2 | 3,
      code: ch.code,
      officialUnitNum: ch.officialUnitNum,
      titleAr: ch.titleAr,
      shortAr: ch.shortAr,
      hours: ch.hours,
      isFreeTier,
      isUnlocked: isChapterUnlocked(chapterId, state),
    };
  });
}

export function getProgramUnlockSummary(state: SubscriptionState): {
  unlockedCount: number;
  lockedCount: number;
  totalCount: number;
} {
  const totalCount = PROGRAM_CHAPTERS.length;
  const unlockedCount = PROGRAM_CHAPTERS.filter((ch) =>
    isChapterUnlocked(ch.id, state),
  ).length;
  return {
    unlockedCount,
    lockedCount: totalCount - unlockedCount,
    totalCount,
  };
}

function stripDigits(raw: string): string {
  return raw.replace(/\D/g, '');
}

const FORBIDDEN_PAYMENT_FIELD_KEY_PATTERN =
  /^(cardnumber|card_number|pan|fullpan|full_pan|cvv|cvc|ccv|cvv2|cvc2|securitycode|security_code|expiry|expirydate|expiry_date|expmonth|exp_month|expyear|exp_year|pin|edahabiacardnumber|edahabia_card_number|edahabiacvv|edahabia_cvv|edahabiaexpiry|edahabia_expiry)$/i;

const EMBEDDED_CVV_PATTERN =
  /(?:\b(?:cvv2?|cvc2?|ccv|security[\s_-]?code|pin)\s*[:=#-]?\s*\d{3,4}\b|(?:رمز\s*الأمان|الرقم\s*السري)\s*[:=#-]?\s*\d{3,4})/i;

const KNOWN_CARD_BIN_REGEX =
  /^(?:6280|5022|6046|6278|4\d{3}|5[1-5]\d{2}|222[1-9]|22[3-9]\d|2[3-6]\d{2}|27[01]\d|2720|3[47]\d{2}|6011|65\d{2})/;

function isValidLuhnSequence(digits: string): boolean {
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let d = digits.charCodeAt(i) - 48;
    if (d < 0 || d > 9) return false;
    if (shouldDouble) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

function containsCardPanSequence(raw: string): boolean {
  if (!raw || typeof raw !== 'string') return false;
  const matches = raw.match(/(?<![0-9A-Fa-f])\d(?:[\s-]?\d){12,18}(?![0-9A-Fa-f])/g);
  if (!matches) return false;
  for (const candidate of matches) {
    const digits = candidate.replace(/\D/g, '');
    if (digits.length < 13 || digits.length > 19) continue;
    if (digits.startsWith('00799999')) continue;
    if (isValidLuhnSequence(digits) || KNOWN_CARD_BIN_REGEX.test(digits)) {
      return true;
    }
  }
  return false;
}

/**
 * Checks whether an incoming payment payload object attempts to transmit forbidden
 * full card numbers, CVV/CVC security codes, PINs, or card expiry dates.
 */
export function hasForbiddenCardOrCvvFields(rawInput: unknown): boolean {
  if (!rawInput || typeof rawInput !== 'object') return false;
  for (const [key, val] of Object.entries(rawInput as Record<string, unknown>)) {
    if (FORBIDDEN_PAYMENT_FIELD_KEY_PATTERN.test(key)) {
      if (val !== undefined && val !== null && String(val).trim().length > 0) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Redacts full Edahabia/CIB/bank card PANs, CVV/CVC codes, 20-digit Algerian RIPs,
 * and raw CCP account+key pairs from any free-text string before storage or display.
 */
export function sanitizeAndMaskPaymentText(raw: string): string {
  if (!raw || typeof raw !== 'string') return '';

  let safe = raw;

  // 1. Strip any CVV / CVC / CCV / PIN mentions completely
  safe = safe.replace(
    /\b(?:cvv2?|cvc2?|ccv|security[\s_-]?code|pin)\s*[:=#-]?\s*\d{3,4}\b/gi,
    '[محجوب]',
  );
  safe = safe.replace(/(?:رمز\s*الأمان|الرقم\s*السري)\s*[:=#-]?\s*\d{3,4}/g, '[محجوب]');

  // 2. Mask any 20-digit Algerian RIP (BaridiMob / Algérie Poste)
  safe = safe.replace(/(?<!\d)00799999\d{12}(?!\d)/g, (rip) => `RIP ••••${rip.slice(-6)}`);

  // 3. Mask any full 13–19 digit card PAN (Edahabia 6280..., CIB, Visa, Mastercard)
  safe = safe.replace(/(?<![0-9A-Fa-f])\d(?:[\s-]?\d){12,18}(?![0-9A-Fa-f])/g, (match) => {
    const digits = match.replace(/\D/g, '');
    if (
      digits.length >= 13 &&
      digits.length <= 19 &&
      !digits.startsWith('00799999') &&
      (isValidLuhnSequence(digits) || KNOWN_CARD_BIN_REGEX.test(digits))
    ) {
      return `•••• •••• •••• ${digits.slice(-4)}`;
    }
    return match;
  });

  // 4. Mask raw CCP account + 2-digit Clé combinations (e.g. "12345678 / 42", "12345678 clé 42")
  safe = safe.replace(
    /\b(?:ccp\s*[:#-]?\s*)?(\d{6,10})\s*(?:\/|cl[eé]\s*[:#-]?|مفتاح\s*[:#-]?)\s*(\d{2})\b/gi,
    (_match, account: string) => `CCP ••••${account.slice(-4)} / ••`,
  );

  // 5. Mask unmasked 10-digit Algerian phone numbers
  safe = safe.replace(/(?<!\d)0[567]\d{8}(?!\d)/g, (phone) => `${phone.slice(0, 4)} •••• ${phone.slice(-2)}`);

  return safe.replace(/\s{2,}/g, ' ').trim();
}

/**
 * Extracts and sanitizes strictly allowlisted payment fields for server/client processing.
 * Automatically drops any forbidden card PAN / CVV / expiry properties and ensures
 * Edahabia keeps at most the final 4 digits.
 */
export function sanitizePaymentFieldsForProcessing(
  method: PaymentMethodId,
  rawInput: unknown,
): {
  fields: PaymentFormFields;
  hadForbiddenCardFields: boolean;
} {
  const hadForbiddenCardFields = hasForbiddenCardOrCvvFields(rawInput);
  const rawFields = (
    rawInput && typeof rawInput === 'object' ? rawInput : {}
  ) as Partial<PaymentFormFields>;

  const base = createEmptyPaymentFields();

  if (method === 'baridimob') {
    return {
      hadForbiddenCardFields,
      fields: {
        ...base,
        baridimobPhone:
          typeof rawFields.baridimobPhone === 'string'
            ? stripDigits(rawFields.baridimobPhone).slice(0, 10)
            : '',
        baridimobRip:
          typeof rawFields.baridimobRip === 'string'
            ? stripDigits(rawFields.baridimobRip).slice(0, 20)
            : '',
      },
    };
  }

  if (method === 'edahabia') {
    const rawLast4 = typeof rawFields.edahabiaLast4 === 'string' ? rawFields.edahabiaLast4 : '';
    const last4Digits = stripDigits(rawLast4);
    const rawReceipt =
      typeof rawFields.edahabiaReceiptRef === 'string' ? rawFields.edahabiaReceiptRef : '';
    const rawHolder =
      typeof rawFields.edahabiaHolderName === 'string' ? rawFields.edahabiaHolderName : '';

    return {
      hadForbiddenCardFields:
        hadForbiddenCardFields ||
        last4Digits.length > 4 ||
        containsCardPanSequence(rawLast4) ||
        containsCardPanSequence(rawReceipt) ||
        containsCardPanSequence(rawHolder) ||
        EMBEDDED_CVV_PATTERN.test(rawReceipt) ||
        EMBEDDED_CVV_PATTERN.test(rawHolder),
      fields: {
        ...base,
        edahabiaReceiptRef: sanitizeAndMaskPaymentText(rawReceipt).slice(0, 48),
        // Never keep more than the trailing 4 digits even if a full PAN was pasted
        edahabiaLast4: last4Digits.slice(-4),
        edahabiaHolderName: sanitizeAndMaskPaymentText(rawHolder).slice(0, 60),
      },
    };
  }

  const rawCcpAccount = typeof rawFields.ccpAccount === 'string' ? rawFields.ccpAccount : '';
  const rawCcpKey = typeof rawFields.ccpKey === 'string' ? rawFields.ccpKey : '';
  const rawCcpReceipt = typeof rawFields.ccpReceiptRef === 'string' ? rawFields.ccpReceiptRef : '';

  return {
    hadForbiddenCardFields:
      hadForbiddenCardFields ||
      containsCardPanSequence(rawCcpAccount) ||
      containsCardPanSequence(rawCcpReceipt) ||
      EMBEDDED_CVV_PATTERN.test(rawCcpReceipt),
    fields: {
      ...base,
      ccpAccount: containsCardPanSequence(rawCcpAccount)
        ? ''
        : stripDigits(rawCcpAccount).slice(0, 10),
      ccpKey: stripDigits(rawCcpKey).slice(0, 2),
      ccpReceiptRef: sanitizeAndMaskPaymentText(rawCcpReceipt).slice(0, 40),
    },
  };
}

export function formatEdahabiaLast4(raw: string): string {
  return stripDigits(raw).slice(0, 4);
}

export function validatePaymentInput(
  method: PaymentMethodId,
  fields: PaymentFormFields,
): PaymentValidationResult {
  const errors: Partial<Record<keyof PaymentFormFields, string>> = {};

  if (method === 'baridimob') {
    const phone = stripDigits(fields.baridimobPhone);
    if (!/^0[567]\d{8}$/.test(phone)) {
      errors.baridimobPhone =
        'أدخل رقم هاتف جزائري صحيح مكوّن من 10 أرقام (يبدأ بـ 05 أو 06 أو 07).';
    }
    const rip = stripDigits(fields.baridimobRip);
    if (rip.length !== 20 || !rip.startsWith('00799999')) {
      errors.baridimobRip =
        'رقم الـ RIP يجب أن يتكوّن من 20 رقماً ويبدأ بـ 00799999.';
    }
  } else if (method === 'edahabia') {
    const receiptRef = fields.edahabiaReceiptRef.trim();
    if (containsCardPanSequence(receiptRef) || EMBEDDED_CVV_PATTERN.test(receiptRef)) {
      errors.edahabiaReceiptRef =
        'يُمنع إدخال رقم البطاقة الكامل أو رمز CVV في مرجع الوصل. أدخل رقم الوصل فقط.';
    } else if (receiptRef.length < 6 || receiptRef.length > 48) {
      errors.edahabiaReceiptRef =
        'أدخل رقم وصل أو مرجع تحويل الذهبية (6 رموز على الأقل).';
    }
    const last4 = stripDigits(fields.edahabiaLast4);
    if (containsCardPanSequence(fields.edahabiaLast4) || last4.length !== 4) {
      errors.edahabiaLast4 =
        'أدخل آخر 4 أرقام فقط من البطاقة الذهبية (لا تدخل رقم البطاقة الكامل).';
    }
    const holder = fields.edahabiaHolderName.trim();
    if (containsCardPanSequence(holder) || EMBEDDED_CVV_PATTERN.test(holder)) {
      errors.edahabiaHolderName =
        'يُمنع إدخال رقم البطاقة أو رمز الأمان (CVV) في حقل الاسم.';
    } else if (holder.length < 3) {
      errors.edahabiaHolderName = 'أدخل اسم صاحب التحويل (3 أحرف على الأقل).';
    }
  } else if (method === 'ccp') {
    const ccp = stripDigits(fields.ccpAccount);
    if (containsCardPanSequence(fields.ccpAccount) || ccp.length < 6 || ccp.length > 10) {
      errors.ccpAccount = 'رقم حساب CCP يجب أن يتكوّن من 6 إلى 10 أرقام.';
    }
    const key = stripDigits(fields.ccpKey);
    if (key.length !== 2) {
      errors.ccpKey = 'المفتاح (Clé) يتكوّن من رقمين بالضبط.';
    }
    const ccpRef = fields.ccpReceiptRef.trim();
    if (containsCardPanSequence(ccpRef) || EMBEDDED_CVV_PATTERN.test(ccpRef)) {
      errors.ccpReceiptRef =
        'يُمنع إدخال أرقام بطاقات أو رمز CVV في مرجع الحوالة البريدية.';
    } else if (ccpRef.length < 6) {
      errors.ccpReceiptRef =
        'أدخل رقم وصل الدفع أو مرجع الحوالة (6 رموز على الأقل).';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function buildMaskedPayerLabel(
  method: PaymentMethodId,
  fields: PaymentFormFields,
): string {
  if (method === 'baridimob') {
    const phone = stripDigits(fields.baridimobPhone);
    return `${phone.slice(0, 4)} •••• ${phone.slice(-2)}`;
  }
  if (method === 'edahabia') {
    const last4 = stripDigits(fields.edahabiaLast4).slice(-4);
    const padded = '•'.repeat(Math.max(0, 4 - last4.length)) + last4;
    return `•••• •••• •••• ${padded}`;
  }
  const ccp = stripDigits(fields.ccpAccount);
  const tail = ccp.slice(-4);
  const paddedTail = '•'.repeat(Math.max(0, 4 - tail.length)) + tail;
  return `CCP ••••${paddedTail} / ••`;
}

export function buildSafeReceiptSummary(
  method: PaymentMethodId,
  fields: PaymentFormFields,
): string {
  if (method === 'baridimob') {
    const rip = stripDigits(fields.baridimobRip);
    return `RIP ••••${rip.slice(-6)}`;
  }
  if (method === 'edahabia') {
    const ref = sanitizeAndMaskPaymentText(fields.edahabiaReceiptRef).slice(0, 40);
    const holder = sanitizeAndMaskPaymentText(fields.edahabiaHolderName).slice(0, 32);
    return `وصل الذهبية: ${ref} (${holder || 'صاحب التحويل'})`;
  }
  // For CCP, also scrub any accidental repetition of the full CCP account number inside the receipt ref
  const rawCcpAccount = stripDigits(fields.ccpAccount);
  let safeCcpRef = sanitizeAndMaskPaymentText(fields.ccpReceiptRef);
  if (rawCcpAccount.length >= 6) {
    safeCcpRef = safeCcpRef.split(rawCcpAccount).join(`••••${rawCcpAccount.slice(-4)}`);
  }
  return `وصل CCP: ${safeCcpRef.slice(0, 40)}`;
}

/**
 * Constructs a verified SubscriptionState strictly from a server-signed entitlement payload
 * and registers its cryptographic validation seal in module-private memory.
 */
export function buildServerVerifiedSubscriptionState(input: {
  entitlementId: string;
  activatedAtIso: string | null;
  expiresAtIso: string;
  paymentMethod: SubscriptionPaymentMethod | null;
  transactionRef: string | null;
  payerLabel: string | null;
  validationSeal?: string;
  validatedAtIso?: string;
  devicesUsed?: number;
  maxDevices?: number;
}): SubscriptionState {
  const seal =
    input.validationSeal && input.validationSeal.trim().length >= 8
      ? input.validationSeal.trim()
      : `seal_${input.entitlementId}_${input.expiresAtIso}`;
  const validatedAtIso = input.validatedAtIso ?? new Date().toISOString();
  registerServerVerifiedGrant(input.entitlementId, seal, input.expiresAtIso);

  return {
    status: 'active',
    planId: 'annual_bac_svt',
    priceDzd: ANNUAL_PLAN_PRICE_DZD,
    activatedAtIso: input.activatedAtIso,
    expiresAtIso: input.expiresAtIso,
    paymentMethod: input.paymentMethod,
    transactionRef: input.transactionRef
      ? sanitizeAndMaskPaymentText(input.transactionRef)
      : null,
    payerLabel: input.payerLabel ? sanitizeAndMaskPaymentText(input.payerLabel) : null,
    serverVerified: true,
    entitlementId: input.entitlementId,
    validationSeal: seal,
    lastServerValidatedAtIso: validatedAtIso,
    devicesUsed: input.devicesUsed ?? 1,
    maxDevices: input.maxDevices ?? 2,
  };
}

/**
 * Strict server-side validation check: sends the in-memory subscription token and
 * device anchor to POST /api/entitlement/validate and fails CLOSED unless the
 * backend cryptographically authorizes Majals 2 and 3.
 */
export async function validateSubscriptionTokenOnServer(options: {
  token: string | null;
  deviceId: string;
  targetDomainId?: DomainId;
  targetChapterId?: ProgramChapterId;
  endpoint?: string;
  timeoutMs?: number;
  preserveOfflineGrantsOnNetworkError?: boolean;
  apiBaseUrl?: string;
  isApkRuntime?: boolean;
  isProduction?: boolean;
  fetchImpl?: typeof fetch;
}): Promise<ServerSubscriptionValidationResult> {
  const token = typeof options.token === 'string' ? options.token.trim() : '';
  const deviceId = typeof options.deviceId === 'string' ? options.deviceId.trim() : '';

  if (!token || !token.includes('.') || deviceId.length < 8) {
    if (!options.preserveOfflineGrantsOnNetworkError) {
      clearVerifiedServerGrants();
    }
    return {
      valid: false,
      unlockedDomains: ['d1'],
      state: createDefaultSubscriptionState(),
      reason: 'missing_or_malformed_token',
    };
  }

  const fetchFn = options.fetchImpl ?? globalThis.fetch;
  if (typeof fetchFn !== 'function') {
    if (!options.preserveOfflineGrantsOnNetworkError) {
      clearVerifiedServerGrants();
    }
    return {
      valid: false,
      unlockedDomains: ['d1'],
      state: createDefaultSubscriptionState(),
      reason: 'fetch_unavailable',
    };
  }

  let resolvedEndpointUrl: string;
  let isAbsoluteEndpoint = false;
  if (options.endpoint && /^https?:\/\//i.test(options.endpoint.trim())) {
    resolvedEndpointUrl = options.endpoint.trim();
    isAbsoluteEndpoint = true;
  } else {
    const resolved = resolveLicenseApiUrl(
      options.endpoint ?? ENTITLEMENT_VALIDATE_ENDPOINT,
      {
        apiBaseUrl: options.apiBaseUrl,
        isApkRuntime: options.isApkRuntime,
        isProduction: options.isProduction,
      },
    );
    if (!resolved.ok) {
      if (!options.preserveOfflineGrantsOnNetworkError) {
        clearVerifiedServerGrants();
      }
      return {
        valid: false,
        unlockedDomains: ['d1'],
        state: createDefaultSubscriptionState(),
        reason: resolved.code.toLowerCase(),
      };
    }
    resolvedEndpointUrl = resolved.url;
    isAbsoluteEndpoint = resolved.isAbsolute;
  }

  const useApkTimeout =
    options.timeoutMs !== undefined ||
    isAbsoluteEndpoint ||
    isNativeApkRuntime({ isApkRuntime: options.isApkRuntime });

  try {
    const requestInit: RequestInit = {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'KunzApp',
        'X-Kunz-Device-Id': deviceId,
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        targetDomainId: options.targetDomainId,
        targetChapterId: options.targetChapterId,
      }),
    };

    const res = useApkTimeout
      ? await fetchWithApkTimeout(resolvedEndpointUrl, requestInit, {
          timeoutMs: options.timeoutMs ?? APK_NETWORK_TIMEOUT_MS,
          fetchImpl: fetchFn,
        })
      : await fetchWithInteractiveTimeout(resolvedEndpointUrl, requestInit, {
          timeoutMs: INTERACTIVE_NETWORK_TIMEOUT_MS,
          fetchImpl: fetchFn,
        });

    const data = (await res.json().catch(() => null)) as {
      valid?: boolean;
      domains?: string[];
      validatedAtIso?: string;
      validationSeal?: string;
      reason?: string;
      license?: {
        id?: string;
        activatedAtIso?: string | null;
        expiresAtIso?: string;
        paymentMethod?: PaymentMethodId | 'activation_code';
        transactionRef?: string;
        payerLabel?: string;
        devicesUsed?: number;
        maxDevices?: number;
      };
    } | null;

    if (
      !res.ok ||
      !data ||
      data.valid !== true ||
      !Array.isArray(data.domains) ||
      !data.domains.includes('d2') ||
      !data.domains.includes('d3') ||
      typeof data.validationSeal !== 'string' ||
      data.validationSeal.trim().length < 8 ||
      !data.license ||
      typeof data.license.id !== 'string' ||
      typeof data.license.expiresAtIso !== 'string'
    ) {
      clearVerifiedServerGrants();
      return {
        valid: false,
        unlockedDomains: ['d1'],
        state: createDefaultSubscriptionState(),
        reason: data?.reason ?? `http_${res.status}`,
      };
    }

    const mappedMethod: SubscriptionPaymentMethod | null =
      data.license.paymentMethod === 'edahabia' ||
      data.license.paymentMethod === 'ccp' ||
      data.license.paymentMethod === 'baridimob' ||
      data.license.paymentMethod === 'activation_code'
        ? data.license.paymentMethod
        : null;

    const verifiedState = buildServerVerifiedSubscriptionState({
      entitlementId: data.license.id,
      activatedAtIso: data.license.activatedAtIso ?? null,
      expiresAtIso: data.license.expiresAtIso,
      paymentMethod: mappedMethod,
      transactionRef: data.license.transactionRef ?? null,
      payerLabel: data.license.payerLabel ?? null,
      validationSeal: data.validationSeal,
      validatedAtIso: data.validatedAtIso ?? new Date().toISOString(),
      devicesUsed: data.license.devicesUsed,
      maxDevices: data.license.maxDevices,
    });

    return {
      valid: true,
      unlockedDomains: ['d1', 'd2', 'd3'],
      state: verifiedState,
      validationSeal: data.validationSeal,
      validatedAtIso: verifiedState.lastServerValidatedAtIso ?? undefined,
    };
  } catch (err) {
    if (!options.preserveOfflineGrantsOnNetworkError) {
      clearVerifiedServerGrants();
    }
    const isApkTimeout =
      useApkTimeout &&
      err instanceof ApkLicenseNetworkError &&
      err.code === 'REQUEST_TIMEOUT';
    return {
      valid: false,
      unlockedDomains: ['d1'],
      state: createDefaultSubscriptionState(),
      reason: isApkTimeout ? 'request_timeout' : 'network_validation_failed',
    };
  }
}

/**
 * Authoritative domain gate: Majal 1 (d1) is always free, while Majals 2 and 3
 * require a live backend token validation before unlocking.
 */
export async function ensureDomainUnlockedWithServer(
  domainId: DomainId,
  options: {
    token: string | null;
    deviceId: string;
    currentState?: SubscriptionState;
    targetChapterId?: ProgramChapterId;
    endpoint?: string;
    fetchImpl?: typeof fetch;
  },
): Promise<{
  unlocked: boolean;
  state: SubscriptionState;
  reason?: string;
}> {
  const requiresPaidForTargetChapter =
    options.targetChapterId !== undefined &&
    !FREE_TIER_CHAPTER_IDS.includes(options.targetChapterId);

  if (FREE_TIER_DOMAIN_IDS.includes(domainId) && !requiresPaidForTargetChapter) {
    return {
      unlocked: true,
      state: options.currentState ?? createDefaultSubscriptionState(),
    };
  }

  const verdict = await validateSubscriptionTokenOnServer({
    token: options.token,
    deviceId: options.deviceId,
    targetDomainId: domainId,
    targetChapterId: options.targetChapterId,
    endpoint: options.endpoint,
    fetchImpl: options.fetchImpl,
  });

  return {
    unlocked:
      verdict.valid &&
      (requiresPaidForTargetChapter || verdict.unlockedDomains.includes(domainId)),
    state: verdict.state,
    reason: verdict.reason,
  };
}

export function cancelAnnualSubscription(): SubscriptionState {
  clearVerifiedServerGrants();
  clearOfflineSignedGrants();
  return createDefaultSubscriptionState();
}

export function formatDzd(amount: number): string {
  return `${amount.toLocaleString('en-US')} دج`;
}

export function formatArabicShortDate(iso: string | null): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '—';
  const y = parsed.getFullYear();
  const m = String(parsed.getMonth() + 1).padStart(2, '0');
  const d = String(parsed.getDate()).padStart(2, '0');
  return `${y}/${m}/${d}`;
}

/**
 * SECURITY: Never trusts localStorage for paid subscription status.
 * Any legacy or tampered kunz_annual_subscription_v1 entry is purged on boot,
 * and Domains 2 & 3 remain locked until the server verifies a signed Bearer token.
 */
export function loadSubscriptionState(): SubscriptionState {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(SUBSCRIPTION_STORAGE_KEY);
      purgeUnsafePaymentDataFromStorage();
    } catch {
      // Ignore storage access errors
    }
  }
  return createDefaultSubscriptionState();
}

export function saveSubscriptionState(_state: SubscriptionState): void {
  // Intentionally does NOT write subscription entitlement or payment card details to localStorage
  // so DevTools tampering or unencrypted browser storage can never expose payment data.
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(SUBSCRIPTION_STORAGE_KEY);
      purgeUnsafePaymentDataFromStorage();
    } catch {
      // Ignore
    }
  }
}
