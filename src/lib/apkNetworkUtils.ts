// src/lib/apkNetworkUtils.ts
// Shared network hardening, absolute URL resolution, strict 9-second AbortController timeouts,
// and native Android device-ID resolution for APK license activation & verification.
// Compatible with both Option A (server activation) and Option B (offline signed tokens).

/** Strict default network timeout for APK activation/verification requests (8–10 s window). */
export const APK_NETWORK_TIMEOUT_MS = 9_000;
export const APK_MIN_NETWORK_TIMEOUT_MS = 8_000;
export const APK_MAX_NETWORK_TIMEOUT_MS = 10_000;

export type ApkLicenseErrorCode =
  | 'API_BASE_URL_NOT_CONFIGURED'
  | 'INSECURE_API_URL'
  | 'INVALID_API_URL'
  | 'REQUEST_TIMEOUT'
  | 'NETWORK_ERROR'
  | 'HTTP_ERROR'
  | 'INVALID_RESPONSE'
  | 'NATIVE_ANDROID_ID_UNAVAILABLE'
  | 'OFFLINE_TOKEN_MALFORMED'
  | 'OFFLINE_PUBLIC_KEY_MISSING'
  | 'OFFLINE_SIGNATURE_INVALID'
  | 'OFFLINE_DEVICE_MISMATCH'
  | 'OFFLINE_LICENSE_EXPIRED'
  | 'BETA_LICENSE_EXPIRED'
  | 'CRYPTO_UNAVAILABLE'
  | 'CRYPTO_UNSUPPORTED';

export class ApkLicenseNetworkError extends Error {
  public readonly code: ApkLicenseErrorCode;
  public readonly timeoutMs?: number;
  public readonly causeError?: unknown;

  constructor(
    code: ApkLicenseErrorCode,
    message: string,
    options?: { timeoutMs?: number; cause?: unknown },
  ) {
    super(message);
    this.name = 'ApkLicenseNetworkError';
    this.code = code;
    this.timeoutMs = options?.timeoutMs;
    this.causeError = options?.cause;
  }
}

export interface ApiUrlResolutionOptions {
  /** Explicit API base URL override (takes precedence over native bridge and env). */
  apiBaseUrl?: string;
  /** Explicit APK runtime override (primarily for deterministic unit tests). */
  isApkRuntime?: boolean;
  /** Explicit production mode override (primarily for deterministic unit tests). */
  isProduction?: boolean;
}

export type ResolvedLicenseApiUrl =
  | {
      ok: true;
      url: string;
      isAbsolute: boolean;
    }
  | {
      ok: false;
      code: 'API_BASE_URL_NOT_CONFIGURED' | 'INSECURE_API_URL' | 'INVALID_API_URL';
      error: string;
    };

export interface ApkDeviceIdResolution {
  ok: boolean;
  deviceId?: string;
  source?: 'native_android_id' | 'web_dev_fallback';
  code?: 'NATIVE_ANDROID_ID_UNAVAILABLE';
  error?: string;
}

interface GlobalWindowWithNativeBridges {
  KunzAndroidSecurity?: {
    apiBaseUrl?: string;
    androidDeviceId?: string;
    getAndroidDeviceId?: () => string | null | undefined;
  };
  Android?: {
    getAndroidId?: () => string | null | undefined;
  };
  Capacitor?: {
    isNativePlatform?: () => boolean;
  };
  location?: {
    protocol?: string;
  };
}

function getWindowRef(): GlobalWindowWithNativeBridges | undefined {
  return typeof window !== 'undefined'
    ? (window as unknown as GlobalWindowWithNativeBridges)
    : undefined;
}

function readEnvApiBaseUrl(): string | undefined {
  try {
    const metaEnv =
      typeof import.meta !== 'undefined'
        ? (import.meta as unknown as { env?: Record<string, string | undefined> }).env
        : undefined;
    if (metaEnv && typeof metaEnv.VITE_API_BASE_URL === 'string') {
      return metaEnv.VITE_API_BASE_URL;
    }
  } catch {
    // Ignore import.meta access errors in non-ESM contexts
  }
  if (typeof process !== 'undefined' && process.env) {
    return process.env.VITE_API_BASE_URL;
  }
  return undefined;
}

/**
 * Detects whether the app is executing inside a packaged Android APK / WebView / Capacitor shell.
 */
export function isNativeApkRuntime(options?: { isApkRuntime?: boolean }): boolean {
  if (typeof options?.isApkRuntime === 'boolean') {
    return options.isApkRuntime;
  }
  const win = getWindowRef();
  if (!win) return false;
  if (Boolean(win.KunzAndroidSecurity)) return true;
  if (typeof win.Capacitor?.isNativePlatform === 'function') {
    try {
      if (win.Capacitor.isNativePlatform()) return true;
    } catch {
      // Ignore native bridge probe errors
    }
  }
  const protocol = win.location?.protocol;
  return protocol === 'capacitor:' || protocol === 'file:';
}

/**
 * Detects whether the app is executing in a production build/environment.
 */
