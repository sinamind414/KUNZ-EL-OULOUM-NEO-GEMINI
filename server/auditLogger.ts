// server/auditLogger.ts
// Compliance-grade security audit logging service.
// - Tracks security-sensitive lifecycle events (subscription activations,
//   passcode claims/changes, license generation/revocation, payment decisions,
//   admin auth attempts, and session revocations).
// - Enforces strict zero-PII redaction and one-way HMAC actor pseudonymization
//   so raw user identifiers, IPs, emails, phones, passcodes, activation codes,
//   tokens, card numbers, CVVs, RIPs, or CCP accounts are NEVER logged or stored.
// - Outputs structured JSON strictly to system logs (stdout/stderr) and stores
//   tamper-evident hash-chained JSONL records in an owner-only (0600) server file.
// - Never exposes audit records via HTTP endpoints or client UI.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  redactSensitiveForLog,
  sanitizeTextForLog,
} from '../middleware/errorHandler.ts';

export type AuditSeverity = 'info' | 'warn' | 'critical';
export type AuditOutcome = 'success' | 'failure' | 'denied' | 'blocked';
export type AuditActorType = 'admin' | 'student' | 'anonymous' | 'system';

export type SecurityAuditEventType =
  | 'subscription.activation.succeeded'
  | 'subscription.activation.failed'
  | 'subscription.activation.rate_limited'
  | 'subscription.claim.activated'
  | 'subscription.code.generated'
  | 'subscription.license.revoked'
  | 'subscription.access.denied'
  | 'admin.passcode.claimed'
  | 'admin.passcode.claim_rejected'
  | 'admin.passcode.changed'
  | 'admin.passcode.change_rejected'
  | 'admin.auth.succeeded'
  | 'admin.auth.failed'
  | 'admin.auth.rate_limited'
  | 'admin.auth.unauthorized'
  | 'payment.submission.received'
  | 'payment.submission.forbidden_card_blocked'
  | 'payment.request.approved'
  | 'payment.request.rejected'
  | 'session.revoked'
  | 'apk.integrity.rejected'
  | 'apk.license.activated'
  | 'apk.license.transferred'
  | 'apk.license.transfer_rejected'
  | 'system.server.shutdown';

export interface AuditLogInput {
  eventType: SecurityAuditEventType;
  severity?: AuditSeverity;
  outcome: AuditOutcome;
  actorType: AuditActorType;
  /** Optional raw identifier (e.g., IP or deviceId) converted to one-way HMAC pseudonym; NEVER stored raw. */
  actorKey?: string;
  requestId?: string;
  resourceType?:
    | 'subscription'
    | 'license'
    | 'apk_license'
    | 'payment'
    | 'admin_passcode'
    | 'admin_session'
    | 'student_session'
    | 'server';
  /** Non-PII opaque resource identifier (e.g., lic_..., pay_..., sess_...). */
  resourceId?: string;
  /** Additional non-PII structured attributes (aggressively scrubbed before persistence/output). */
  details?: Record<string, unknown>;
}

export interface AuditLogEntry {
  schemaVersion: 1;
  channel: 'SECURITY_AUDIT';
  eventId: string;
  timestamp: string;
  sequence: number;
  eventType: SecurityAuditEventType;
  severity: AuditSeverity;
  outcome: AuditOutcome;
  actorType: AuditActorType;
  actorIdHash: string | null;
  requestId: string | null;
  resourceType: string | null;
  resourceId: string | null;
  details: Record<string, unknown>;
  prevHash: string;
  integrityHash: string;
}

export interface AuditSystemLogSink {
  info: (line: string) => void;
  warn: (line: string) => void;
  error: (line: string) => void;
}

export interface AuditLoggerOptions {
  /** Base server storage directory (defaults to <cwd>/.kunz_server_store). */
  storeDir?: string;
  /** Audit log filename inside storeDir (defaults to audit.log.jsonl). */
  fileName?: string;
  /** HMAC key used for tamper-evident chain + actor pseudonymization. */
  hmacSecret?: string;
  /** Maximum file size in bytes before rotation (default 5 MiB). */
  maxFileBytes?: number;
  /** Number of rotated archive files to retain (default 5). */
  maxRotatedFiles?: number;
  /** Injectable system log sink for testing (defaults to console.log/warn/error). */
  systemLogSink?: AuditSystemLogSink;
  /** Disable file persistence if running in an intentionally ephemeral test harness. */
  persistToFile?: boolean;
}

