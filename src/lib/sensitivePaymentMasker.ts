// src/lib/sensitivePaymentMasker.ts
// Pure sensitive-data handling, partial numeric masking, full-PAN paste protection,
// and browser storage (localStorage / sessionStorage) zero-persistence safety guard
// for SubscriptionSettingsModal & payment verification flows.

import type { PaymentFormFields, PaymentMethodId } from './subscriptionEngine';

export interface StorageLike {
  readonly length: number;
  key(index: number): string | null;
  getItem(key: string): string | null;
  removeItem(key: string): void;
}

export interface SanitizedFieldResult {
  value: string;
  panDetected: boolean;
  warningAr: string | null;
}

export interface StorageAuditReport {
  safe: boolean;
  flaggedKeys: string[];
}

export interface StoragePurgeReport {
  removedKeys: string[];
}

/**
 * Keys that are strictly non-payment app anchors and must never be falsely purged
 * even if a random hex identifier happens to contain many digits.
 */
const ALLOWLISTED_NON_PAYMENT_KEYS = new Set<string>([
  'kunz_device_anchor_v1',
]);

/**
 * Storage key patterns that are NEVER allowed to exist in localStorage or sessionStorage
 * because they indicate payment forms, card numbers, CVV/expiry drafts, RIP/CCP data,
 * or legacy unverified subscription payloads.
 */
const FORBIDDEN_PAYMENT_KEY_PATTERNS: readonly RegExp[] = [
  /kunz_annual_subscription_v1/i,
  /(^|[_.-])(card|cardnumber|card_num|pan|cvv|cvc|ccv|expiry|exp_date|credit|debit)([_.-]|$)/i,
  /(^|[_.-])(edahabia|baridimob|ccp|rip)([_.-]|$)/i,
  /(payment[_.-]?(draft|form|card|fields|data|info|cache|method|state))/i,
  /(billing[_.-]?(card|info|data|draft))/i,
];

/**
 * Sensitive JSON property names that must never appear inside any persisted
 * browser storage payload.
 */
const FORBIDDEN_PAYMENT_VALUE_FIELD_PATTERN =
  /"(cardNumber|card_number|pan|cvv|cvc|ccv|expiryDate|expiry_date|edahabiaCardNumber|edahabiaCvv|edahabiaExpiry|baridimobRip|baridimob_rip|ccpAccount|ccp_account|ccpKey|ccp_key)"\s*:/i;

/**
 * Known card network & Algerian Edahabia / CIB prefixes for 13-19 digit PAN detection.
 */
const KNOWN_CARD_BIN_PREFIX_PATTERN =
  /^(?:6280|5022|6046|6278|4\d{3}|5[1-5]\d{2}|222[1-9]|22[3-9]\d|2[3-6]\d{2}|27[01]\d|2720|3[47]\d{2}|6011|65\d{2})/;

/**
 * Standard Luhn checksum validation (Mod 10) used to detect accidental credit/debit PANs.
 */