export function isProductionEnvironment(options?: { isProduction?: boolean }): boolean {
  if (typeof options?.isProduction === 'boolean') {
    return options.isProduction;
  }
  try {
    const metaEnv =
      typeof import.meta !== 'undefined'
        ? (import.meta as unknown as { env?: Record<string, unknown> }).env
        : undefined;
    if (metaEnv) {
      if (typeof metaEnv.PROD === 'boolean') return metaEnv.PROD;
      if (typeof metaEnv.MODE === 'string') return metaEnv.MODE === 'production';
    }
  } catch {
    // Ignore
  }
  if (typeof process !== 'undefined' && process.env?.NODE_ENV) {
    return process.env.NODE_ENV === 'production';
  }
  return false;
}

function isLocalDevHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '::1' ||
    lower === '10.0.2.2' // Android emulator host loopback
  );
}

/**
 * Resolves a license/activation API path to a validated URL:
 * - In APK runtime: ALWAYS requires a configured absolute URL (never falls back to `/api/...`).
 * - In production (or non-local APK hosts): strictly enforces `https://`.
 * - Rejects malformed URLs, credentials in URL, or protocol-relative injection paths.
 */
export function resolveLicenseApiUrl(
  path: string,
  options: ApiUrlResolutionOptions = {},
): ResolvedLicenseApiUrl {
  const trimmedPath = (path ?? '').trim();
  if (!trimmedPath || trimmedPath.startsWith('//') || /[\r\n\0]/.test(trimmedPath)) {
    return {
      ok: false,
      code: 'INVALID_API_URL',
      error: 'مسار طلب التفعيل غير صالح.',
    };
  }
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmedPath)) {
    return {
      ok: false,
      code: 'INVALID_API_URL',
      error: 'مسار نقطة النهاية يجب أن يكون مساراً نسبياً يبدأ بـ /api/.',
    };
  }
  const cleanPath = trimmedPath.startsWith('/') ? trimmedPath : `/${trimmedPath}`;

  const win = getWindowRef();
  const isApk = isNativeApkRuntime(options);
  const isProd = isProductionEnvironment(options);

  const rawBase = (
    options.apiBaseUrl ??
    win?.KunzAndroidSecurity?.apiBaseUrl ??
    readEnvApiBaseUrl() ??
    ''
  ).trim();

  if (!rawBase) {
    if (isApk) {
      return {
        ok: false,
        code: 'API_BASE_URL_NOT_CONFIGURED',
        error:
          'عنوان خادم التفعيل غير مضبوط (VITE_API_BASE_URL). لا يمكن إرسال طلب نسبي من نسخة APK — يمكنك استخدام التفعيل عبر رمز موقّع دون إنترنت أو ضبط الخادم.',
      };
    }
    return {
      ok: true,
      url: cleanPath,
      isAbsolute: false,
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(rawBase);
  } catch {
    return {
      ok: false,
      code: 'INVALID_API_URL',
      error: 'صيغة عنوان خادم التفعيل (VITE_API_BASE_URL) غير صالحة.',
    };
  }

  if (parsed.username || parsed.password) {
    return {
      ok: false,
      code: 'INVALID_API_URL',
      error: 'لا يُسمح بتضمين بيانات اعتماد داخل عنوان خادم التفعيل.',
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      ok: false,
      code: 'INSECURE_API_URL',
      error: 'بروتوكول خادم التفعيل غير مدعوم. يجب استخدام https://.',
    };
  }

  if (parsed.protocol === 'http:') {
    const allowLocalHttpInDev = !isProd && isLocalDevHost(parsed.hostname);
    if (!allowLocalHttpInDev) {
      return {
        ok: false,
        code: 'INSECURE_API_URL',
        error:
          'يلزم استخدام بروتوكول مشفّر https:// لخادم التفعيل في بيئة الإنتاج ونسخة APK.',
      };
    }
  }

  const normalizedOriginAndPrefix = `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}`;
  return {
    ok: true,
    url: `${normalizedOriginAndPrefix}${cleanPath}`,
    isAbsolute: true,
  };
}

export interface ApkFetchTimeoutOptions {
  /** Request timeout in milliseconds (defaults to 9000 ms, within the 8–10 s window). */
  timeoutMs?: number;
  /** Optional fetch implementation override (for tests). */
  fetchImpl?: typeof fetch;
  /** Optional timer overrides (for deterministic timeout/cleanup tests). */
  setTimeoutImpl?: typeof setTimeout;
  clearTimeoutImpl?: typeof clearTimeout;
}

/**
 * Executes a license/activation network request guarded by a strict AbortController timeout
 * (default 9000 ms) with guaranteed `clearTimeout` cleanup inside `finally`.
 * Throws `ApkLicenseNetworkError` with a structured `code` on timeout or network failure.
 */