const GENESIS_HASH = '0'.repeat(64);
const DEFAULT_MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MiB
const DEFAULT_MAX_ROTATED_FILES = 5;

/**
 * Keys that may contain PII, credentials, raw payment info, or user-identifying strings
 * and MUST ALWAYS be dropped completely from audit log details.
 */
const FORBIDDEN_AUDIT_DETAIL_KEY_RE =
  /^(ip|ipaddress|ip_address|clientip|client_ip|remoteaddress|remote_address|email|mail|phone|mobile|tel|name|fullname|full_name|firstname|lastname|username|user_name|holdername|holder_name|edahabiaholdername|payerlabel|payer_label|useragent|user_agent|ua|passcode|currentpasscode|newpasscode|password|pwd|secret|token|accesstoken|refreshtoken|authorization|cookie|set-cookie|apikey|api_key|code|plaincode|plain_code|activationcode|activation_code|claimsecret|claim_secret|cardnumber|card_number|pan|cvv|cvc|ccv|cvv2|pin|expiry|expirydate|baridimobrip|baridimobphone|rip|ccpaccount|ccp_account|ccpkey|ccp_key|receiptsummary|receipt_summary|receiptref|receipt_ref|note|reason|deviceid|device_id|headers|body|query)$/i;

const RAW_IPV4_RE = /\b(?:\d{1,3}\.){3}\d{1,3}\b/g;
const RAW_IPV6_RE = /\b(?:[0-9a-f]{1,4}:){2,7}[0-9a-f]{0,4}\b/gi;

function sanitizeAuditString(raw: string, maxLen = 120): string {
  let cleaned = sanitizeTextForLog(raw, maxLen);
  cleaned = cleaned.replace(RAW_IPV4_RE, '[REDACTED_IP]');
  cleaned = cleaned.replace(RAW_IPV6_RE, '[REDACTED_IP]');
  return cleaned.slice(0, maxLen);
}

function sanitizeAuditDetails(
  raw: Record<string, unknown> | undefined,
  depth = 0,
  seen = new WeakSet<object>(),
): Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  if (depth >= 3 || seen.has(raw)) {
    return {};
  }
  seen.add(raw);

  const out: Record<string, unknown> = {};
  const entries = Object.entries(raw).slice(0, 24);
  for (const [key, value] of entries) {
    const cleanKey = key.replace(/[^a-zA-Z0-9_.-]/g, '').slice(0, 48);
    if (!cleanKey || FORBIDDEN_AUDIT_DETAIL_KEY_RE.test(cleanKey)) {
      continue;
    }

    if (value === null || value === undefined) {
      continue;
    }
    if (typeof value === 'boolean') {
      out[cleanKey] = value;
      continue;
    }
    if (typeof value === 'number') {
      if (Number.isFinite(value)) {
        out[cleanKey] = value;
      }
      continue;
    }
    if (typeof value === 'string') {
      out[cleanKey] = sanitizeAuditString(value, 120);
      continue;
    }
    if (Array.isArray(value)) {
      out[cleanKey] = value
        .slice(0, 12)
        .map((item) => {
          if (typeof item === 'string') return sanitizeAuditString(item, 80);
          if (typeof item === 'number' && Number.isFinite(item)) return item;
          if (typeof item === 'boolean') return item;
          return redactSensitiveForLog(item);
        });
      continue;
    }
    if (typeof value === 'object') {
      out[cleanKey] = sanitizeAuditDetails(value as Record<string, unknown>, depth + 1, seen);
    }
  }
  return out;
}

function sanitizeOpaqueId(raw: string | undefined, maxLen = 64): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  // Allow only opaque ASCII identifiers (e.g. lic_abc123, pay_xyz, req_1234, u4)
  const safe = trimmed.replace(/[^a-zA-Z0-9._:-]/g, '').slice(0, maxLen);
  return safe.length > 0 ? safe : null;
}