export function isValidLuhn(digitsOnly: string): boolean {
  const digits = digitsOnly.replace(/\D/g, '');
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

/**
 * Detects whether arbitrary text contains a full 13–19 digit payment card number (PAN)
 * such as Visa, Mastercard, CIB, or Algérie Poste Edahabia (6280...), while avoiding
 * false positives on valid 20-digit Algerian RIPs starting with 00799999.
 */
export function isLikelyCardPan(raw: string): boolean {
  if (!raw || typeof raw !== 'string') return false;

  // Find candidate numeric runs that may include spaces or hyphens between digit groups
  const candidates = raw.match(/(?<![0-9A-Fa-f])\d(?:[\s-]?\d){12,18}(?![0-9A-Fa-f])/g);
  if (!candidates) return false;

  for (const candidate of candidates) {
    const digits = candidate.replace(/\D/g, '');
    if (digits.length < 13 || digits.length > 19) continue;
    // Exclude Algerian RIP prefix if user is typing a partial 20-digit RIP
    if (digits.startsWith('00799999')) continue;
    if (isValidLuhn(digits) || KNOWN_CARD_BIN_PREFIX_PATTERN.test(digits)) {
      return true;
    }
  }
  return false;
}

/**
 * Strips any detected 13–19 digit card PAN sequence from free-text inputs (like receipt refs).
 */
export function stripCardPansFromText(raw: string): { cleaned: string; stripped: boolean } {
  if (!raw) return { cleaned: '', stripped: false };
  let stripped = false;
  const cleaned = raw.replace(
    /(?<![0-9A-Fa-f])\d(?:[\s-]?\d){12,18}(?![0-9A-Fa-f])/g,
    (match) => {
      const digits = match.replace(/\D/g, '');
      if (
        digits.length >= 13 &&
        digits.length <= 19 &&
        !digits.startsWith('00799999') &&
        (isValidLuhn(digits) || KNOWN_CARD_BIN_PREFIX_PATTERN.test(digits))
      ) {
        stripped = true;
        return '';
      }
      return match;
    },
  );
  return { cleaned: cleaned.replace(/\s{2,}/g, ' ').trimStart(), stripped };
}

/* --------------------------------------------------------------------------
 * PARTIAL MASKING FORMATTERS FOR DISPLAY & INPUT PRIVACY
 * ------------------------------------------------------------------------ */

/**
 * Formats Edahabia / card last-4 digits as a strictly masked card preview:
 *   "4321" -> "•••• •••• •••• 4321"
 *   "43"   -> "•••• •••• •••• ••43"
 * Never exposes more than the final 4 digits even if given a longer string.
 */
export function maskCardNumberOrLast4(input: string): string {
  const digits = input.replace(/\D/g, '');
  if (!digits) return '';
  const tail = digits.slice(-4);
  const paddedTail = '•'.repeat(Math.max(0, 4 - tail.length)) + tail;
  return `•••• •••• •••• ${paddedTail}`;
}

/**
 * Partially masks a BaridiMob 20-digit RIP for shoulder-surfing protection:
 *   "00799999001234567890" -> "0079 •••• •••• •••• 7890"
 */
export function maskRipNumber(input: string): string {
  const digits = input.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length <= 4) {
    return '•'.repeat(digits.length);
  }
  if (digits.length <= 8) {
    const tail = digits.slice(-4);
    return `${'•'.repeat(digits.length - 4)} ${tail}`;
  }
  const head = digits.slice(0, 4);
  const tail = digits.slice(-4);
  const middleLen = digits.length - 8;
  const maskedMiddle = '•'
    .repeat(middleLen)
    .replace(/(.{4})(?=.)/g, '$1 ');
  return `${head} ${maskedMiddle} ${tail}`;
}

/**
 * Partially masks an Algerian mobile phone number (05/06/07):
 *   "0550123456" -> "0550 •••• 56"
 */
export function maskPhoneNumber(input: string): string {
  const digits = input.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length <= 4) {
    return '•'.repeat(digits.length);
  }
  if (digits.length <= 6) {
    return `${digits.slice(0, 2)} ${'•'.repeat(digits.length - 4)} ${digits.slice(-2)}`.replace(
      /\s+/g,
      ' ',
    );
  }
  const head = digits.slice(0, 4);
  const tail = digits.slice(-2);
  const middleLen = digits.length - 6;
  return `${head} ${'•'.repeat(middleLen)} ${tail}`;
}

/**
 * Partially masks a CCP postal account number:
 *   "12345678" -> "••••5678"
 */
export function maskCcpAccount(input: string): string {
  const digits = input.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length <= 3) {
    return '•'.repeat(digits.length);
  }
  const visibleTail = digits.length <= 5 ? 2 : 4;
  return `${'•'.repeat(digits.length - visibleTail)}${digits.slice(-visibleTail)}`;
}

/**
 * Masks the 2-digit CCP Clé completely when hidden:
 *   "42" -> "••"
 */
export function maskCcpKey(input: string): string {
  const digits = input.replace(/\D/g, '');
  if (!digits) return '';
  return '•'.repeat(digits.length);
}

/**
 * Partially masks a receipt / transaction reference or activation code while keeping
 * its recognizable prefix and final 4 characters:
 *   "EDH-2026-449102"      -> "EDH-••••-9102"
 *   "KUNZ-9821-ABCD-7712"  -> "KUNZ-••••-••••-7712"
 *   "REQ2026998811"        -> "REQ••••8811"
 */