export async function fetchWithApkTimeout(
  url: string,
  init: RequestInit = {},
  options: ApkFetchTimeoutOptions = {},
): Promise<Response> {
  const fetchFn = options.fetchImpl ?? globalThis.fetch;
  if (typeof fetchFn !== 'function') {
    throw new ApkLicenseNetworkError(
      'NETWORK_ERROR',
      'واجهة الاتصال بالشبكة غير متاحة حالياً. تبقى رخصتك المفعّلة صالحة للعمل دون إنترنت.',
    );
  }

  const requestedTimeout = options.timeoutMs ?? APK_NETWORK_TIMEOUT_MS;
  const timeoutMs =
    Number.isFinite(requestedTimeout) && requestedTimeout > 0
      ? Math.min(requestedTimeout, 15_000)
      : APK_NETWORK_TIMEOUT_MS;

  const setTimer = options.setTimeoutImpl ?? setTimeout;
  const clearTimer = options.clearTimeoutImpl ?? clearTimeout;

  const controller = new AbortController();
  const externalSignal = init.signal;
  let timedOut = false;

  if (externalSignal?.aborted) {
    controller.abort(externalSignal.reason);
  }

  const onExternalAbort = () => {
    controller.abort(externalSignal?.reason);
  };
  externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

  const timer = setTimer(() => {
    timedOut = true;
    controller.abort(
      new DOMException(`APK license request timed out after ${timeoutMs}ms`, 'AbortError'),
    );
  }, timeoutMs);

  try {
    return await fetchFn(url, {
      ...init,
      signal: controller.signal,
    });
  } catch (err) {
    if (timedOut) {
      throw new ApkLicenseNetworkError(
        'REQUEST_TIMEOUT',
        `انتهت مهلة الاتصال بخادم التفعيل (${Math.round(timeoutMs / 1000)} ثوانٍ). يمكنك مواصلة استخدام رخصتك المفعّلة دون إنترنت، أو إعادة المحاولة لاحقاً.`,
        { timeoutMs, cause: err },
      );
    }
    throw new ApkLicenseNetworkError(
      'NETWORK_ERROR',
      'تعذّر الاتصال بخادم التفعيل بسبب انقطاع الشبكة. تبقى رخصتك المفعّلة صالحة للعمل دون إنترنت.',
      { cause: err },
    );
  } finally {
    clearTimer(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

const VALID_DEVICE_ID_REGEX = /^[a-zA-Z0-9._:-]{8,128}$/;

function sanitizeCandidateDeviceId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!VALID_DEVICE_ID_REGEX.test(trimmed)) return null;
  return trimmed;
}

/**
 * Resolves the device identifier for APK license binding:
 * 1. Strictly prioritizes the native Android device ID (`KunzAndroidSecurity.getAndroidDeviceId()`
 *    or `androidDeviceId` or `window.Android.getAndroidId()`).
 * 2. Falls back explicitly to `getClientDeviceId()` ONLY in Web/Dev environments.
 * 3. In production APK mode without a native Android ID, fails cleanly with a structured error
 *    instead of silently binding a paid/beta license to a volatile browser storage ID.
 */
export function resolveNativeAndroidDeviceId(options?: {
  nativeAndroidIdOverride?: string | null;
  isApkRuntime?: boolean;
  isProduction?: boolean;
  webFallbackDeviceId?: string;
  fallbackDeviceIdProvider?: () => string;
}): ApkDeviceIdResolution {
  const overrideId = sanitizeCandidateDeviceId(options?.nativeAndroidIdOverride);
  if (overrideId) {
    return {
      ok: true,
      deviceId: overrideId,
      source: 'native_android_id',
    };
  }

  const win = getWindowRef();
  if (win) {
    let bridgeId: string | null = null;
    try {
      if (typeof win.KunzAndroidSecurity?.getAndroidDeviceId === 'function') {
        bridgeId = sanitizeCandidateDeviceId(win.KunzAndroidSecurity.getAndroidDeviceId());
      }
    } catch {
      bridgeId = null;
    }
    if (!bridgeId) {
      bridgeId = sanitizeCandidateDeviceId(win.KunzAndroidSecurity?.androidDeviceId);
    }
    if (!bridgeId && typeof win.Android?.getAndroidId === 'function') {
      try {
        bridgeId = sanitizeCandidateDeviceId(win.Android.getAndroidId());
      } catch {
        bridgeId = null;
      }
    }
    if (bridgeId) {
      return {
        ok: true,
        deviceId: bridgeId,
        source: 'native_android_id',
      };
    }
  }

  const isApk = isNativeApkRuntime(options);
  const isProd = isProductionEnvironment(options);
  if (isApk && isProd) {
    return {
      ok: false,
      code: 'NATIVE_ANDROID_ID_UNAVAILABLE',
      error:
        'تعذّر قراءة معرّف جهاز Android الأصلي من التطبيق. أعد تشغيل التطبيق أو حدّث النسخة.',
    };
  }

  const providedFallback = options?.fallbackDeviceIdProvider
    ? sanitizeCandidateDeviceId(options.fallbackDeviceIdProvider())
    : null;
  const fallback =
    sanitizeCandidateDeviceId(options?.webFallbackDeviceId) ??
    providedFallback ??
    'web-dev-device-fallback';
  return {
    ok: true,
    deviceId: fallback,
    source: 'web_dev_fallback',
  };
}