function resolveConfinedLogPath(storeDir: string, fileName: string): {
  resolvedDir: string;
  resolvedFile: string;
} {
  const resolvedDir = path.resolve(storeDir);
  if (!fileName || fileName.includes('/') || fileName.includes('\\') || fileName.includes('..')) {
    throw new Error('Invalid audit log filename');
  }
  const resolvedFile = path.resolve(resolvedDir, fileName);
  const boundary = resolvedDir.endsWith(path.sep) ? resolvedDir : `${resolvedDir}${path.sep}`;
  if (!resolvedFile.startsWith(boundary)) {
    throw new Error('Audit log path escapes configured storage directory');
  }
  return { resolvedDir, resolvedFile };
}

function computeEntryIntegrityHash(
  secret: string,
  entryWithoutHash: Omit<AuditLogEntry, 'integrityHash'>,
): string {
  return crypto
    .createHmac('sha256', secret)
    .update(JSON.stringify(entryWithoutHash))
    .digest('hex');
}

const DEFAULT_SYSTEM_LOG_SINK: AuditSystemLogSink = {
  info: (line) => console.log(line),
  warn: (line) => console.warn(line),
  error: (line) => console.error(line),
};

export class AuditLoggerService {
  private readonly storeDir: string;
  private readonly logFilePath: string;
  private readonly hmacSecret: string;
  private readonly maxFileBytes: number;
  private readonly maxRotatedFiles: number;
  private readonly systemLogSink: AuditSystemLogSink;
  private readonly persistToFile: boolean;

  private sequence = 0;
  private lastHash = GENESIS_HASH;
  private storageWritable = true;

  constructor(options: AuditLoggerOptions = {}) {
    const baseDir =
      options.storeDir ??
      process.env.KUNZ_SERVER_STORE_DIR?.trim() ??
      path.resolve(process.cwd(), '.kunz_server_store');
    const fileName = options.fileName ?? 'audit.log.jsonl';

    const { resolvedDir, resolvedFile } = resolveConfinedLogPath(baseDir, fileName);
    this.storeDir = resolvedDir;
    this.logFilePath = resolvedFile;

    const envSecret =
      options.hmacSecret?.trim() ||
      process.env.AUDIT_LOG_HMAC_SECRET?.trim() ||
      process.env.SUBSCRIPTION_SIGNING_SECRET?.trim() ||
      '';
    this.hmacSecret = envSecret.length >= 16 ? envSecret : crypto.randomBytes(32).toString('hex');

    this.maxFileBytes =
      typeof options.maxFileBytes === 'number' && options.maxFileBytes >= 1024
        ? Math.floor(options.maxFileBytes)
        : DEFAULT_MAX_FILE_BYTES;
    this.maxRotatedFiles =
      typeof options.maxRotatedFiles === 'number' && options.maxRotatedFiles >= 1
        ? Math.min(20, Math.floor(options.maxRotatedFiles))
        : DEFAULT_MAX_ROTATED_FILES;
    this.systemLogSink = options.systemLogSink ?? DEFAULT_SYSTEM_LOG_SINK;
    this.persistToFile = options.persistToFile ?? true;

    if (this.persistToFile) {
      this.initializeStorageAndChainTail();
    }
  }

  public getLogFilePath(): string {
    return this.logFilePath;
  }

  public isStorageHealthy(): boolean {
    return !this.persistToFile || this.storageWritable;
  }

  /**
   * Computes a deterministic, non-reversible pseudonym for correlation without exposing PII.
   */
  public pseudonymizeActor(rawActorKey: string | undefined): string | null {
    if (typeof rawActorKey !== 'string') return null;
    const clean = rawActorKey.trim();
    if (!clean) return null;
    const digest = crypto
      .createHmac('sha256', `${this.hmacSecret}:audit-actor-v1`)
      .update(clean)
      .digest('hex');
    return `act_${digest.slice(0, 16)}`;
  }

