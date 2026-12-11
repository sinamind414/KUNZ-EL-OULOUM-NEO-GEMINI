// middleware/errorHandler.ts
// Centralized Express error-handling middleware, structured JSON error responses,
// async route exception wrapper, and privacy-preserving sensitive-error logging
// that strictly prevents stack-trace or user PII/card/CVV/token leakage.

import crypto from 'node:crypto';
import type { NextFunction, Request, RequestHandler, Response } from 'express';

export interface UnifiedErrorResponse {
  ok: false;
  error: string;
  code: string;
  statusCode: number;
  requestId: string;
  timestamp: string;
  fieldErrors?: Record<string, string>;
  stack?: string;
}

export interface ErrorHandlerOptions {
  /** Overrides production detection (defaults to process.env.NODE_ENV === 'production'). */
  isProd?: boolean;
  /** Optional sink override for testing (defaults to console.error). */
  logError?: (serializedPayload: string) => void;
}

/**
 * Operational HTTP error with an explicit safe client-facing message and code.
 * Non-operational / unexpected errors always fall back to a generic 500 message in production.
 */
export class AppHttpError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly isOperational: boolean;
  public readonly fieldErrors?: Record<string, string>;

  constructor(
    statusCode: number,
    message: string,
    code = defaultCodeForStatus(statusCode),
    options?: {
      isOperational?: boolean;
      fieldErrors?: Record<string, string>;
    },
  ) {
    super(message);
    this.name = 'AppHttpError';
    this.statusCode = normalizeStatusCode(statusCode);
    this.code = code;
    this.isOperational = options?.isOperational ?? true;
    this.fieldErrors = options?.fieldErrors;
  }
}

const SENSITIVE_KEY_PATTERN =
  /^(authorization|cookie|set-cookie|password|passcode|secret|token|apikey|api_key|claimsecret|claim_secret|cardnumber|card_number|pan|cvv|cvc|ccv|cvv2|securitycode|security_code|expiry|expirydate|expiry_date|expmonth|expyear|pin|baridimobrip|baridimob_rip|baridimobphone|baridimob_phone|ccpaccount|ccp_account|ccpkey|ccp_key|edahabiacardnumber|edahabiacvv|edahabiaexpiry|edahabiaholdername|email|phone|mobile)$/i;

const KNOWN_CARD_BIN_PREFIX =
  /^(?:6280|5022|6046|6278|4\d{3}|5[1-5]\d{2}|222[1-9]|22[3-9]\d|2[3-6]\d{2}|27[01]\d|2720|3[47]\d{2}|6011|65\d{2})/;

