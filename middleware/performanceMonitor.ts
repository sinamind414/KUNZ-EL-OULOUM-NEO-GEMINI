// middleware/performanceMonitor.ts
// Express performance monitoring middleware that measures API endpoint latency
// using a monotonic high-resolution clock, flags slow requests via structured
// system logs, and strictly excludes sensitive routes for compliance.

import path from 'node:path';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { sanitizeTextForLog } from './errorHandler.ts';

export type PerformanceLogLevel = 'info' | 'warn';

export interface PerformanceLogEntry {
  ts: string;
  channel: 'API_PERFORMANCE';
  level: PerformanceLogLevel;
  event: 'api_request_completed' | 'api_slow_request';
  requestId: string;
  method: string;
  route: string;
  statusCode: number;
  durationMs: number;
  slow: boolean;
  slowThresholdMs: number;
  aborted: boolean;
}

export interface PerformanceLogSink {
  info: (serializedLine: string) => void;
  warn: (serializedLine: string) => void;
}

export interface PerformanceMonitorOptions {
  /** Only paths under this prefix are monitored. Defaults to '/api'. */
  apiPrefix?: string;
  /** Default slow-request threshold in milliseconds. Defaults to PERF_SLOW_THRESHOLD_MS or 500ms. */
  slowThresholdMs?: number;
  /** Optional per-route slow-request thresholds keyed by normalized route template (e.g. '/api/tts'). */
  routeSlowThresholdsMs?: Record<string, number>;
  /** Replaces default sensitive route exclusion rules when explicitly provided. */
  excludedPatterns?: readonly (string | RegExp)[];
  /** Additional exclusion patterns appended to the active exclusion list. */
  extraExcludedPatterns?: readonly (string | RegExp)[];
  /** Structured system log sink (defaults to console.log for normal and console.warn for slow requests). */
  sink?: PerformanceLogSink;
  /** Injectable monotonic clock in nanoseconds (defaults to process.hrtime.bigint). */
  nowNs?: () => bigint;
  /** Injectable wall clock for timestamps (defaults to () => new Date()). */
  nowDate?: () => Date;
}

/**
 * Default compliance exclusion rules: authentication, passcode/admin operations,
 * payment submissions/status checks, session token lifecycle, license redemption,
 * and audit paths are strictly excluded from performance telemetry logs.
 */
export const DEFAULT_SENSITIVE_ROUTE_EXCLUSIONS: readonly RegExp[] = Object.freeze([
  /^\/api\/admin(?:\/|$)/i,
  /^\/api\/payments?(?:\/|$)/i,
  /^\/api\/session(?:\/|$)/i,
  /^\/api\/entitlement\/redeem(?:\/|$)/i,
  /^\/api\/auth(?:\/|$)/i,
  /^\/api\/login(?:\/|$)/i,
  /^\/api\/pass(?:word|code)(?:\/|$)/i,
  /^\/api\/billing(?:\/|$)/i,
  /^\/api\/audit(?:\/|$)/i,
]);

const DEFAULT_SLOW_THRESHOLD_MS = 500;
const MIN_SLOW_THRESHOLD_MS = 10;
const MAX_SLOW_THRESHOLD_MS = 60_000;

const UUID_SEGMENT_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NUMERIC_SEGMENT_RE = /^\d{2,}$/;
const OPAQUE_ID_SEGMENT_RE = /^[A-Za-z0-9_-]{16,}$/;
const HTTP_METHOD_RE = /^[A-Z]{3,12}$/;

/**
 * Resolves a validated slow-request threshold in milliseconds from an explicit value
 * or the optional PERF_SLOW_THRESHOLD_MS environment variable.
 */
export function resolveSlowThresholdMs(
  explicitMs?: number,
  envValue: string | undefined = process.env.PERF_SLOW_THRESHOLD_MS,
): number {
  const candidate =
    typeof explicitMs === 'number'
      ? explicitMs
      : envValue !== undefined && envValue.trim() !== ''
        ? Number(envValue)
        : DEFAULT_SLOW_THRESHOLD_MS;

  if (!Number.isFinite(candidate)) {
    return DEFAULT_SLOW_THRESHOLD_MS;
  }
  return Math.min(
    MAX_SLOW_THRESHOLD_MS,
    Math.max(MIN_SLOW_THRESHOLD_MS, Math.round(candidate)),
  );
}

/**
 * Safely decodes percent-encoded URL path segments up to two passes (blocking double-encoding
 * tricks like `%252f`) without throwing on malformed percent sequences.
 */