  /**
   * Records a security-sensitive compliance audit event:
   * 1. Strips all PII and pseudonymizes any actor identifier.
   * 2. Links entry to the tamper-evident HMAC hash chain.
   * 3. Emits the structured compliance JSON line strictly to system logs.
   * 4. Appends securely to the owner-only (0600) server audit log file.
   */
  public record(input: AuditLogInput): AuditLogEntry {
    const severity: AuditSeverity =
      input.severity ??
      (input.outcome === 'blocked'
        ? 'critical'
        : input.outcome === 'failure' || input.outcome === 'denied'
          ? 'warn'
          : 'info');

    const sequence = this.sequence + 1;
    const prevHash = this.lastHash;

    const unsignedEntry: Omit<AuditLogEntry, 'integrityHash'> = {
      schemaVersion: 1,
      channel: 'SECURITY_AUDIT',
      eventId: `aud_${crypto.randomBytes(8).toString('hex')}`,
      timestamp: new Date().toISOString(),
      sequence,
      eventType: input.eventType,
      severity,
      outcome: input.outcome,
      actorType: input.actorType,
      actorIdHash: this.pseudonymizeActor(input.actorKey),
      requestId: sanitizeOpaqueId(input.requestId, 64),
      resourceType: input.resourceType ?? null,
      resourceId: sanitizeOpaqueId(input.resourceId, 64),
      details: sanitizeAuditDetails(input.details),
      prevHash,
    };

    const integrityHash = computeEntryIntegrityHash(this.hmacSecret, unsignedEntry);
    const entry: AuditLogEntry = {
      ...unsignedEntry,
      integrityHash,
    };

    this.sequence = sequence;
    this.lastHash = integrityHash;

    const serializedLine = JSON.stringify(entry);

    // 1. Output strictly to system logs for compliance collectors (never sent to client/HTTP)
    try {
      if (severity === 'critical') {
        this.systemLogSink.error(serializedLine);
      } else if (severity === 'warn') {
        this.systemLogSink.warn(serializedLine);
      } else {
        this.systemLogSink.info(serializedLine);
      }
    } catch {
      // Never throw from audit logging into request paths
    }

    // 2. Append securely to server-side 0600 JSONL audit file
    if (this.persistToFile) {
      this.appendLineSecurely(serializedLine);
    }

    return entry;
  }

  /**
   * Verifies the cryptographic hash chain of the persisted audit log file for compliance audits.
   */
  public verifyIntegrity(): {
    valid: boolean;
    entriesChecked: number;
    firstBrokenLine?: number;
    reason?: string;
  } {
    if (!this.persistToFile || !fs.existsSync(this.logFilePath)) {
      return { valid: true, entriesChecked: 0 };
    }

    let content: string;
    try {
      content = fs.readFileSync(this.logFilePath, 'utf8');
    } catch (err) {
      return {
        valid: false,
        entriesChecked: 0,
        reason: err instanceof Error ? err.message : 'Unable to read audit log',
      };
    }

    const lines = content.split('\n').filter((line) => line.trim().length > 0);
    let expectedPrevHash = GENESIS_HASH;
    let expectedSeq = 1;

    for (let i = 0; i < lines.length; i += 1) {
      let parsed: AuditLogEntry;
      try {
        parsed = JSON.parse(lines[i]) as AuditLogEntry;
      } catch {
        return {
          valid: false,
          entriesChecked: i,
          firstBrokenLine: i + 1,
          reason: 'Corrupted JSON entry',
        };
      }

      if (i === 0 && parsed.sequence > 1) {
        // After log rotation, a new active log file starts from the rotated tail's prevHash/sequence
        expectedPrevHash = parsed.prevHash;
        expectedSeq = parsed.sequence;
      }

      if (parsed.sequence !== expectedSeq || parsed.prevHash !== expectedPrevHash) {
        return {
          valid: false,
          entriesChecked: i,
          firstBrokenLine: i + 1,
          reason: 'Hash chain linkage mismatch',
        };
      }

      const { integrityHash, ...unsignedPart } = parsed;
      const recomputed = computeEntryIntegrityHash(this.hmacSecret, unsignedPart);
      if (
        typeof integrityHash !== 'string' ||
        integrityHash.length !== recomputed.length ||
        !crypto.timingSafeEqual(Buffer.from(integrityHash, 'utf8'), Buffer.from(recomputed, 'utf8'))
      ) {
        return {
          valid: false,
          entriesChecked: i,
          firstBrokenLine: i + 1,
          reason: 'Entry HMAC integrity mismatch',
        };
      }

      expectedPrevHash = integrityHash;
      expectedSeq += 1;
    }

    return { valid: true, entriesChecked: lines.length };
  }