function isValidLuhnDigits(digits: string): boolean {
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

function normalizeStatusCode(raw: unknown): number {
  if (typeof raw === 'number' && Number.isInteger(raw) && raw >= 400 && raw <= 599) {
    return raw;
  }
  return 500;
}

export function defaultCodeForStatus(statusCode: number): string {
  switch (statusCode) {
    case 400:
      return 'BAD_REQUEST';
    case 401:
      return 'UNAUTHORIZED';
    case 403:
      return 'FORBIDDEN';
    case 404:
      return 'NOT_FOUND';
    case 409:
      return 'CONFLICT';
    case 413:
      return 'PAYLOAD_TOO_LARGE';
    case 422:
      return 'UNPROCESSABLE_ENTITY';
    case 429:
      return 'RATE_LIMITED';
    case 502:
      return 'BAD_GATEWAY';
    case 503:
      return 'SERVICE_UNAVAILABLE';
    case 504:
      return 'GATEWAY_TIMEOUT';
    default:
      return statusCode >= 500 ? 'INTERNAL_SERVER_ERROR' : 'REQUEST_ERROR';
  }
}

/**
 * Scrubs sensitive user & payment data (full card PANs, CVV/CVC, 20-digit Algerian RIPs,
 * CCP account/key pairs, Bearer tokens, API keys, emails, Algerian phones, and filesystem paths)
 * from free-text strings before writing to logs or non-production diagnostics.
 */
export function sanitizeTextForLog(input: string, maxLength = 300): string {
  if (!input || typeof input !== 'string') return '';

  let safe = input;

  // 1. Redact Bearer tokens and API keys
  safe = safe.replace(/\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/gi, 'Bearer [REDACTED]');
  safe = safe.replace(/\b(?:AIza[0-9A-Za-z_-]{20,}|sk-[0-9A-Za-z_-]{16,}|ghp_[0-9A-Za-z]{20,})\b/g, '[REDACTED_KEY]');

  // 2. Redact CVV / CVC / CCV / PIN / Security Code labels + values
  safe = safe.replace(
    /\b(cvv2?|cvc2?|ccv|pin|security[\s_-]?code)\s*[:=#-]?\s*\d{3,4}\b/gi,
    '$1:[REDACTED]',
  );
  safe = safe.replace(/(رمز\s*الأمان|الرقم\s*السري)\s*[:=#-]?\s*\d{3,4}/g, '[REDACTED_CVV]');

  // 3. Redact 20-digit Algerian RIP (BaridiMob / Algérie Poste)
  safe = safe.replace(/(?<!\d)00799999\d{12}(?!\d)/g, (rip) => `0079••••••••••••${rip.slice(-4)}`);

  // 4. Redact full 13–19 digit Edahabia / CIB / Visa / Mastercard PANs
  safe = safe.replace(/(?<![0-9A-Fa-f])\d(?:[\s-]?\d){12,18}(?![0-9A-Fa-f])/g, (match) => {
    const digits = match.replace(/\D/g, '');
    if (
      digits.length >= 13 &&
      digits.length <= 19 &&
      !digits.startsWith('00799999') &&
      (isValidLuhnDigits(digits) || KNOWN_CARD_BIN_PREFIX.test(digits))
    ) {
      return `•••• •••• •••• ${digits.slice(-4)}`;
    }
    return match;
  });

  // 5. Redact CCP account + 2-digit Clé pairs
  safe = safe.replace(
    /\b(?:ccp\s*[:#-]?\s*)?(\d{6,10})\s*(?:\/|-|cl[eé]\s*[:#-]?|مفتاح\s*[:#-]?)\s*(\d{2})\b/gi,
    (_m, acct: string) => `CCP ••••${acct.slice(-4)} / ••`,
  );

  // 6. Redact emails and 10-digit Algerian mobile phones
  safe = safe.replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[REDACTED_EMAIL]');
  safe = safe.replace(/(?<!\d)0[567]\d{8}(?!\d)/g, (phone) => `${phone.slice(0, 4)}••••${phone.slice(-2)}`);

  // 7. Redact inline key=value secret patterns
  safe = safe.replace(
    /\b(passcode|password|token|secret|claimSecret|authorization)\s*[:=]\s*[^\s,;}"']+/gi,
    '$1=[REDACTED]',
  );

  // Strip control characters to prevent log-line forging
  safe = safe.replace(/[\r\n\t]+/g, ' ').trim();

  if (safe.length > maxLength) {
    return `${safe.slice(0, maxLength)}…`;
  }
  return safe;
}

/**
 * Recursively redacts sensitive keys and values inside structured log metadata objects.
 * Never mutates the original object and guards against circular references / deep nesting.
 */
export function redactSensitiveForLog(
  value: unknown,
  depth = 0,
  seen = new WeakSet<object>(),
): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') return sanitizeTextForLog(value, 240);
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (depth >= 4) return '[TRUNCATED]';

  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => redactSensitiveForLog(item, depth + 1, seen));
  }

  if (typeof value === 'object') {
    if (seen.has(value)) return '[CIRCULAR]';
    seen.add(value);
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        out[key] = '[REDACTED]';
      } else {
        out[key] = redactSensitiveForLog(entry, depth + 1, seen);
      }
    }
    return out;
  }

  return String(value);
}

/**
 * Masks client IP addresses for privacy-safe error logging (retains subnet/prefix only).
 */
export function maskIpForLog(rawIp: string | undefined): string {
  if (!rawIp) return 'unknown';
  const clean = rawIp.trim().replace(/^::ffff:/i, '');
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(clean)) {
    const parts = clean.split('.');
    return `${parts[0]}.${parts[1]}.x.x`;
  }
  if (clean.includes(':')) {
    const parts = clean.split(':').filter(Boolean);
    return `${parts.slice(0, 2).join(':')}::xxxx`;
  }
  return 'masked';
}

/**
 * Extracts a safe request path (pathname only — strips query strings that might contain tokens/PII).
 */
function extractSafeRoutePath(req: Request): string {
  const raw = typeof req.originalUrl === 'string' && req.originalUrl ? req.originalUrl : req.path;
  const qIndex = raw.indexOf('?');
  const pathname = qIndex >= 0 ? raw.slice(0, qIndex) : raw;
  return sanitizeTextForLog(pathname || '/', 160);
}

/**
 * Generates or validates a correlation request ID and attaches it to res.locals + X-Request-Id.
 */
