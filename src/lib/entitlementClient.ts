// src/lib/entitlementClient.ts
// Client bridge to the server-authoritative anti-piracy & entitlement endpoints.
// SECURITY: Signed Bearer tokens (student entitlement & admin session) are held
// STRICTLY in JS module memory — NEVER in localStorage or sessionStorage.

import type { DomainId, ProgramChapterId } from '../data/nationalProgramData';
import type {
  PaymentFormFields,
  PaymentMethodId,
  SubscriptionState,
} from './subscriptionEngine';
import {
  clearVerifiedServerGrants,
  createDefaultSubscriptionState,
  ensureDomainUnlockedWithServer,
  validateSubscriptionTokenOnServer,
} from './subscriptionEngine';
import {
  createSafePaymentPayloadForTransmission,
  maskPayerLabelForDisplay,
  purgeUnsafePaymentDataFromStorage,
} from './sensitivePaymentMasker';
import {
  wipeAllEncryptionKeys,
  type KeyWipeReport,
} from './webCryptoVault';
import {
  INTERACTIVE_NETWORK_TIMEOUT_MS,
  INTERACTIVE_RETRY_DELAY_MS,
  createDeadlineBudget,
} from './clickLatencyBudget';
import {
  APK_NETWORK_TIMEOUT_MS,
  ApkLicenseNetworkError,
  fetchWithApkTimeout,
  isNativeApkRuntime,
  resolveLicenseApiUrl,
  resolveNativeAndroidDeviceId,
} from './apkNetworkUtils';

const DEVICE_ID_STORAGE_KEY = 'kunz_device_anchor_v1';

// Private module-scoped memory — never exposed on window or persisted to web storage
let inMemoryEntitlementToken: string | null = null;
let inMemoryStudentSessionToken: string | null = null;
let inMemoryAdminToken: string | null = null;
let cachedDeviceId: string | null = null;
let pendingSessionInit: Promise<{
  ok: boolean;
  sessionId?: string;
  expiresAtIso?: string;
  error?: string;
}> | null = null;

export interface PendingPaymentTicket {
  requestId: string;
  claimSecret: string;
  method: PaymentMethodId;
  payerLabel: string;
  submittedAtIso: string;
}

export interface AdminDashboardData {
  stats: {
    activeLicenses: number;
    unusedCodes: number;
    revokedLicenses: number;
    pendingPayments: number;
  };
  licenses: Array<{
    id: string;
    maskedCode: string;
    status: 'unused' | 'active' | 'revoked';
    devicesUsed: number;
    maxDevices: number;
    transfersUsed?: number;
    maxTransfers?: number;
    lastTransferAtIso?: string | null;
    integrityMode?: 'basic' | 'non_gms_keystore' | 'web_verified';
    createdAtIso: string;
    activatedAtIso: string | null;
    expiresAtIso: string;
    paymentMethod: PaymentMethodId | 'activation_code';
    transactionRef: string;
    payerLabel: string;
    note: string;
  }>;
  paymentRequests: Array<{
    id: string;
    method: PaymentMethodId;
    payerLabel: string;
    receiptSummary: string;
    amountDzd: number;
    status: 'pending' | 'approved' | 'rejected';
    submittedAtIso: string;
    reviewedAtIso: string | null;
    rejectionReason: string | null;
    issuedCodeMasked: string | null;
  }>;
}

/**
 * Generates or retrieves an opaque per-browser device anchor ID used strictly for
 * anti-sharing device binding on the server (NOT an auth token — useless without a server-signed JWT/HMAC token).
 */