export function maskTransactionRef(input: string | null | undefined): string {
  if (!input) return '—';
  const trimmed = input.trim();
  if (!trimmed) return '—';

  if (trimmed.includes('-')) {
    const parts = trimmed.split('-');
    if (parts.length >= 3) {
      const first = parts[0];
      const last = parts[parts.length - 1];
      const maskedLast =
        last.length > 4 ? `${'•'.repeat(last.length - 4)}${last.slice(-4)}` : last;
      const middle = parts.slice(1, -1).map((seg) => '•'.repeat(Math.max(4, seg.length)));
      return [first, ...middle, maskedLast].join('-');
    }
    if (parts.length === 2) {
      const [first, second] = parts;
      if (second.length <= 4) {
        return `${first}-${'•'.repeat(second.length)}`;
      }
      return `${first}-${'•'.repeat(second.length - 4)}${second.slice(-4)}`;
    }
  }

  if (trimmed.length <= 4) {
    return '•'.repeat(trimmed.length);
  }
  if (trimmed.length <= 7) {
    return `${'•'.repeat(trimmed.length - 3)}${trimmed.slice(-3)}`;
  }
  const prefix = trimmed.slice(0, 3);
  const suffix = trimmed.slice(-4);
  return `${prefix}${'•'.repeat(Math.min(6, trimmed.length - 7))}${suffix}`;
}

/**
 * Guarantees that any payer label rendered in Overview or Receipt screens never
 * leaks an unmasked phone number, RIP, CCP account, or card PAN.
 */
export function maskPayerLabelForDisplay(label: string | null | undefined): string {
  if (!label) return '—';
  const trimmed = label.trim();
  if (!trimmed) return '—';

  // If already masked with bullets and contains no long unmasked digit sequences, return as-is
  if (trimmed.includes('•') && !/\d{6,}/.test(trimmed)) {
    return trimmed;
  }

  // Mask any 20-digit RIP
  let safe = trimmed.replace(/\b00799999\d{12}\b/g, (rip) => maskRipNumber(rip));

  // Mask any 13-19 digit PAN
  safe = safe.replace(/(?<![0-9A-Fa-f])\d(?:[\s-]?\d){12,18}(?![0-9A-Fa-f])/g, (match) =>
    isLikelyCardPan(match) ? maskCardNumberOrLast4(match) : match,
  );

  // Mask any unmasked 10-digit Algerian phone number
  safe = safe.replace(/\b0[567]\d{8}\b/g, (phone) => maskPhoneNumber(phone));

  // Mask any remaining 6-12 digit raw account numbers
  safe = safe.replace(/\b\d{6,12}\b/g, (acct) => maskCcpAccount(acct));

  return safe;
}

/**
 * Masks any sensitive payment form field value according to its field type.
 */
export function maskPaymentFieldValue(
  field: keyof PaymentFormFields,
  value: string,
): string {
  switch (field) {
    case 'baridimobPhone':
      return maskPhoneNumber(value);
    case 'baridimobRip':
      return maskRipNumber(value);
    case 'edahabiaLast4':
      return maskCardNumberOrLast4(value);
    case 'edahabiaReceiptRef':
    case 'ccpReceiptRef':
      return value.trim() ? maskTransactionRef(value) : '';
    case 'ccpAccount':
      return maskCcpAccount(value);
    case 'ccpKey':
      return maskCcpKey(value);
    case 'edahabiaHolderName':
      return value;
    default:
      return value;
  }
}

/* --------------------------------------------------------------------------
 * INPUT SANITIZER & ACCIDENTAL FULL-PAN PASTE GUARD
 * ------------------------------------------------------------------------ */