  private initializeStorageAndChainTail(): void {
    try {
      fs.mkdirSync(this.storeDir, { recursive: true, mode: 0o700 });
      try {
        fs.chmodSync(this.storeDir, 0o700);
      } catch {
        // Ignore on filesystems that do not support chmod
      }

      if (fs.existsSync(this.logFilePath)) {
        const raw = fs.readFileSync(this.logFilePath, 'utf8');
        const lines = raw.split('\n').filter((line) => line.trim().length > 0);
        const lastLine = lines[lines.length - 1];
        if (lastLine) {
          try {
            const parsed = JSON.parse(lastLine) as Partial<AuditLogEntry>;
            if (
              typeof parsed.sequence === 'number' &&
              Number.isInteger(parsed.sequence) &&
              parsed.sequence > 0 &&
              typeof parsed.integrityHash === 'string' &&
              /^[0-9a-f]{64}$/.test(parsed.integrityHash)
            ) {
              this.sequence = parsed.sequence;
              this.lastHash = parsed.integrityHash;
            }
          } catch {
            // Keep fresh chain state if tail line was malformed
          }
        }
        try {
          fs.chmodSync(this.logFilePath, 0o600);
        } catch {
          // Ignore on filesystems without POSIX permissions
        }
      }
      this.storageWritable = true;
    } catch {
      this.storageWritable = false;
      this.systemLogSink.error(
        JSON.stringify({
          channel: 'SECURITY_AUDIT',
          level: 'error',
          timestamp: new Date().toISOString(),
          event: 'audit_storage_init_failed',
        }),
      );
    }
  }

  private rotateIfNeeded(nextBytes: number): void {
    if (!fs.existsSync(this.logFilePath)) return;
    const stats = fs.statSync(this.logFilePath);
    if (stats.size + nextBytes <= this.maxFileBytes) return;

    for (let idx = this.maxRotatedFiles; idx >= 1; idx -= 1) {
      const src = idx === 1 ? this.logFilePath : `${this.logFilePath}.${idx - 1}`;
      const dest = `${this.logFilePath}.${idx}`;
      if (fs.existsSync(src)) {
        if (idx === this.maxRotatedFiles && fs.existsSync(dest)) {
          fs.unlinkSync(dest);
        }
        fs.renameSync(src, dest);
        try {
          fs.chmodSync(dest, 0o600);
        } catch {
          // Ignore on non-POSIX filesystems
        }
      }
    }
  }

  private appendLineSecurely(serializedLine: string): void {
    try {
      fs.mkdirSync(this.storeDir, { recursive: true, mode: 0o700 });
      const lineWithNewline = `${serializedLine}\n`;
      this.rotateIfNeeded(Buffer.byteLength(lineWithNewline, 'utf8'));

      const fd = fs.openSync(this.logFilePath, 'a', 0o600);
      try {
        fs.writeSync(fd, lineWithNewline, undefined, 'utf8');
      } finally {
        fs.closeSync(fd);
      }
      try {
        fs.chmodSync(this.logFilePath, 0o600);
      } catch {
        // Ignore on non-POSIX filesystems
      }
      this.storageWritable = true;
    } catch {
      this.storageWritable = false;
      this.systemLogSink.error(
        JSON.stringify({
          channel: 'SECURITY_AUDIT',
          level: 'error',
          timestamp: new Date().toISOString(),
          event: 'audit_storage_write_failed',
        }),
      );
    }
  }
}

export function createAuditLogger(options?: AuditLoggerOptions): AuditLoggerService {
  return new AuditLoggerService(options);
}