function safeDecodePathname(rawPath: string): string {
  let current = rawPath;
  for (let pass = 0; pass < 2; pass += 1) {
    try {
      const decoded = decodeURIComponent(current);
      if (decoded === current) break;
      current = decoded;
    } catch {
      // Malformed percent sequence: decode valid sequences individually so traversal/sensitive
      // route names remain detectable even inside malformed input.
      const partial = current.replace(/%[0-9a-fA-F]{2}/g, (seq) => {
        try {
          return decodeURIComponent(seq);
        } catch {
          return seq;
        }
      });
      if (partial === current) break;
      current = partial;
    }
  }
  return current;
}

/**
 * Canonicalizes a request URL or path for reliable compliance matching:
 * - strips query strings and hash fragments
 * - safely decodes percent-encoding (up to 2 passes)
 * - converts backslashes to forward slashes
 * - resolves `.` and `..` segments and collapses duplicate slashes
 * - strips trailing slash (except root `/`)
 */
export function normalizePathForMatch(rawUrlOrPath: string): string {
  if (!rawUrlOrPath || typeof rawUrlOrPath !== 'string') return '/';

  let pathname = rawUrlOrPath;
  const hashIdx = pathname.indexOf('#');
  if (hashIdx >= 0) pathname = pathname.slice(0, hashIdx);
  const queryIdx = pathname.indexOf('?');
  if (queryIdx >= 0) pathname = pathname.slice(0, queryIdx);

  pathname = safeDecodePathname(pathname);
  pathname = pathname.replace(/\\/g, '/').replace(/[\r\n\t\0]+/g, '');
  if (!pathname.startsWith('/')) {
    pathname = `/${pathname}`;
  }

  let normalized = path.posix.normalize(pathname);
  if (!normalized.startsWith('/')) {
    normalized = `/${normalized}`;
  }
  if (normalized.length > 1 && normalized.endsWith('/')) {
    normalized = normalized.slice(0, -1);
  }
  return normalized;
}

function matchesExclusionRule(normalizedPath: string, rule: string | RegExp): boolean {
  if (rule instanceof RegExp) {
    rule.lastIndex = 0;
    return rule.test(normalizedPath);
  }
  const normalizedRule = normalizePathForMatch(rule).toLowerCase();
  const lowerPath = normalizedPath.toLowerCase();
  if (normalizedRule === '/') return true;
  return lowerPath === normalizedRule || lowerPath.startsWith(`${normalizedRule}/`);
}

/**
 * Returns true if the request path matches any compliance exclusion rule.
 */
export function isSensitiveExcludedPath(
  rawUrlOrPath: string,
  patterns: readonly (string | RegExp)[] = DEFAULT_SENSITIVE_ROUTE_EXCLUSIONS,
): boolean {
  const normalized = normalizePathForMatch(rawUrlOrPath);
  return patterns.some((rule) => matchesExclusionRule(normalized, rule));
}

/**
 * Returns true iff the request targets the monitored API namespace and is NOT excluded
 * by any sensitive-route compliance rule.
 */
export function isMonitoredApiPath(
  rawUrlOrPath: string,
  apiPrefix = '/api',
  excludedPatterns: readonly (string | RegExp)[] = DEFAULT_SENSITIVE_ROUTE_EXCLUSIONS,
): boolean {
  const normalizedPrefix = normalizePathForMatch(apiPrefix).toLowerCase();
  const normalizedPath = normalizePathForMatch(rawUrlOrPath);
  const lowerPath = normalizedPath.toLowerCase();

  const inApiNamespace =
    normalizedPrefix === '/' ||
    lowerPath === normalizedPrefix ||
    lowerPath.startsWith(`${normalizedPrefix}/`);

  if (!inApiNamespace) {
    return false;
  }

  return !isSensitiveExcludedPath(normalizedPath, excludedPatterns);
}

/**
 * Produces a low-cardinality, PII-free route label for performance logs.
 * - Uses Express's parameterized route pattern (`req.baseUrl + req.route.path`) when matched.
 * - For unmatched paths (e.g. 404s), strips query parameters, masks dynamic/opaque ID segments,
 *   and scrubs the result with `sanitizeTextForLog`.
 */
export function resolveSafeRouteLabel(
  req: Pick<Request, 'baseUrl' | 'route' | 'originalUrl' | 'path'>,
): string {
  const routeObj = req.route as { path?: unknown } | undefined;
  if (routeObj && typeof routeObj.path === 'string' && routeObj.path.length > 0) {
    const base = typeof req.baseUrl === 'string' ? req.baseUrl : '';
    const combined = normalizePathForMatch(`${base}${routeObj.path}`);
    return sanitizeTextForLog(combined, 160) || '/';
  }

  const rawCandidate =
    typeof req.originalUrl === 'string' && req.originalUrl.length > 0
      ? req.originalUrl
      : typeof req.path === 'string'
        ? req.path
        : '/';

  const normalized = normalizePathForMatch(rawCandidate);
  const maskedSegments = normalized.split('/').map((segment, index) => {
    if (index === 0 || segment === '') return segment;
    if (
      UUID_SEGMENT_RE.test(segment) ||
      NUMERIC_SEGMENT_RE.test(segment) ||
      OPAQUE_ID_SEGMENT_RE.test(segment)
    ) {
      return ':id';
    }
    return segment;
  });

  return sanitizeTextForLog(maskedSegments.join('/') || '/', 160) || '/';
}