export function sanitizePaymentFieldInput(
  field: keyof PaymentFormFields,
  rawValue: string,
): SanitizedFieldResult {
  // Ignore accidental synthetic echo containing mask bullets
  if (rawValue.includes('•')) {
    return {
      value: rawValue.replace(/•/g, ''),
      panDetected: false,
      warningAr: null,
    };
  }

  switch (field) {
    case 'edahabiaLast4': {
      const digits = rawValue.replace(/\D/g, '');
      if (isLikelyCardPan(rawValue) || digits.length > 4) {
        const last4 = digits.slice(-4);
        return {
          value: last4,
          panDetected: true,
          warningAr:
            'تنبيه أمني: تم اكتشاف رقم بطاقة طويل وتعميته تلقائياً. لأمانك، نحتفظ بآخر 4 أرقام فقط ولا تُخزَّن أي بيانات بطاقة في المتصفح.',
        };
      }
      return { value: digits, panDetected: false, warningAr: null };
    }

    case 'baridimobRip': {
      const digits = rawValue.replace(/\D/g, '');
      // Catch students accidentally pasting a 16-digit Edahabia/CIB/Visa card number instead of a 20-digit RIP
      if (digits.length >= 13 && digits.length <= 19 && !digits.startsWith('00799999') && isLikelyCardPan(rawValue)) {
        return {
          value: '',
          panDetected: true,
          warningAr:
            'تنبيه أمني: أدخلت رقم بطاقة بنكية/ذهبية بدلاً من رقم الهوية البريدية (RIP). تم مسحه فوراً — أدخل رقم RIP المكون من 20 رقماً فقط (يبدأ بـ 00799999).',
        };
      }
      return { value: digits.slice(0, 20), panDetected: false, warningAr: null };
    }

    case 'baridimobPhone': {
      if (isLikelyCardPan(rawValue)) {
        return {
          value: '',
          panDetected: true,
          warningAr:
            'تنبيه أمني: يُمنع إدخال رقم بطاقة بنكية أو ذهبية في حقل رقم الهاتف. تم مسحه تلقائياً لحمايتك.',
        };
      }
      return {
        value: rawValue.replace(/\D/g, '').slice(0, 10),
        panDetected: false,
        warningAr: null,
      };
    }

    case 'ccpAccount': {
      if (isLikelyCardPan(rawValue)) {
        return {
          value: '',
          panDetected: true,
          warningAr:
            'تنبيه أمني: يُمنع إدخال رقم بطاقة بنكية أو ذهبية في حقل رقم CCP. تم مسحه تلقائياً لحمايتك.',
        };
      }
      return {
        value: rawValue.replace(/\D/g, '').slice(0, 12),
        panDetected: false,
        warningAr: null,
      };
    }

    case 'ccpKey': {
      return {
        value: rawValue.replace(/\D/g, '').slice(0, 2),
        panDetected: false,
        warningAr: null,
      };
    }

    case 'edahabiaReceiptRef':
    case 'ccpReceiptRef': {
      const { cleaned, stripped } = stripCardPansFromText(rawValue);
      const maxLen = field === 'edahabiaReceiptRef' ? 48 : 40;
      if (stripped) {
        return {
          value: cleaned.slice(0, maxLen),
          panDetected: true,
          warningAr:
            'تنبيه أمني: يُمنع إدخال رقم بطاقة بنكية أو ذهبية كامل في حقل مرجع الوصل. تم حذفه تلقائياً — أدخل رقم الوصل فقط.',
        };
      }
      return {
        value: rawValue.slice(0, maxLen),
        panDetected: false,
        warningAr: null,
      };
    }

    case 'edahabiaHolderName': {
      const { cleaned, stripped } = stripCardPansFromText(rawValue);
      if (stripped) {
        return {
          value: cleaned.slice(0, 60),
          panDetected: true,
          warningAr:
            'تنبيه أمني: تم حذف رقم البطاقة من حقل اسم صاحب التحويل تلقائياً لحماية بياناتك.',
        };
      }
      return {
        value: rawValue.slice(0, 60),
        panDetected: false,
        warningAr: null,
      };
    }
  }
}

/**
 * Prepares a minimal, sanitized copy of payment fields strictly for the selected
 * payment method so unrelated fields are blanked and no full card PAN ever leaves the browser.
 */
export function createSafePaymentPayloadForTransmission(
  method: PaymentMethodId,
  fields: PaymentFormFields,
): PaymentFormFields {
  const empty: PaymentFormFields = {
    baridimobPhone: '',
    baridimobRip: '',
    edahabiaReceiptRef: '',
    edahabiaLast4: '',
    edahabiaHolderName: '',
    ccpAccount: '',
    ccpKey: '',
    ccpReceiptRef: '',
  };

  if (method === 'baridimob') {
    return {
      ...empty,
      baridimobPhone: sanitizePaymentFieldInput('baridimobPhone', fields.baridimobPhone).value,
      baridimobRip: sanitizePaymentFieldInput('baridimobRip', fields.baridimobRip).value,
    };
  }

  if (method === 'edahabia') {
    return {
      ...empty,
      edahabiaReceiptRef: sanitizePaymentFieldInput(
        'edahabiaReceiptRef',
        fields.edahabiaReceiptRef,
      ).value.trim(),
      edahabiaLast4: sanitizePaymentFieldInput('edahabiaLast4', fields.edahabiaLast4).value,
      edahabiaHolderName: sanitizePaymentFieldInput(
        'edahabiaHolderName',
        fields.edahabiaHolderName,
      ).value.trim(),
    };
  }

  return {
    ...empty,
    ccpAccount: sanitizePaymentFieldInput('ccpAccount', fields.ccpAccount).value,
    ccpKey: sanitizePaymentFieldInput('ccpKey', fields.ccpKey).value,
    ccpReceiptRef: sanitizePaymentFieldInput('ccpReceiptRef', fields.ccpReceiptRef).value.trim(),
  };
}