export function getClientDeviceId(): string {
  if (cachedDeviceId) return cachedDeviceId;
  if (typeof window === 'undefined') return 'ssr-device-00000000';
  try {
    const existing = window.localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{16,64}$/.test(existing)) {
      cachedDeviceId = existing;
      return existing;
    }
    const bytes = new Uint8Array(16);
    window.crypto.getRandomValues(bytes);
    const created = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    window.localStorage.setItem(DEVICE_ID_STORAGE_KEY, created);
    cachedDeviceId = created;
    return created;
  } catch {
    cachedDeviceId = `ephem_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
    return cachedDeviceId;
  }
}

export function hasInMemoryEntitlementToken(): boolean {
  return Boolean(inMemoryEntitlementToken);
}

export function getInMemoryEntitlementToken(): string | null {
  return inMemoryEntitlementToken;
}

export function clearInMemoryEntitlementToken(): void {
  inMemoryEntitlementToken = null;
  clearVerifiedServerGrants();
}

export function setInMemoryEntitlementTokenFromBridge(token: string | null): void {
  inMemoryEntitlementToken = token;
  if (!token) {
    clearVerifiedServerGrants();
  }
}

export function hasInMemoryStudentSessionToken(): boolean {
  return Boolean(inMemoryStudentSessionToken);
}

export function getInMemoryStudentSessionToken(): string | null {
  return inMemoryStudentSessionToken;
}

export function clearInMemoryStudentSessionToken(): void {
  inMemoryStudentSessionToken = null;
}

export function hasInMemoryAdminToken(): boolean {
  return Boolean(inMemoryAdminToken);
}

export function clearInMemoryAdminToken(): void {
  inMemoryAdminToken = null;
}

const DEFAULT_FETCH_TIMEOUT_MS = INTERACTIVE_NETWORK_TIMEOUT_MS;

function resolveEffectiveDeviceIdForHeaders(): string {
  const nativeRes = resolveNativeAndroidDeviceId({
    fallbackDeviceIdProvider: getClientDeviceId,
  });
  return nativeRes.ok && nativeRes.deviceId ? nativeRes.deviceId : getClientDeviceId();
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  options: { timeoutMs?: number; retries?: number; isLicenseCall?: boolean } = {},
): Promise<Response> {
  const resolved = resolveLicenseApiUrl(url);
  if (!resolved.ok) {
    throw new ApkLicenseNetworkError(resolved.code, resolved.error);
  }
  const targetUrl = resolved.url;

  if (options.isLicenseCall || isNativeApkRuntime()) {
    return fetchWithApkTimeout(targetUrl, init, {
      timeoutMs: options.timeoutMs ?? APK_NETWORK_TIMEOUT_MS,
    });
  }

  const budget = createDeadlineBudget(options.timeoutMs ?? DEFAULT_FETCH_TIMEOUT_MS);
  const maxAttempts = Math.max(1, 1 + (options.retries ?? 0));
  let lastError: unknown;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const remaining = budget.remainingMs();
    if (remaining < 120) {
      break;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), remaining);
    try {
      const res = await fetch(targetUrl, { ...init, signal: controller.signal });
      if (
        attempt + 1 < maxAttempts &&
        (res.status === 502 || res.status === 503 || res.status === 504)
      ) {
        const delayMs = Math.min(
          INTERACTIVE_RETRY_DELAY_MS * (attempt + 1),
          Math.max(0, budget.remainingMs() - 250),
        );
        if (delayMs > 0) {
          await new Promise((r) => setTimeout(r, delayMs));
        }
        if (budget.remainingMs() >= 250) {
          continue;
        }
      }
      return res;
    } catch (err) {
      lastError = err;
      if (attempt + 1 < maxAttempts && budget.remainingMs() >= 400) {
        const delayMs = Math.min(
          INTERACTIVE_RETRY_DELAY_MS * (attempt + 1),
          Math.max(0, budget.remainingMs() - 250),
        );
        if (delayMs > 0) {
          await new Promise((r) => setTimeout(r, delayMs));
        }
        continue;
      }
      break;
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Network request failed');
}

function buildSecurityHeaders(extra: Record<string, string> = {}): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    'X-Requested-With': 'KunzApp',
    'X-Kunz-Device-Id': resolveEffectiveDeviceIdForHeaders(),
    ...extra,
  };
}

export async function initServerSession(): Promise<{
  ok: boolean;
  sessionId?: string;
  expiresAtIso?: string;
  error?: string;
}> {
  if (pendingSessionInit) return pendingSessionInit;
  pendingSessionInit = (async () => {
    try {
      const res = await fetchWithTimeout(
        '/api/session/init',
        {
          method: 'POST',
          headers: buildSecurityHeaders(),
          body: JSON.stringify({}),
        },
        { retries: 1 },
      );
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok || typeof data?.token !== 'string') {
        return {
          ok: false,
          error: typeof data?.error === 'string' ? data.error : 'تعذّر تهيئة الجلسة الآمنة.',
        };
      }
      inMemoryStudentSessionToken = data.token;
      return {
        ok: true,
        sessionId: typeof data.sessionId === 'string' ? data.sessionId : undefined,
        expiresAtIso: typeof data.expiresAtIso === 'string' ? data.expiresAtIso : undefined,
      };
    } catch {
      return { ok: false, error: 'تعذّر الاتصال بخادم التحقق لتهيئة الجلسة.' };
    } finally {
      pendingSessionInit = null;
    }
  })();
  return pendingSessionInit;
}

export async function verifyServerSession(): Promise<{
  valid: boolean;
  sessionId?: string;
  expiresAtIso?: string;
  reason?: string;
  statusCode?: number;
}> {
  if (!inMemoryStudentSessionToken) {
    return {
      valid: false,
      reason: 'missing_session_token',
      statusCode: 401,
    };
  }
  try {
    const res = await fetchWithTimeout(
      '/api/session/verify',
      {
        method: 'POST',
        headers: buildSecurityHeaders({
          Authorization: `Bearer ${inMemoryStudentSessionToken}`,
        }),
        body: JSON.stringify({}),
      },
      { retries: 1 },
    );
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.valid) {
      if (res.status === 401 || res.status === 403) {
        inMemoryStudentSessionToken = null;
      }
      return {
        valid: false,
        reason: typeof data?.reason === 'string' ? data.reason : `http_${res.status}`,
        statusCode: res.status,
      };
    }
    return {
      valid: true,
      sessionId: typeof data.sessionId === 'string' ? data.sessionId : undefined,
      expiresAtIso: typeof data.expiresAtIso === 'string' ? data.expiresAtIso : undefined,
      statusCode: 200,
    };
  } catch {
    return {
      valid: false,
      reason: 'network_error',
    };
  }
}

export async function revokeServerSession(): Promise<{
  ok: boolean;
  keyWipe: KeyWipeReport;
}> {
  const token = inMemoryStudentSessionToken;
  inMemoryStudentSessionToken = null;
  inMemoryEntitlementToken = null;
  inMemoryAdminToken = null;
  clearVerifiedServerGrants();
  const keyWipe = wipeAllEncryptionKeys({ purgeSessionVaultKeys: true });

  if (!token) return { ok: true, keyWipe };
  try {
    const res = await fetchWithTimeout('/api/session/revoke', {
      method: 'POST',
      headers: buildSecurityHeaders({
        Authorization: `Bearer ${token}`,
      }),
      body: JSON.stringify({}),
    });
    return { ok: res.ok, keyWipe };
  } catch {
    return { ok: false, keyWipe };
  }
}

/**
 * Full client logout routine: revokes server session token, clears all in-memory
 * entitlement/admin tokens, and wipes all Web Crypto AES-256-GCM encryption keys
 * and session-scoped vault artifacts.
 */
export async function performSecureLogout(): Promise<{
  ok: boolean;
  keyWipe: KeyWipeReport;
}> {
  return revokeServerSession();
}

export async function redeemActivationCodeOnServer(code: string): Promise<{
  ok: boolean;
  code?: string;
  error?: string;
  subscription?: SubscriptionState;
}> {
  try {
    const res = await fetchWithTimeout(
      '/api/entitlement/redeem',
      {
        method: 'POST',
        headers: buildSecurityHeaders(),
        body: JSON.stringify({ code }),
      },
      { isLicenseCall: true, timeoutMs: APK_NETWORK_TIMEOUT_MS },
    );
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.token || !data?.license) {
      return {
        ok: false,
        error: typeof data?.error === 'string' ? data.error : 'تعذّر التحقق من كود التفعيل.',
      };
    }
    inMemoryEntitlementToken = data.token;
    const validated = await validateSubscriptionTokenOnServer({
      token: inMemoryEntitlementToken,
      deviceId: resolveEffectiveDeviceIdForHeaders(),
      targetDomainId: 'd2',
      timeoutMs: APK_NETWORK_TIMEOUT_MS,
    });
    if (!validated.valid) {
      inMemoryEntitlementToken = null;
      return {
        ok: false,
        error: 'تعذّر تأكيد صلاحية التوقيع الرقمي من الخادم.',
      };
    }
    return {
      ok: true,
      subscription: validated.state,
    };
  } catch (err) {
    if (err instanceof ApkLicenseNetworkError) {
      return { ok: false, code: err.code, error: err.message };
    }
    return { ok: false, error: 'تعذّر الاتصال بخادم التحقق الأمني. حاول مجدداً.' };
  }
}

export async function verifyServerEntitlementStatus(): Promise<{
  active: boolean;
  subscription: SubscriptionState;
}> {
  const validated = await validateSubscriptionTokenOnServer({
    token: inMemoryEntitlementToken,
    deviceId: getClientDeviceId(),
  });
  if (!validated.valid) {
    inMemoryEntitlementToken = null;
    return { active: false, subscription: createDefaultSubscriptionState() };
  }
  return {
    active: true,
    subscription: validated.state,
  };
}

export async function verifyDomainAccessWithServer(
  domainId: DomainId,
  currentState?: SubscriptionState,
  targetChapterId?: ProgramChapterId,
): Promise<{
  unlocked: boolean;
  state: SubscriptionState;
  reason?: string;
}> {
  const verdict = await ensureDomainUnlockedWithServer(domainId, {
    token: inMemoryEntitlementToken,
    deviceId: getClientDeviceId(),
    currentState,
    targetChapterId,
  });
  if (!verdict.unlocked && domainId !== 'd1') {
    inMemoryEntitlementToken = null;
  }
  return verdict;
}

/**
 * VAGUE 3 (OFF-01): a network outage MUST NOT be indistinguishable from a
 * revocation.
 *
 * `networkUnavailable: true` is returned when the backend could not be reached
 * or timed out. Callers MUST then keep every local right (vault, progress,
 * settings) and MUST NOT treat the chapter as revoked.
 */
export async function verifyPremiumChapterOnServer(chapterId: string): Promise<{
  authorized: boolean;
  licenseSeal?: string;
  reason?: string;
  /** Arabic message shown to the student when the check could not complete. */
  error?: string;
  /** TRUE when the backend was unreachable / timed out (NOT a revocation). */
  networkUnavailable?: boolean;
}> {
  try {
    const headers: Record<string, string> = buildSecurityHeaders();
    if (inMemoryEntitlementToken) {
      headers.Authorization = `Bearer ${inMemoryEntitlementToken}`;
    }
    const res = await fetchWithTimeout(
      `/api/premium/chapters/${encodeURIComponent(chapterId)}`,
      {
        method: 'GET',
        headers,
      },
      { retries: 1 },
    );
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.authorized) {
      if (res.status === 401 || res.status === 403) {
        inMemoryEntitlementToken = null;
      }
      return {
        authorized: false,
        reason: typeof data?.error === 'string' ? data.error : 'المحتوى محمي باشتراك موثّق.',
      };
    }
    return {
      authorized: true,
      licenseSeal: typeof data.licenseSeal === 'string' ? data.licenseSeal : undefined,
    };
  } catch {
    // Explicit network failure: NOT a revocation, NOT a denial of access.
    return {
      authorized: false,
      networkUnavailable: true,
      reason: 'network_error',
      error: 'تعذّر الاتصال بالخادم — يُرجى المحاولة عند عودة الشبكة.',
    };
  }
}

export async function submitPaymentVerificationToServer(
  method: PaymentMethodId,
  fields: PaymentFormFields,
): Promise<{
  ok: boolean;
  error?: string;
  ticket?: PendingPaymentTicket;
}> {
  // SECURITY: Ensure no payment/card data exists in localStorage/sessionStorage
  // and transmit strictly sanitized fields for the active method only.
  purgeUnsafePaymentDataFromStorage();
  const safeFields = createSafePaymentPayloadForTransmission(method, fields);

  try {
    const res = await fetchWithTimeout('/api/payments/submit', {
      method: 'POST',
      headers: buildSecurityHeaders(),
      body: JSON.stringify({ method, fields: safeFields }),
    });
    const data = await res.json().catch(() => null);
    purgeUnsafePaymentDataFromStorage();
    if (!res.ok || !data?.requestId || !data?.claimSecret) {
      return {
        ok: false,
        error: typeof data?.error === 'string' ? data.error : 'تعذّر إرسال طلب التحقق.',
      };
    }
    return {
      ok: true,
      ticket: {
        requestId: data.requestId,
        claimSecret: data.claimSecret,
        method,
        payerLabel: maskPayerLabelForDisplay(data.payerLabel ?? ''),
        submittedAtIso: new Date().toISOString(),
      },
    };
  } catch {
    purgeUnsafePaymentDataFromStorage();
    return { ok: false, error: 'تعذّر الاتصال بالخادم لإرسال الوصل.' };
  }
}

/**
 * VAGUE 3 (PAY-02): only the two opaque server identifiers are required to
 * poll a pending payment. This lets the UI restore a ticket from the durable
 * secure storage WITHOUT ever holding the payment coordinates again.
 */
export async function checkPendingPaymentOnServer(
  ticket: Pick<PendingPaymentTicket, 'requestId' | 'claimSecret'>,
): Promise<{
  ok: boolean;
  paymentStatus?: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string | null;
  subscription?: SubscriptionState;
  error?: string;
}> {
  try {
    const res = await fetchWithTimeout(
      '/api/payments/status',
      {
        method: 'POST',
        headers: buildSecurityHeaders(),
        body: JSON.stringify({
          requestId: ticket.requestId,
          claimSecret: ticket.claimSecret,
        }),
      },
      { retries: 1 },
    );
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      return {
        ok: false,
        error: typeof data?.error === 'string' ? data.error : 'تعذّر فحص حالة الطلب.',
      };
    }
    if (data.paymentStatus === 'approved' && data.token && data.license) {
      inMemoryEntitlementToken = data.token;
      const validated = await validateSubscriptionTokenOnServer({
        token: inMemoryEntitlementToken,
        deviceId: getClientDeviceId(),
        targetDomainId: 'd2',
      });
      if (!validated.valid) {
        inMemoryEntitlementToken = null;
        return {
          ok: false,
          error: 'تعذّر تأكيد صلاحية الترخيص من الخادم.',
        };
      }
      return {
        ok: true,
        paymentStatus: 'approved',
        subscription: validated.state,
      };
    }
    return {
      ok: true,
      paymentStatus: data.paymentStatus,
      rejectionReason: data.rejectionReason ?? null,
    };
  } catch {
    return { ok: false, error: 'تعذّر الاتصال بالخادم.' };
  }
}

/* --------------------------------------------------------------------------
 * ADMIN PANEL CLIENT (Bearer Token strictly in JS memory)
 * ------------------------------------------------------------------------ */

export async function getAdminBootstrapStatusFromServer(): Promise<{
  mode: 'env_configured' | 'claimed' | 'claim_required';
}> {
  try {
    const res = await fetchWithTimeout(
      '/api/admin/bootstrap-status',
      { headers: buildSecurityHeaders() },
      { retries: 1 },
    );
    if (!res.ok) return { mode: 'claimed' };
    const data = await res.json().catch(() => null);
    return { mode: data?.mode ?? 'claimed' };
  } catch {
    return { mode: 'claimed' };
  }
}

export async function claimAdminFirstRunOnServer(passcode: string): Promise<{
  ok: boolean;
  error?: string;
}> {
  try {
    const res = await fetchWithTimeout('/api/admin/claim', {
      method: 'POST',
      headers: buildSecurityHeaders(),
      body: JSON.stringify({ passcode }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.token) {
      return { ok: false, error: data?.error ?? 'تعذّر إعداد كلمة مرور الإدارة.' };
    }
    inMemoryAdminToken = data.token;
    return { ok: true };
  } catch {
    return { ok: false, error: 'تعذّر الاتصال بالخادم.' };
  }
}

export async function loginAdminOnServer(passcode: string): Promise<{
  ok: boolean;
  error?: string;
}> {
  try {
    const res = await fetchWithTimeout('/api/admin/login', {
      method: 'POST',
      headers: buildSecurityHeaders(),
      body: JSON.stringify({ passcode }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.token) {
      return { ok: false, error: data?.error ?? 'كلمة المرور غير صحيحة.' };
    }
    inMemoryAdminToken = data.token;
    return { ok: true };
  } catch {
    return { ok: false, error: 'تعذّر الاتصال بالخادم.' };
  }
}

export async function fetchAdminDashboardFromServer(): Promise<{
  ok: boolean;
  data?: AdminDashboardData;
  error?: string;
}> {
  if (!inMemoryAdminToken) return { ok: false, error: 'يتطلب تسجيل دخول الإدارة.' };
  try {
    const res = await fetchWithTimeout(
      '/api/admin/dashboard',
      {
        headers: buildSecurityHeaders({
          Authorization: `Bearer ${inMemoryAdminToken}`,
        }),
      },
      { retries: 1 },
    );
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) inMemoryAdminToken = null;
      return { ok: false, error: data?.error ?? 'انتهت جلسة الإدارة.' };
    }
    return { ok: true, data };
  } catch {
    return { ok: false, error: 'تعذّر الاتصال بالخادم.' };
  }
}

export async function generateAdminCodeOnServer(input: {
  note: string;
  maxDevices: number;
  payerLabel?: string;
}): Promise<{
  ok: boolean;
  plainCode?: string;
  error?: string;
}> {
  if (!inMemoryAdminToken) return { ok: false, error: 'يتطلب تسجيل دخول الإدارة.' };
  try {
    const res = await fetchWithTimeout('/api/admin/codes/generate', {
      method: 'POST',
      headers: buildSecurityHeaders({
        Authorization: `Bearer ${inMemoryAdminToken}`,
      }),
      body: JSON.stringify(input),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      return { ok: false, error: data?.error ?? 'تعذّر توليد الكود.' };
    }
    return { ok: true, plainCode: data?.plainCode };
  } catch {
    return { ok: false, error: 'تعذّر الاتصال بالخادم.' };
  }
}

export async function approveAdminPaymentOnServer(requestId: string): Promise<{
  ok: boolean;
  plainCode?: string;
  error?: string;
}> {
  if (!inMemoryAdminToken) return { ok: false, error: 'يتطلب تسجيل دخول الإدارة.' };
  try {
    const res = await fetchWithTimeout(
      `/api/admin/payments/${encodeURIComponent(requestId)}/approve`,
      {
        method: 'POST',
        headers: buildSecurityHeaders({
          Authorization: `Bearer ${inMemoryAdminToken}`,
        }),
      },
    );
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      return { ok: false, error: data?.error ?? 'تعذّر قبول الطلب.' };
    }
    return { ok: true, plainCode: data?.plainCode };
  } catch {
    return { ok: false, error: 'تعذّر الاتصال بالخادم.' };
  }
}

export async function rejectAdminPaymentOnServer(
  requestId: string,
  reason: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!inMemoryAdminToken) return { ok: false, error: 'يتطلب تسجيل دخول الإدارة.' };
  try {
    const res = await fetchWithTimeout(
      `/api/admin/payments/${encodeURIComponent(requestId)}/reject`,
      {
        method: 'POST',
        headers: buildSecurityHeaders({
          Authorization: `Bearer ${inMemoryAdminToken}`,
        }),
        body: JSON.stringify({ reason }),
      },
    );
    const data = await res.json().catch(() => null);
    if (!res.ok) return { ok: false, error: data?.error ?? 'تعذّر رفض الطلب.' };
    return { ok: true };
  } catch {
    return { ok: false, error: 'تعذّر الاتصال بالخادم.' };
  }
}

export async function revokeAdminLicenseOnServer(licenseId: string): Promise<{
  ok: boolean;
  error?: string;
}> {
  if (!inMemoryAdminToken) return { ok: false, error: 'يتطلب تسجيل دخول الإدارة.' };
  try {
    const res = await fetchWithTimeout(
      `/api/admin/licenses/${encodeURIComponent(licenseId)}/revoke`,
      {
        method: 'POST',
        headers: buildSecurityHeaders({
          Authorization: `Bearer ${inMemoryAdminToken}`,
        }),
      },
    );
    const data = await res.json().catch(() => null);
    if (!res.ok) return { ok: false, error: data?.error ?? 'تعذّر إلغاء الترخيص.' };
    return { ok: true };
  } catch {
    return { ok: false, error: 'تعذّر الاتصال بالخادم.' };
  }
}