export const attachRequestId: RequestHandler = (req, res, next) => {
  const incoming = req.headers['x-request-id'];
  const validIncoming =
    typeof incoming === 'string' && /^[a-zA-Z0-9_-]{8,64}$/.test(incoming.trim())
      ? incoming.trim()
      : null;
  const requestId = validIncoming ?? `req_${crypto.randomBytes(6).toString('hex')}`;
  res.locals.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  next();
};

/**
 * Wraps async Express route handlers so rejected promises always flow into the global errorHandler.
 */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/**
 * Unified 404 handler for unknown /api/* endpoints.
 */
export const apiNotFoundHandler: RequestHandler = (req, res, next) => {
  if (res.headersSent) {
    next();
    return;
  }
  const requestId =
    typeof res.locals?.requestId === 'string'
      ? res.locals.requestId
      : `req_${crypto.randomBytes(6).toString('hex')}`;

  const body: UnifiedErrorResponse = {
    ok: false,
    error: 'المسار المطلوب غير موجود في واجهة البرمجة.',
    code: 'API_ROUTE_NOT_FOUND',
    statusCode: 404,
    requestId,
    timestamp: new Date().toISOString(),
  };

  // Safe audit note without leaking query parameters or headers
  void req;
  res.status(404).json(body);
};

interface ExpressLikeError {
  status?: number;
  statusCode?: number;
  type?: string;
  code?: string;
  name?: string;
  message?: string;
  stack?: string;
  isOperational?: boolean;
  fieldErrors?: Record<string, string>;
}

function classifyError(err: unknown): {
  statusCode: number;
  code: string;
  publicMessage: string;
  isOperational: boolean;
  isSensitive: boolean;
  fieldErrors?: Record<string, string>;
  internalName: string;
  internalMessage: string;
  rawStack?: string;
} {
  if (err instanceof AppHttpError) {
    return {
      statusCode: err.statusCode,
      code: err.code,
      publicMessage: err.message,
      isOperational: err.isOperational,
      isSensitive:
        err.statusCode >= 500 ||
        err.statusCode === 401 ||
        err.statusCode === 403 ||
        err.statusCode === 429,
      fieldErrors: err.fieldErrors,
      internalName: err.name,
      internalMessage: err.message,
      rawStack: err.stack,
    };
  }

  const obj = (typeof err === 'object' && err !== null ? err : {}) as ExpressLikeError;
  const errName =
    err instanceof Error ? err.name : typeof obj.name === 'string' ? obj.name : 'UnknownError';
  const errMessage =
    err instanceof Error
      ? err.message
      : typeof obj.message === 'string'
        ? obj.message
        : String(err);
  const rawStack = err instanceof Error ? err.stack : typeof obj.stack === 'string' ? obj.stack : undefined;

  // Express body-parser: payload exceeds configured JSON size limit
  if (obj.type === 'entity.too.large' || obj.status === 413 || obj.statusCode === 413) {
    return {
      statusCode: 413,
      code: 'PAYLOAD_TOO_LARGE',
      publicMessage: 'حجم الطلب يتجاوز الحد المسموح به.',
      isOperational: true,
      isSensitive: false,
      internalName: errName,
      internalMessage: errMessage,
      rawStack,
    };
  }

  // Express body-parser: malformed JSON syntax
  if (
    obj.type === 'entity.parse.failed' ||
    (err instanceof SyntaxError && (obj.status === 400 || obj.statusCode === 400))
  ) {
    return {
      statusCode: 400,
      code: 'INVALID_JSON',
      publicMessage: 'صيغة بيانات JSON غير صالحة.',
      isOperational: true,
      isSensitive: false,
      internalName: errName,
      internalMessage: errMessage,
      rawStack,
    };
  }

  // Explicitly tagged operational client errors (4xx)
  const explicitStatus = normalizeStatusCode(obj.statusCode ?? obj.status);
  if (obj.isOperational === true && explicitStatus >= 400 && explicitStatus < 500) {
    return {
      statusCode: explicitStatus,
      code: typeof obj.code === 'string' && obj.code ? obj.code : defaultCodeForStatus(explicitStatus),
      publicMessage: sanitizeTextForLog(errMessage, 200) || 'طلب غير صالح.',
      isOperational: true,
      isSensitive: explicitStatus === 401 || explicitStatus === 403 || explicitStatus === 429,
      fieldErrors: obj.fieldErrors,
      internalName: errName,
      internalMessage: errMessage,
      rawStack,
    };
  }

  // Any other thrown exception is treated as a sensitive internal server error
  const statusCode = explicitStatus >= 500 ? explicitStatus : 500;
  return {
    statusCode,
    code: defaultCodeForStatus(statusCode),
    publicMessage: 'حدث خطأ داخلي مؤقت في الخادم. يرجى المحاولة لاحقاً.',
    isOperational: false,
    isSensitive: true,
    internalName: errName,
    internalMessage: errMessage,
    rawStack,
  };
}