/* --------------------------------------------------------------------------
 * ZERO-PERSISTENCE STORAGE GUARD (localStorage & sessionStorage)
 * ------------------------------------------------------------------------ */

/**
 * Checks whether a single browser storage entry contains forbidden payment keys,
 * credit/Edahabia card PANs, CVV/expiry fields, or raw RIP/CCP account secrets.
 */
export function containsUnsafePaymentData(key: string, value: string): boolean {
  if (ALLOWLISTED_NON_PAYMENT_KEYS.has(key)) {
    return false;
  }

  for (const pattern of FORBIDDEN_PAYMENT_KEY_PATTERNS) {
    if (pattern.test(key)) {
      return true;
    }
  }

  if (!value) return false;

  if (FORBIDDEN_PAYMENT_VALUE_FIELD_PATTERN.test(value)) {
    return true;
  }

  // Detect any raw 20-digit Algerian RIP persisted in web storage
  if (/(?<!\d)00799999\d{12}(?!\d)/.test(value)) {
    return true;
  }

  // Detect any unencrypted 13-19 digit card PAN persisted in web storage
  if (isLikelyCardPan(value)) {
    return true;
  }

  return false;
}

/**
 * Audits a single Web Storage instance (defaults to window.localStorage) without mutating it.
 */
export function auditStorageForSensitivePaymentData(
  storage?: StorageLike | null,
): StorageAuditReport {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? safeGetWindowStorage('localStorage')
        : null;

  if (!target) {
    return { safe: true, flaggedKeys: [] };
  }

  const flaggedKeys: string[] = [];
  try {
    const len = target.length;
    for (let i = 0; i < len; i += 1) {
      const k = target.key(i);
      if (!k) continue;
      const v = target.getItem(k) ?? '';
      if (containsUnsafePaymentData(k, v)) {
        flaggedKeys.push(k);
      }
    }
  } catch {
    return { safe: true, flaggedKeys: [] };
  }

  return {
    safe: flaggedKeys.length === 0,
    flaggedKeys,
  };
}

/**
 * Actively scans and removes any unencrypted credit card, Edahabia, RIP, CCP,
 * or payment draft entries from localStorage and sessionStorage.
 * Legitimate non-payment app keys (progress, daily reminders, device anchor) are never touched.
 */
export function purgeUnsafePaymentDataFromStorage(
  storages?: Array<StorageLike | null | undefined>,
): StoragePurgeReport {
  const targets: Array<StorageLike | null | undefined> =
    storages !== undefined
      ? storages
      : typeof window !== 'undefined'
        ? [safeGetWindowStorage('localStorage'), safeGetWindowStorage('sessionStorage')]
        : [];

  const removedKeys: string[] = [];

  for (const store of targets) {
    if (!store) continue;
    try {
      const snapshotKeys: string[] = [];
      for (let i = 0; i < store.length; i += 1) {
        const k = store.key(i);
        if (k) snapshotKeys.push(k);
      }
      for (const key of snapshotKeys) {
        const val = store.getItem(key) ?? '';
        if (containsUnsafePaymentData(key, val)) {
          store.removeItem(key);
          removedKeys.push(key);
        }
      }
    } catch {
      // Ignore storage SecurityError in sandboxed/private iframes
    }
  }

  return { removedKeys };
}

function safeGetWindowStorage(
  kind: 'localStorage' | 'sessionStorage',
): StorageLike | null {
  try {
    return typeof window !== 'undefined' ? window[kind] : null;
  } catch {
    return null;
  }
}