const DEFAULT_SYSTEM_SINK: PerformanceLogSink = {
  info: (line) => console.log(line),
  warn: (line) => console.warn(line),
};

/**
 * Creates Express performance monitoring middleware that tracks API endpoint latency
 * and flags slow requests while excluding sensitive routes for compliance.
 */
export function createPerformanceMonitor(
  options: PerformanceMonitorOptions = {},
): RequestHandler {
  const apiPrefix = options.apiPrefix ?? '/api';
  const defaultThresholdMs = resolveSlowThresholdMs(options.slowThresholdMs);
  const sink = options.sink ?? DEFAULT_SYSTEM_SINK;
  const nowNs = options.nowNs ?? (() => process.hrtime.bigint());
  const nowDate = options.nowDate ?? (() => new Date());

  const baseExclusions = options.excludedPatterns ?? DEFAULT_SENSITIVE_ROUTE_EXCLUSIONS;
  const excludedPatterns: readonly (string | RegExp)[] = options.extraExcludedPatterns
    ? [...baseExclusions, ...options.extraExcludedPatterns]
    : baseExclusions;

  const normalizedRouteThresholds = new Map<string, number>();
  if (options.routeSlowThresholdsMs) {
    for (const [routeKey, ms] of Object.entries(options.routeSlowThresholdsMs)) {
      if (typeof ms === 'number' && Number.isFinite(ms)) {
        normalizedRouteThresholds.set(
          normalizePathForMatch(routeKey).toLowerCase(),
          resolveSlowThresholdMs(ms),
        );
      }
    }
  }

  return (req: Request, res: Response, next: NextFunction): void => {
    const rawCandidate =
      typeof req.originalUrl === 'string' && req.originalUrl.length > 0
        ? req.originalUrl
        : req.path || '/';

    if (!isMonitoredApiPath(rawCandidate, apiPrefix, excludedPatterns)) {
      next();
      return;
    }

    const startNs = nowNs();
    let recorded = false;

    const recordCompletion = (aborted: boolean): void => {
      if (recorded) return;
      recorded = true;
      res.removeListener('finish', onFinish);
      res.removeListener('close', onClose);

      const route = resolveSafeRouteLabel(req);
      // Defense-in-depth re-check in case an internal router resolved to a sensitive path
      if (isSensitiveExcludedPath(route, excludedPatterns)) {
        return;
      }

      const elapsedNs = nowNs() - startNs;
      const rawMs = Number(elapsedNs > 0n ? elapsedNs : 0n) / 1_000_000;
      const durationMs = Math.round(rawMs * 100) / 100;

      const thresholdMs =
        normalizedRouteThresholds.get(route.toLowerCase()) ?? defaultThresholdMs;
      const slow = durationMs >= thresholdMs;

      const rawMethod = typeof req.method === 'string' ? req.method.toUpperCase() : 'GET';
      const method = HTTP_METHOD_RE.test(rawMethod) ? rawMethod : 'UNKNOWN';
      const requestId =
        typeof res.locals?.requestId === 'string' && res.locals.requestId.length > 0
          ? sanitizeTextForLog(res.locals.requestId, 64)
          : 'none';
      const statusCode =
        typeof res.statusCode === 'number' && Number.isInteger(res.statusCode)
          ? res.statusCode
          : 0;

      const entry: PerformanceLogEntry = {
        ts: nowDate().toISOString(),
        channel: 'API_PERFORMANCE',
        level: slow ? 'warn' : 'info',
        event: slow ? 'api_slow_request' : 'api_request_completed',
        requestId,
        method,
        route,
        statusCode,
        durationMs,
        slow,
        slowThresholdMs: thresholdMs,
        aborted,
      };

      const serialized = JSON.stringify(entry);
      if (slow) {
        sink.warn(serialized);
      } else {
        sink.info(serialized);
      }
    };

    const onFinish = (): void => recordCompletion(false);
    const onClose = (): void => recordCompletion(!res.writableEnded);

    res.once('finish', onFinish);
    res.once('close', onClose);
    next();
  };
}