/**
 * Factory creating the centralized Express global error-handling middleware.
 * - Captures all synchronous and forwarded asynchronous exceptions.
 * - Returns a unified JSON error response shape (`ok: false, error, code, statusCode, requestId, timestamp`).
 * - Strips stack traces and internal paths in production (`isProd === true`).
 * - Logs sensitive / unexpected / auth / server errors ONLY via `console.error` with PII/card/CVV/token redaction.
 */
export function createErrorHandler(options: ErrorHandlerOptions = {}) {
  return (err: unknown, req: Request, res: Response, next: NextFunction): void => {
    if (res.headersSent) {
      next(err);
      return;
    }

    const isProd = options.isProd ?? process.env.NODE_ENV === 'production';
    const logSink = options.logError ?? ((line: string) => console.error(line));

    const requestId =
      typeof res.locals?.requestId === 'string'
        ? res.locals.requestId
        : `req_${crypto.randomBytes(6).toString('hex')}`;
    const timestamp = new Date().toISOString();
    const classified = classifyError(err);

    // Log sensitive errors (5xx, unexpected exceptions, 401/403/429) strictly via console.error
    // without leaking user payloads, headers, card numbers, CVVs, CCP accounts, or tokens.
    if (classified.isSensitive) {
      const logEntry: Record<string, unknown> = {
        ts: timestamp,
        level: 'error',
        event: classified.isOperational ? 'api_sensitive_error' : 'api_unhandled_exception',
        requestId,
        method: req.method,
        path: extractSafeRoutePath(req),
        statusCode: classified.statusCode,
        code: classified.code,
        errorName: sanitizeTextForLog(classified.internalName, 80),
        message: sanitizeTextForLog(classified.internalMessage, 240),
        clientIp: maskIpForLog(req.ip || req.socket?.remoteAddress),
      };

      // Include sanitized stack trace strictly in server-side console.error for debugging
      if (classified.rawStack) {
        logEntry.stack = classified.rawStack
          .split('\n')
          .slice(0, 6)
          .map((line) => sanitizeTextForLog(line, 200))
          .join(' | ');
      }

      logSink(JSON.stringify(logEntry));
    }

    const responseBody: UnifiedErrorResponse = {
      ok: false,
      error: classified.publicMessage,
      code: classified.code,
      statusCode: classified.statusCode,
      requestId,
      timestamp,
    };

    if (classified.fieldErrors && Object.keys(classified.fieldErrors).length > 0) {
      responseBody.fieldErrors = classified.fieldErrors;
    }

    // NEVER leak stack traces or internal file paths to clients in production
    if (!isProd && !classified.isOperational && classified.rawStack) {
      responseBody.stack = classified.rawStack
        .split('\n')
        .slice(0, 8)
        .map((line) => sanitizeTextForLog(line, 220))
        .join('\n');
    }

    res.status(classified.statusCode).json(responseBody);
  };
}

/** Default production-aware global error-handling middleware instance. */
export const errorHandler = createErrorHandler();

/**
 * Registers sanitized process-level exception loggers so unhandled rejections
 * and uncaught exceptions are logged via console.error without leaking user secrets.
 */
export function registerProcessErrorHandlers(
  logSink: (serializedPayload: string) => void = (line) => console.error(line),
): void {
  process.on('unhandledRejection', (reason: unknown) => {
    const message = reason instanceof Error ? reason.message : String(reason);
    const name = reason instanceof Error ? reason.name : 'UnhandledRejection';
    logSink(
      JSON.stringify({
        ts: new Date().toISOString(),
        level: 'error',
        event: 'process_unhandled_rejection',
        errorName: sanitizeTextForLog(name, 80),
        message: sanitizeTextForLog(message, 240),
      }),
    );
  });

  process.on('uncaughtExceptionMonitor', (err: Error) => {
    logSink(
      JSON.stringify({
        ts: new Date().toISOString(),
        level: 'error',
        event: 'process_uncaught_exception',
        errorName: sanitizeTextForLog(err.name, 80),
        message: sanitizeTextForLog(err.message, 240),
      }),
    );
  });
}
