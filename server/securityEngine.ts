// server/securityEngine.ts
// Server-authoritative anti-piracy, cryptographic entitlement, single-use activation code,
// payment verification queue, device binding, and rate-limiting engine for Kunz El Ouloum BAC SVT.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { sanitizeAndMaskPaymentText } from '../src/lib/subscriptionEngine.ts';

export type ServerPaymentMethodId = 'baridimob' | 'edahabia' | 'ccp';
export type DomainCode = 'd1' | 'd2' | 'd3';

export interface StoredLicenseRecord {
  id: string;
  codeHash: string;
  maskedCode: string;
  status: 'unused' | 'active' | 'revoked';
  maxDevices: number;
  boundDeviceHashes: string[];
  maxTransfers?: number;
  transfersUsed?: number;
  revokedDeviceHashes?: string[];
  lastTransferAtIso?: string | null;
  integrityMode?: 'basic' | 'non_gms_keystore' | 'web_verified';
  createdAtIso: string;
  activatedAtIso: string | null;
  expiresAtIso: string;
  revokedAtIso: string | null;
  paymentMethod: ServerPaymentMethodId | 'activation_code';
  transactionRef: string;
  payerLabel: string;
  note: string;
}

export interface StoredPaymentRequest {
  id: string;
  claimSecretHash: string;
  method: ServerPaymentMethodId;
  payerLabel: string;
  receiptSummary: string;
  amountDzd: number;
  deviceHash: string;
  status: 'pending' | 'approved' | 'rejected';
  submittedAtIso: string;
  reviewedAtIso: string | null;
  rejectionReason: string | null;
  licenseId: string | null;
  issuedCodeMasked: string | null;
}

interface PersistedSecurityStore {
  adminPasswordHash: string | null; // format: scrypt$<saltHex>$<hashHex>
  licenses: StoredLicenseRecord[];
  paymentRequests: StoredPaymentRequest[];
  revokedSessionIds?: string[];
}

export interface SignedEntitlementClaims {
  v: 1;
  typ: 'student_entitlement';
  lid: string;
  dev: string;
  domains: DomainCode[];
  iat: number;
  exp: number;
}

export interface SignedAdminClaims {
  v: 1;
  typ: 'admin_session';
  iat: number;
  exp: number;
  jti: string;
}

export interface SignedStudentSessionClaims {
  v: 1;
  typ: 'student_session';
  sid: string;
  dev: string;
  iat: number;
  exp: number;
}

export interface VerifiedEntitlement {
  license: StoredLicenseRecord;
  claims: SignedEntitlementClaims;
  domains: DomainCode[];
}

const FREE_CHAPTER_IDS = new Set(['u1', 'u2', 'u3']);
const PAID_CHAPTER_DOMAIN_MAP: Record<string, DomainCode> = {
  u4: 'd1',
  u5: 'd1',
  'd2-photo': 'd2',
  'd2-resp': 'd2',
  'd2-bilan': 'd2',
  'd3-plates': 'd3',
  'd3-earth': 'd3',
  'd3-struct': 'd3',
};

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const BAC_SEASON_EXPIRY_MONTH_INDEX = 5; // June (0-indexed)
const BAC_SEASON_EXPIRY_DAY = 30;
export const ANNUAL_PRICE_DZD = 890;
export const DEFAULT_MAX_TRANSFERS_PER_SEASON = 1;

export function computeServerBacSeasonExpiry(now: Date = new Date()): Date {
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

export function normalizeActivationCode(raw: string): string {
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (cleaned.startsWith('KUNZ') && cleaned.length === 16) {
    return `KUNZ-${cleaned.slice(4, 8)}-${cleaned.slice(8, 12)}-${cleaned.slice(12, 16)}`;
  }
  return raw.trim().toUpperCase();
}

export function maskActivationCode(formattedCode: string): string {
  const normalized = normalizeActivationCode(formattedCode);
  const parts = normalized.split('-');
  if (parts.length === 4) {
    return `${parts[0]}-••••-••••-${parts[3]}`;
  }
  return `KUNZ-••••-${normalized.slice(-4)}`;
}

function randomCodeSegment(length: number): string {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return out;
}

export function generatePlainActivationCode(): string {
  return `KUNZ-${randomCodeSegment(4)}-${randomCodeSegment(4)}-${randomCodeSegment(4)}`;
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function hashPasswordScryptAsync(password: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString('hex');
    crypto.scrypt(password, salt, 64, (err, derivedKey) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(`scrypt$${salt}$${derivedKey.toString('hex')}`);
    });
  });
}

function verifyPasswordScrypt(password: string, stored: string): boolean {
  const parts = stored.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const derivedHex = crypto.scryptSync(password, salt, 64).toString('hex');
  return timingSafeStringEqual(derivedHex, expectedHex);
}

function verifyPasswordScryptAsync(password: string, stored: string): Promise<boolean> {
  return new Promise((resolve) => {
    const parts = stored.split('$');
    if (parts.length !== 3 || parts[0] !== 'scrypt') {
      resolve(false);
      return;
    }
    const [, salt, expectedHex] = parts;
    if (!salt || !expectedHex) {
      resolve(false);
      return;
    }
    crypto.scrypt(password, salt, 64, (err, derivedKey) => {
      if (err) {
        resolve(false);
        return;
      }
      resolve(timingSafeStringEqual(derivedKey.toString('hex'), expectedHex));
    });
  });
}

/** Per-IP sliding-window rate limiter with bounded memory to stop brute-force and IP-flood DoS. */
export class SlidingWindowRateLimiter {
  private readonly hits = new Map<string, number[]>();
  private readonly maxRequests: number;
  private readonly windowMs: number;
  private static readonly MAX_TRACKED_KEYS = 4000;

  constructor(maxRequests: number, windowMs: number) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  public getTrackedKeyCount(): number {
    return this.hits.size;
  }

  check(key: string, nowMs: number = Date.now()): {
    allowed: boolean;
    remaining: number;
    retryAfterSec: number;
  } {
    const cutoff = nowMs - this.windowMs;
    const prev = this.hits.get(key) ?? [];
    const active = prev.filter((ts) => ts > cutoff);

    if (active.length >= this.maxRequests) {
      this.hits.set(key, active);
      const oldest = active[0] ?? nowMs;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + this.windowMs - nowMs) / 1000));
      return { allowed: false, remaining: 0, retryAfterSec };
    }

    active.push(nowMs);
    this.hits.delete(key);
    this.hits.set(key, active);

    if (this.hits.size > SlidingWindowRateLimiter.MAX_TRACKED_KEYS) {
      for (const [k, timestamps] of this.hits.entries()) {
        if (timestamps.every((t) => t <= cutoff)) {
          this.hits.delete(k);
        }
      }
      while (this.hits.size > SlidingWindowRateLimiter.MAX_TRACKED_KEYS) {
        const oldestKey = this.hits.keys().next().value;
        if (!oldestKey) break;
        this.hits.delete(oldestKey);
      }
    }

    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - active.length),
      retryAfterSec: 0,
    };
  }
}

export interface SecurityEngineOptions {
  signingSecret?: string;
  adminEnvPasscode?: string;
  storeFilePath?: string | null;
}

export class ServerSecurityEngine {
  private readonly signingKey: Buffer;
  private readonly signingKeyEphemeral: boolean;
  private readonly adminEnvPasscode: string;
  private readonly storeFilePath: string | null;
  private store: PersistedSecurityStore;
  private storeHealthy = true;
  private readonly revokedSessionIds = new Set<string>();
  private static readonly MAX_REVOKED_SESSIONS = 5000;

  constructor(options: SecurityEngineOptions = {}) {
    const rawSecret =
      options.signingSecret ?? process.env.SUBSCRIPTION_SIGNING_SECRET ?? '';
    const hasConfiguredSecret = rawSecret.trim().length >= 16;
    this.signingKeyEphemeral = !hasConfiguredSecret;
    this.signingKey = hasConfiguredSecret
      ? crypto.createHash('sha256').update(rawSecret.trim()).digest()
      : crypto.randomBytes(32);

    this.adminEnvPasscode = (
      options.adminEnvPasscode ?? process.env.ADMIN_ACCESS_PASSCODE ?? ''
    ).trim();

    this.storeFilePath =
      options.storeFilePath === undefined
        ? path.resolve(process.cwd(), '.kunz_server_store', 'licenses.json')
        : options.storeFilePath;

    this.store = this.loadStore();
    for (const sid of this.store.revokedSessionIds ?? []) {
      if (typeof sid === 'string' && sid.trim()) {
        this.revokedSessionIds.add(sid.trim());
      }
    }
  }

  public isStoreHealthy(): boolean {
    return this.storeHealthy;
  }

  public isSigningKeyEphemeral(): boolean {
    return this.signingKeyEphemeral;
  }

  private loadStore(): PersistedSecurityStore {
    const empty: PersistedSecurityStore = {
      adminPasswordHash: null,
      licenses: [],
      paymentRequests: [],
      revokedSessionIds: [],
    };
    if (!this.storeFilePath) return empty;
    try {
      if (!fs.existsSync(this.storeFilePath)) return empty;
      const raw = fs.readFileSync(this.storeFilePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedSecurityStore>;
      const loaded: PersistedSecurityStore = {
        adminPasswordHash:
          typeof parsed.adminPasswordHash === 'string' ? parsed.adminPasswordHash : null,
        licenses: Array.isArray(parsed.licenses) ? parsed.licenses : [],
        paymentRequests: Array.isArray(parsed.paymentRequests)
          ? parsed.paymentRequests
          : [],
        revokedSessionIds: Array.isArray(parsed.revokedSessionIds)
          ? parsed.revokedSessionIds
              .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
              .slice(-ServerSecurityEngine.MAX_REVOKED_SESSIONS)
          : [],
      };
      this.sanitizeStoreRecords(loaded);
      return loaded;
    } catch (err) {
      this.storeHealthy = false;
      try {
        const backupPath = `${this.storeFilePath}.corrupt.${Date.now()}.bak`;
        fs.copyFileSync(this.storeFilePath, backupPath);
      } catch {
        // Best-effort backup of unreadable store file
      }
      console.error(
        JSON.stringify({
          level: 'error',
          event: 'security_store_load_failed',
          message: err instanceof Error ? err.message : 'Unknown load error',
        }),
      );
      return empty;
    }
  }

  private sanitizeStoreRecords(target: PersistedSecurityStore): void {
    for (const lic of target.licenses) {
      lic.payerLabel = sanitizeAndMaskPaymentText(lic.payerLabel ?? '').slice(0, 64);
      lic.transactionRef = sanitizeAndMaskPaymentText(lic.transactionRef ?? '').slice(0, 64);
      lic.note = sanitizeAndMaskPaymentText(lic.note ?? '').slice(0, 120);
      if (typeof lic.maxTransfers !== 'number' || !Number.isFinite(lic.maxTransfers)) {
        lic.maxTransfers = DEFAULT_MAX_TRANSFERS_PER_SEASON;
      }
      if (typeof lic.transfersUsed !== 'number' || !Number.isFinite(lic.transfersUsed)) {
        lic.transfersUsed = 0;
      }
      if (!Array.isArray(lic.revokedDeviceHashes)) {
        lic.revokedDeviceHashes = [];
      }
      if (lic.lastTransferAtIso === undefined) {
        lic.lastTransferAtIso = null;
      }
    }
    for (const req of target.paymentRequests) {
      req.payerLabel = sanitizeAndMaskPaymentText(req.payerLabel ?? '').slice(0, 64);
      req.receiptSummary = sanitizeAndMaskPaymentText(req.receiptSummary ?? '').slice(0, 140);
    }
  }

  private saveStore(): void {
    if (!this.storeFilePath) return;
    this.sanitizeStoreRecords(this.store);
    this.store.revokedSessionIds = Array.from(this.revokedSessionIds).slice(
      -ServerSecurityEngine.MAX_REVOKED_SESSIONS,
    );
    const tmpPath = `${this.storeFilePath}.${process.pid}.${Date.now()}.tmp`;
    try {
      const dir = path.dirname(this.storeFilePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
      }
      fs.writeFileSync(tmpPath, JSON.stringify(this.store, null, 2), {
        encoding: 'utf8',
        mode: 0o600,
      });
      fs.renameSync(tmpPath, this.storeFilePath);
      this.storeHealthy = true;
    } catch (err) {
      this.storeHealthy = false;
      try {
        if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
      } catch {
        // Ignore temp file cleanup failure
      }
      console.error(
        JSON.stringify({
          level: 'error',
          event: 'security_store_save_failed',
          message: err instanceof Error ? err.message : 'Unknown write error',
        }),
      );
    }
  }

  private hmacHex(domain: string, value: string): string {
    return crypto
      .createHmac('sha256', this.signingKey)
      .update(`${domain}::${value}`)
      .digest('hex');
  }

  public hashDeviceFingerprint(deviceId: string, userAgent = ''): string {
    const cleanDev = deviceId.trim().slice(0, 128);
    const uaFamily = userAgent
      .toLowerCase()
      .replace(/\d+(\.\d+)*/g, 'x')
      .slice(0, 80);
    return this.hmacHex('device', `${cleanDev}|${uaFamily}`).slice(0, 32);
  }

  private hashActivationCode(formattedCode: string): string {
    return this.hmacHex('activation_code', normalizeActivationCode(formattedCode));
  }

  private signTokenPayload<T extends object>(payload: T): string {
    const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const sig = crypto
      .createHmac('sha256', this.signingKey)
      .update(encoded)
      .digest('base64url');
    return `${encoded}.${sig}`;
  }

  private verifySignedTokenPayload<T>(token: string): T | null {
    if (typeof token !== 'string' || !token.includes('.')) return null;
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    if (!encoded || !sig || encoded.length > 4096) return null;

    const expectedSig = crypto
      .createHmac('sha256', this.signingKey)
      .update(encoded)
      .digest('base64url');

    if (!timingSafeStringEqual(sig, expectedSig)) return null;

    try {
      const json = Buffer.from(encoded, 'base64url').toString('utf8');
      return JSON.parse(json) as T;
    } catch {
      return null;
    }
  }

  /* ------------------------------------------------------------------------
   * ADMIN AUTHENTICATION (env secret OR one-time scrypt first-run claim)
   * ---------------------------------------------------------------------- */

  public getAdminBootstrapStatus(): {
    mode: 'env_configured' | 'claimed' | 'claim_required';
  } {
    if (this.adminEnvPasscode.length > 0) {
      return { mode: 'env_configured' };
    }
    if (this.store.adminPasswordHash) {
      return { mode: 'claimed' };
    }
    return { mode: 'claim_required' };
  }

  public claimFirstRunAdminPasscode(passcode: string): {
    ok: boolean;
    error?: string;
    token?: string;
  } {
    if (this.adminEnvPasscode.length > 0) {
      return {
        ok: false,
        error: 'كلمة مرور المدير مضبوطة مسبقاً عبر متغيرات البيئة الآمنة.',
      };
    }
    if (this.store.adminPasswordHash) {
      return {
        ok: false,
        error: 'تم إعداد كلمة مرور المدير مسبقاً ولا يمكن إعادة تعيينها من الواجهة.',
      };
    }
    const clean = passcode.trim();
    if (clean.length < 8 || clean.length > 128) {
      return {
        ok: false,
        error: 'يجب أن تتكوّن كلمة مرور المدير من 8 رموز على الأقل.',
      };
    }
    this.store.adminPasswordHash = hashPasswordScrypt(clean);
    this.saveStore();
    return { ok: true, token: this.issueAdminToken() };
  }

  public async claimFirstRunAdminPasscodeAsync(passcode: string): Promise<{
    ok: boolean;
    error?: string;
    token?: string;
  }> {
    if (this.adminEnvPasscode.length > 0) {
      return {
        ok: false,
        error: 'كلمة مرور المدير مضبوطة مسبقاً عبر متغيرات البيئة الآمنة.',
      };
    }
    if (this.store.adminPasswordHash) {
      return {
        ok: false,
        error: 'تم إعداد كلمة مرور المدير مسبقاً ولا يمكن إعادة تعيينها من الواجهة.',
      };
    }
    const clean = passcode.trim();
    if (clean.length < 8 || clean.length > 128) {
      return {
        ok: false,
        error: 'يجب أن تتكوّن كلمة مرور المدير من 8 رموز على الأقل.',
      };
    }
    this.store.adminPasswordHash = await hashPasswordScryptAsync(clean);
    this.saveStore();
    return { ok: true, token: this.issueAdminToken() };
  }

  public async changeAdminPasscodeAsync(
    currentPasscode: string,
    newPasscode: string,
  ): Promise<{
    ok: boolean;
    statusCode: number;
    error?: string;
    token?: string;
  }> {
    if (this.adminEnvPasscode.length > 0) {
      return {
        ok: false,
        statusCode: 409,
        error: 'كلمة مرور المدير مُدارة عبر متغيرات البيئة الآمنة ولا يمكن تغييرها من الواجهة.',
      };
    }
    if (!this.store.adminPasswordHash) {
      return {
        ok: false,
        statusCode: 409,
        error: 'يرجى إعداد كلمة مرور الإدارة لأول مرة أولاً.',
      };
    }

    const cleanCurrent = currentPasscode.trim();
    const cleanNew = newPasscode.trim();

    if (!cleanCurrent || !(await verifyPasswordScryptAsync(cleanCurrent, this.store.adminPasswordHash))) {
      return {
        ok: false,
        statusCode: 401,
        error: 'كلمة المرور الحالية غير صحيحة.',
      };
    }
    if (cleanNew.length < 8 || cleanNew.length > 128) {
      return {
        ok: false,
        statusCode: 400,
        error: 'يجب أن تتكوّن كلمة المرور الجديدة من 8 إلى 128 رمزاً.',
      };
    }
    if (cleanNew === cleanCurrent) {
      return {
        ok: false,
        statusCode: 400,
        error: 'يجب أن تختلف كلمة المرور الجديدة عن كلمة المرور الحالية.',
      };
    }

    this.store.adminPasswordHash = await hashPasswordScryptAsync(cleanNew);
    this.saveStore();
    return { ok: true, statusCode: 200, token: this.issueAdminToken() };
  }

  public authenticateAdmin(passcode: string): {
    ok: boolean;
    error?: string;
    token?: string;
  } {
    const clean = passcode.trim();
    if (!clean) {
      return { ok: false, error: 'أدخل كلمة مرور الإدارة.' };
    }

    if (this.adminEnvPasscode.length > 0) {
      const providedDigest = crypto.createHash('sha256').update(clean).digest('hex');
      const expectedDigest = crypto
        .createHash('sha256')
        .update(this.adminEnvPasscode)
        .digest('hex');
      if (!timingSafeStringEqual(providedDigest, expectedDigest)) {
        return { ok: false, error: 'كلمة مرور الإدارة غير صحيحة.' };
      }
      return { ok: true, token: this.issueAdminToken() };
    }

    if (!this.store.adminPasswordHash) {
      return {
        ok: false,
        error: 'يرجى إعداد كلمة مرور الإدارة لأول مرة أولاً.',
      };
    }

    if (!verifyPasswordScrypt(clean, this.store.adminPasswordHash)) {
      return { ok: false, error: 'كلمة مرور الإدارة غير صحيحة.' };
    }

    return { ok: true, token: this.issueAdminToken() };
  }

  public async authenticateAdminAsync(passcode: string): Promise<{
    ok: boolean;
    error?: string;
    token?: string;
  }> {
    const clean = passcode.trim();
    if (!clean) {
      return { ok: false, error: 'أدخل كلمة مرور الإدارة.' };
    }

    if (this.adminEnvPasscode.length > 0) {
      const providedDigest = crypto.createHash('sha256').update(clean).digest('hex');
      const expectedDigest = crypto
        .createHash('sha256')
        .update(this.adminEnvPasscode)
        .digest('hex');
      if (!timingSafeStringEqual(providedDigest, expectedDigest)) {
        return { ok: false, error: 'كلمة مرور الإدارة غير صحيحة.' };
      }
      return { ok: true, token: this.issueAdminToken() };
    }

    if (!this.store.adminPasswordHash) {
      return {
        ok: false,
        error: 'يرجى إعداد كلمة مرور الإدارة لأول مرة أولاً.',
      };
    }

    if (!(await verifyPasswordScryptAsync(clean, this.store.adminPasswordHash))) {
      return { ok: false, error: 'كلمة مرور الإدارة غير صحيحة.' };
    }

    return { ok: true, token: this.issueAdminToken() };
  }

  public issueAdminToken(now: Date = new Date()): string {
    const iat = Math.floor(now.getTime() / 1000);
    const claims: SignedAdminClaims = {
      v: 1,
      typ: 'admin_session',
      iat,
      exp: iat + 2 * 60 * 60,
      jti: crypto.randomBytes(12).toString('hex'),
    };
    return this.signTokenPayload(claims);
  }

  public verifyAdminToken(token: string, now: Date = new Date()): boolean {
    const claims = this.verifySignedTokenPayload<SignedAdminClaims>(token);
    if (!claims || claims.v !== 1 || claims.typ !== 'admin_session') return false;
    const nowSec = Math.floor(now.getTime() / 1000);
    return typeof claims.exp === 'number' && nowSec <= claims.exp;
  }

  /* ------------------------------------------------------------------------
   * REVOCABLE, DEVICE-BOUND STUDENT SESSION TOKENS (Security Guardian)
   * ---------------------------------------------------------------------- */

  public issueStudentSessionToken(input: {
    deviceId: string;
    userAgent?: string;
    now?: Date;
    ttlSeconds?: number;
  }): {
    ok: boolean;
    statusCode: number;
    error?: string;
    token?: string;
    sessionId?: string;
    expiresAtIso?: string;
  } {
    if (!input.deviceId || input.deviceId.trim().length < 8) {
      return {
        ok: false,
        statusCode: 400,
        error: 'تعذّر التحقق من بصمة الجهاز لإنشاء جلسة آمنة.',
      };
    }

    const now = input.now ?? new Date();
    const iat = Math.floor(now.getTime() / 1000);
    const ttl = Math.max(60, Math.min(24 * 60 * 60, Math.round(input.ttlSeconds ?? 2 * 60 * 60)));
    const exp = iat + ttl;
    const sessionId = `sess_${crypto.randomBytes(10).toString('hex')}`;
    const devHash = this.hashDeviceFingerprint(input.deviceId, input.userAgent ?? '');

    const claims: SignedStudentSessionClaims = {
      v: 1,
      typ: 'student_session',
      sid: sessionId,
      dev: devHash,
      iat,
      exp,
    };

    return {
      ok: true,
      statusCode: 200,
      token: this.signTokenPayload(claims),
      sessionId,
      expiresAtIso: new Date(exp * 1000).toISOString(),
    };
  }

  public verifyStudentSessionToken(input: {
    token: string;
    deviceId: string;
    userAgent?: string;
    now?: Date;
  }): {
    valid: boolean;
    statusCode: number;
    reason?: string;
    sessionId?: string;
    expiresAtIso?: string;
  } {
    if (!input.token) {
      return { valid: false, statusCode: 401, reason: 'missing_session_token' };
    }
    const claims = this.verifySignedTokenPayload<SignedStudentSessionClaims>(input.token);
    if (!claims || claims.v !== 1 || claims.typ !== 'student_session' || !claims.sid) {
      return { valid: false, statusCode: 401, reason: 'invalid_session_signature' };
    }

    const now = input.now ?? new Date();
    const nowSec = Math.floor(now.getTime() / 1000);
    if (typeof claims.exp !== 'number' || nowSec > claims.exp) {
      return { valid: false, statusCode: 401, reason: 'session_expired' };
    }

    if (this.revokedSessionIds.has(claims.sid)) {
      return { valid: false, statusCode: 401, reason: 'session_revoked' };
    }

    const expectedDeviceHash = this.hashDeviceFingerprint(input.deviceId, input.userAgent ?? '');
    if (!timingSafeStringEqual(claims.dev, expectedDeviceHash)) {
      return { valid: false, statusCode: 403, reason: 'session_device_mismatch' };
    }

    return {
      valid: true,
      statusCode: 200,
      sessionId: claims.sid,
      expiresAtIso: new Date(claims.exp * 1000).toISOString(),
    };
  }

  public revokeStudentSession(sessionId: string): boolean {
    const clean = sessionId.trim();
    if (!clean) return false;
    if (this.revokedSessionIds.size >= ServerSecurityEngine.MAX_REVOKED_SESSIONS) {
      const oldest = this.revokedSessionIds.values().next().value;
      if (oldest) this.revokedSessionIds.delete(oldest);
    }
    this.revokedSessionIds.add(clean);
    this.saveStore();
    return true;
  }

  /* ------------------------------------------------------------------------
   * SINGLE-USE DEVICE-BOUND ACTIVATION CODES & ENTITLEMENT TOKENS
   * ---------------------------------------------------------------------- */

  public generateOfficialActivationCode(input: {
    note?: string;
    maxDevices?: number;
    paymentMethod?: ServerPaymentMethodId | 'activation_code';
    payerLabel?: string;
    transactionRef?: string;
    now?: Date;
  }): { license: StoredLicenseRecord; plainCode: string } {
    const now = input.now ?? new Date();
    const plainCode = generatePlainActivationCode();
    const expiresAt = computeServerBacSeasonExpiry(now);
    const rawMaxDevices =
      typeof input.maxDevices === 'number' && Number.isFinite(input.maxDevices)
        ? input.maxDevices
        : 2;
    const maxDevices = Math.max(1, Math.min(3, Math.round(rawMaxDevices)));
    const id = `lic_${crypto.randomBytes(8).toString('hex')}`;
    const ref =
      input.transactionRef?.trim() ||
      `KEY-${now.getUTCFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    const license: StoredLicenseRecord = {
      id,
      codeHash: this.hashActivationCode(plainCode),
      maskedCode: maskActivationCode(plainCode),
      status: 'unused',
      maxDevices,
      boundDeviceHashes: [],
      maxTransfers: DEFAULT_MAX_TRANSFERS_PER_SEASON,
      transfersUsed: 0,
      revokedDeviceHashes: [],
      lastTransferAtIso: null,
      integrityMode: 'basic',
      createdAtIso: now.toISOString(),
      activatedAtIso: null,
      expiresAtIso: expiresAt.toISOString(),
      revokedAtIso: null,
      paymentMethod: input.paymentMethod ?? 'activation_code',
      transactionRef: sanitizeAndMaskPaymentText(ref).slice(0, 64),
      payerLabel: sanitizeAndMaskPaymentText(input.payerLabel ?? 'كود تفعيل رسمي').slice(0, 64),
      note: sanitizeAndMaskPaymentText(input.note ?? '').slice(0, 120),
    };

    this.store.licenses.unshift(license);
    this.saveStore();
    return { license, plainCode };
  }

  public issueEntitlementToken(
    license: StoredLicenseRecord,
    deviceHash: string,
    now: Date = new Date(),
  ): string {
    const iat = Math.floor(now.getTime() / 1000);
    const licenseExpSec = Math.floor(new Date(license.expiresAtIso).getTime() / 1000);
    const exp = Math.min(iat + 24 * 60 * 60, licenseExpSec);
    const claims: SignedEntitlementClaims = {
      v: 1,
      typ: 'student_entitlement',
      lid: license.id,
      dev: deviceHash,
      domains: ['d1', 'd2', 'd3'],
      iat,
      exp,
    };
    return this.signTokenPayload(claims);
  }

  public redeemActivationCode(input: {
    code: string;
    deviceId: string;
    userAgent?: string;
    now?: Date;
  }): {
    ok: boolean;
    statusCode: number;
    error?: string;
    token?: string;
    license?: StoredLicenseRecord;
  } {
    const now = input.now ?? new Date();
    const normalized = normalizeActivationCode(input.code);
    if (!/^KUNZ-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(normalized)) {
      return {
        ok: false,
        statusCode: 400,
        error: 'صيغة كود التفعيل غير صحيحة (مثال: KUNZ-XXXX-XXXX-XXXX).',
      };
    }

    if (!input.deviceId || input.deviceId.trim().length < 8) {
      return {
        ok: false,
        statusCode: 400,
        error: 'تعذّر التحقق من بصمة الجهاز. أعد تحميل الصفحة وحاول مجدداً.',
      };
    }

    const candidateHash = this.hashActivationCode(normalized);
    const license = this.store.licenses.find((l) =>
      timingSafeStringEqual(l.codeHash, candidateHash),
    );

    if (!license) {
      return {
        ok: false,
        statusCode: 404,
        error: 'كود التفعيل غير موجود أو غير صالح.',
      };
    }

    if (license.status === 'revoked') {
      return {
        ok: false,
        statusCode: 403,
        error: 'تم إلغاء صلاحية هذا الكود من طرف الإدارة بسبب مخالفة شروط الاستخدام.',
      };
    }

    if (now.getTime() > new Date(license.expiresAtIso).getTime()) {
      return {
        ok: false,
        statusCode: 403,
        error: 'انتهت صلاحية هذا الاشتراك بنهاية موسم البكالوريا (30 جوان).',
      };
    }

    const deviceHash = this.hashDeviceFingerprint(input.deviceId, input.userAgent);
    const alreadyBound = license.boundDeviceHashes.includes(deviceHash);

    if (!alreadyBound) {
      if (license.boundDeviceHashes.length >= license.maxDevices) {
        return {
          ok: false,
          statusCode: 403,
          error: `تم بلوغ الحد الأقصى للأجهزة المرتبطة بهذا الكود (${license.maxDevices} أجهزة). لمنع القرصنة ومشاركة الحسابات لا يمكن التفعيل على جهاز إضافي.`,
        };
      }
      license.boundDeviceHashes.push(deviceHash);
    }

    if (license.status === 'unused') {
      license.status = 'active';
      license.activatedAtIso = now.toISOString();
    }

    this.saveStore();
    const token = this.issueEntitlementToken(license, deviceHash, now);
    return { ok: true, statusCode: 200, token, license };
  }

  public updateLicenseIntegrityMode(
    licenseId: string,
    mode: 'basic' | 'non_gms_keystore' | 'web_verified',
  ): void {
    const license = this.store.licenses.find((l) => l.id === licenseId);
    if (!license) return;
    license.integrityMode = mode;
    this.saveStore();
  }

  /**
   * Executes the 1 allowed device transfer per BAC season (v1 Android APK architecture):
   * - Verifies activation code in constant time
   * - Enforces transfersUsed < maxTransfers (default: 1 per season)
   * - Atomically revokes previous device hash(es) and binds the new device hash
   * - Issues a fresh entitlement token for the new device
   */
  public transferLicenseToNewDevice(input: {
    code: string;
    targetDeviceId: string;
    userAgent?: string;
    integrityMode?: 'basic' | 'non_gms_keystore' | 'web_verified';
    now?: Date;
  }): {
    ok: boolean;
    statusCode: number;
    reason?: string;
    error?: string;
    token?: string;
    license?: StoredLicenseRecord;
    deviceHash?: string;
    revokedDeviceCount?: number;
  } {
    const now = input.now ?? new Date();
    const normalized = normalizeActivationCode(input.code);
    if (!/^KUNZ-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(normalized)) {
      return {
        ok: false,
        statusCode: 400,
        reason: 'invalid_code_format',
        error: 'صيغة كود التفعيل غير صحيحة (مثال: KUNZ-XXXX-XXXX-XXXX).',
      };
    }

    if (!input.targetDeviceId || input.targetDeviceId.trim().length < 8) {
      return {
        ok: false,
        statusCode: 400,
        reason: 'invalid_device_id',
        error: 'تعذّر قراءة بصمة الجهاز الجديد. أعد فتح التطبيق وحاول مجدداً.',
      };
    }

    const candidateHash = this.hashActivationCode(normalized);
    const license = this.store.licenses.find((l) =>
      timingSafeStringEqual(l.codeHash, candidateHash),
    );

    if (!license) {
      return {
        ok: false,
        statusCode: 404,
        reason: 'license_not_found',
        error: 'كود التفعيل غير موجود أو غير صالح.',
      };
    }

    if (license.status === 'revoked') {
      return {
        ok: false,
        statusCode: 403,
        reason: 'license_revoked',
        error: 'تم إلغاء هذا الترخيص من طرف الإدارة ولا يمكن نقله.',
      };
    }

    if (license.status === 'unused' || license.boundDeviceHashes.length === 0) {
      return {
        ok: false,
        statusCode: 409,
        reason: 'license_not_activated_yet',
        error: 'هذا الكود لم يُفعّل بعد على أي جهاز. استخدم خانة التفعيل المباشر بدلاً من النقل.',
      };
    }

    if (now.getTime() > new Date(license.expiresAtIso).getTime()) {
      return {
        ok: false,
        statusCode: 403,
        reason: 'season_expired',
        error: 'انتهت صلاحية هذا الاشتراك بنهاية موسم البكالوريا (30 جوان).',
      };
    }

    const targetDeviceHash = this.hashDeviceFingerprint(
      input.targetDeviceId,
      input.userAgent,
    );

    if (license.boundDeviceHashes.includes(targetDeviceHash)) {
      return {
        ok: false,
        statusCode: 409,
        reason: 'device_already_bound',
        error: 'هذا الجهاز مرتبط مسبقاً بهذا الترخيص — لا تحتاج لاستهلاك رصيد النقل.',
      };
    }

    const maxTransfers =
      typeof license.maxTransfers === 'number' && Number.isFinite(license.maxTransfers)
        ? license.maxTransfers
        : DEFAULT_MAX_TRANSFERS_PER_SEASON;
    const transfersUsed =
      typeof license.transfersUsed === 'number' && Number.isFinite(license.transfersUsed)
        ? license.transfersUsed
        : 0;

    if (transfersUsed >= maxTransfers) {
      return {
        ok: false,
        statusCode: 403,
        reason: 'transfer_limit_reached',
        error: `تم استنفاد رصيد نقل الجهاز المسموح لهذا الموسم (${transfersUsed}/${maxTransfers}). لمنع مشاركة التراخيص عبر Telegram لا يُسمح بنقل إضافي.`,
      };
    }

    const previousHashes = [...license.boundDeviceHashes];
    const existingRevoked = Array.isArray(license.revokedDeviceHashes)
      ? license.revokedDeviceHashes
      : [];
    license.revokedDeviceHashes = Array.from(
      new Set([...existingRevoked, ...previousHashes]),
    );
    // Atomically revoke previous device(s) and bind only the new device
    license.boundDeviceHashes = [targetDeviceHash];
    license.transfersUsed = transfersUsed + 1;
    license.maxTransfers = maxTransfers;
    license.lastTransferAtIso = now.toISOString();
    if (input.integrityMode) {
      license.integrityMode = input.integrityMode;
    }

    this.saveStore();
    const token = this.issueEntitlementToken(license, targetDeviceHash, now);
    return {
      ok: true,
      statusCode: 200,
      token,
      license,
      deviceHash: targetDeviceHash,
      revokedDeviceCount: previousHashes.length,
    };
  }

  public verifyEntitlementToken(input: {
    token: string;
    deviceId: string;
    userAgent?: string;
    now?: Date;
  }): {
    valid: boolean;
    statusCode: number;
    reason?: string;
    entitlement?: VerifiedEntitlement;
  } {
    const now = input.now ?? new Date();
    if (!input.token) {
      return { valid: false, statusCode: 401, reason: 'missing_token' };
    }

    const claims = this.verifySignedTokenPayload<SignedEntitlementClaims>(input.token);
    if (!claims || claims.v !== 1 || claims.typ !== 'student_entitlement') {
      return { valid: false, statusCode: 401, reason: 'invalid_signature' };
    }

    const nowSec = Math.floor(now.getTime() / 1000);
    if (typeof claims.exp !== 'number' || nowSec > claims.exp) {
      return { valid: false, statusCode: 401, reason: 'token_expired' };
    }

    const license = this.store.licenses.find((l) => l.id === claims.lid);
    if (!license || license.status !== 'active') {
      return { valid: false, statusCode: 403, reason: 'license_revoked_or_inactive' };
    }

    if (now.getTime() > new Date(license.expiresAtIso).getTime()) {
      return { valid: false, statusCode: 403, reason: 'season_expired' };
    }

    const expectedDeviceHash = this.hashDeviceFingerprint(
      input.deviceId,
      input.userAgent,
    );
    if (
      !timingSafeStringEqual(claims.dev, expectedDeviceHash) ||
      !license.boundDeviceHashes.includes(expectedDeviceHash)
    ) {
      return { valid: false, statusCode: 403, reason: 'device_mismatch' };
    }

    return {
      valid: true,
      statusCode: 200,
      entitlement: {
        license,
        claims,
        domains: ['d1', 'd2', 'd3'],
      },
    };
  }

  public verifyChapterAccess(input: {
    chapterId: string;
    token?: string | null;
    deviceId?: string;
    userAgent?: string;
    now?: Date;
  }): {
    authorized: boolean;
    statusCode: number;
    domainId: DomainCode | null;
    reason?: string;
    expiresAtIso?: string;
    licenseSeal?: string;
  } {
    const cleanId = input.chapterId.trim();
    if (FREE_CHAPTER_IDS.has(cleanId)) {
      return { authorized: true, statusCode: 200, domainId: 'd1' };
    }

    const paidDomain = PAID_CHAPTER_DOMAIN_MAP[cleanId];
    if (!paidDomain) {
      return {
        authorized: false,
        statusCode: 404,
        domainId: null,
        reason: 'unknown_chapter',
      };
    }

    const verification = this.verifyEntitlementToken({
      token: input.token ?? '',
      deviceId: input.deviceId ?? '',
      userAgent: input.userAgent,
      now: input.now,
    });

    if (!verification.valid || !verification.entitlement) {
      return {
        authorized: false,
        statusCode: verification.statusCode,
        domainId: paidDomain,
        reason: verification.reason ?? 'subscription_required',
      };
    }

    const seal = this.hmacHex(
      'chapter_seal',
      `${verification.entitlement.license.id}:${cleanId}:${verification.entitlement.claims.dev}`,
    ).slice(0, 16);

    return {
      authorized: true,
      statusCode: 200,
      domainId: paidDomain,
      expiresAtIso: verification.entitlement.license.expiresAtIso,
      licenseSeal: seal,
    };
  }

  /* ------------------------------------------------------------------------
   * SERVER-SIDE PAYMENT RECEIPT VERIFICATION QUEUE (ANTI-FAKE-PAYMENT)
   * ---------------------------------------------------------------------- */

  public submitPaymentVerificationRequest(input: {
    method: ServerPaymentMethodId;
    payerLabel: string;
    receiptSummary: string;
    deviceId: string;
    userAgent?: string;
    now?: Date;
  }): {
    ok: boolean;
    error?: string;
    requestId?: string;
    claimSecret?: string;
    status?: 'pending';
  } {
    const now = input.now ?? new Date();
    if (!input.deviceId || input.deviceId.trim().length < 8) {
      return { ok: false, error: 'تعذّر التحقق من بصمة الجهاز.' };
    }
    const payerLabel = sanitizeAndMaskPaymentText(input.payerLabel).slice(0, 64);
    const receiptSummary = sanitizeAndMaskPaymentText(input.receiptSummary).slice(0, 140);
    if (payerLabel.length < 4 || receiptSummary.length < 4) {
      return { ok: false, error: 'بيانات وصل الدفع غير مكتملة.' };
    }

    const requestId = `REQ-${now.getUTCFullYear()}-${crypto
      .randomBytes(3)
      .toString('hex')
      .toUpperCase()}`;
    const claimSecret = crypto.randomBytes(18).toString('base64url');
    const deviceHash = this.hashDeviceFingerprint(input.deviceId, input.userAgent);

    const record: StoredPaymentRequest = {
      id: requestId,
      claimSecretHash: this.hmacHex('claim_secret', claimSecret),
      method: input.method,
      payerLabel,
      receiptSummary,
      amountDzd: ANNUAL_PRICE_DZD,
      deviceHash,
      status: 'pending',
      submittedAtIso: now.toISOString(),
      reviewedAtIso: null,
      rejectionReason: null,
      licenseId: null,
      issuedCodeMasked: null,
    };

    this.store.paymentRequests.unshift(record);
    this.saveStore();
    return { ok: true, requestId, claimSecret, status: 'pending' };
  }

  public approvePaymentRequest(
    requestId: string,
    now: Date = new Date(),
  ): {
    ok: boolean;
    error?: string;
    license?: StoredLicenseRecord;
    plainCode?: string;
  } {
    const req = this.store.paymentRequests.find((r) => r.id === requestId);
    if (!req) return { ok: false, error: 'طلب الدفع غير موجود.' };
    if (req.status !== 'pending') {
      return { ok: false, error: 'تمت معالجة هذا الطلب مسبقاً.' };
    }

    const { license, plainCode } = this.generateOfficialActivationCode({
      paymentMethod: req.method,
      payerLabel: req.payerLabel,
      transactionRef: req.id,
      maxDevices: 2,
      note: `وصل موثّق (${req.method}) · ${req.receiptSummary}`,
      now,
    });

    license.status = 'active';
    license.activatedAtIso = now.toISOString();
    license.boundDeviceHashes = [req.deviceHash];

    req.status = 'approved';
    req.reviewedAtIso = now.toISOString();
    req.licenseId = license.id;
    req.issuedCodeMasked = license.maskedCode;
    this.saveStore();

    return { ok: true, license, plainCode };
  }

  public rejectPaymentRequest(
    requestId: string,
    reason: string,
    now: Date = new Date(),
  ): { ok: boolean; error?: string } {
    const req = this.store.paymentRequests.find((r) => r.id === requestId);
    if (!req) return { ok: false, error: 'طلب الدفع غير موجود.' };
    if (req.status !== 'pending') {
      return { ok: false, error: 'تمت معالجة هذا الطلب مسبقاً.' };
    }
    req.status = 'rejected';
    req.reviewedAtIso = now.toISOString();
    req.rejectionReason =
      reason.trim().slice(0, 160) || 'تعذّر مطابقة وصل الدفع، يرجى التأكد من المرجع.';
    this.saveStore();
    return { ok: true };
  }

  public checkAndClaimPaymentRequest(input: {
    requestId: string;
    claimSecret: string;
    deviceId: string;
    userAgent?: string;
    now?: Date;
  }): {
    ok: boolean;
    statusCode: number;
    paymentStatus?: 'pending' | 'approved' | 'rejected';
    rejectionReason?: string | null;
    token?: string;
    license?: StoredLicenseRecord;
    error?: string;
  } {
    const now = input.now ?? new Date();
    const req = this.store.paymentRequests.find((r) => r.id === input.requestId.trim());
    if (!req) {
      return { ok: false, statusCode: 404, error: 'مرجع الطلب غير موجود.' };
    }

    const secretHash = this.hmacHex('claim_secret', input.claimSecret.trim());
    if (!timingSafeStringEqual(secretHash, req.claimSecretHash)) {
      return { ok: false, statusCode: 403, error: 'رمز التحقق غير مطابق لهذا الطلب.' };
    }

    const devHash = this.hashDeviceFingerprint(input.deviceId, input.userAgent);
    if (!timingSafeStringEqual(devHash, req.deviceHash)) {
      return {
        ok: false,
        statusCode: 403,
        error: 'يجب التحقق من الطلب من نفس الجهاز الذي أرسل وصل الدفع.',
      };
    }

    if (req.status === 'pending') {
      return { ok: true, statusCode: 200, paymentStatus: 'pending' };
    }

    if (req.status === 'rejected') {
      return {
        ok: true,
        statusCode: 200,
        paymentStatus: 'rejected',
        rejectionReason: req.rejectionReason,
      };
    }

    const license = this.store.licenses.find((l) => l.id === req.licenseId);
    if (!license || license.status !== 'active') {
      return {
        ok: false,
        statusCode: 403,
        error: 'تم إلغاء الاشتراك المرتبط بهذا الطلب.',
      };
    }

    const token = this.issueEntitlementToken(license, devHash, now);
    return {
      ok: true,
      statusCode: 200,
      paymentStatus: 'approved',
      token,
      license,
    };
  }

  public revokeLicense(licenseId: string, now: Date = new Date()): {
    ok: boolean;
    error?: string;
  } {
    const license = this.store.licenses.find((l) => l.id === licenseId);
    if (!license) return { ok: false, error: 'الترخيص غير موجود.' };
    license.status = 'revoked';
    license.revokedAtIso = now.toISOString();
    this.saveStore();
    return { ok: true };
  }

  public getAdminDashboardSnapshot(): {
    stats: {
      activeLicenses: number;
      unusedCodes: number;
      revokedLicenses: number;
      pendingPayments: number;
    };
    licenses: Array<{
      id: string;
      maskedCode: string;
      status: StoredLicenseRecord['status'];
      devicesUsed: number;
      maxDevices: number;
      transfersUsed: number;
      maxTransfers: number;
      lastTransferAtIso: string | null;
      integrityMode: 'basic' | 'non_gms_keystore' | 'web_verified';
      createdAtIso: string;
      activatedAtIso: string | null;
      expiresAtIso: string;
      paymentMethod: StoredLicenseRecord['paymentMethod'];
      transactionRef: string;
      payerLabel: string;
      note: string;
    }>;
    paymentRequests: Array<{
      id: string;
      method: ServerPaymentMethodId;
      payerLabel: string;
      receiptSummary: string;
      amountDzd: number;
      status: StoredPaymentRequest['status'];
      submittedAtIso: string;
      reviewedAtIso: string | null;
      rejectionReason: string | null;
      issuedCodeMasked: string | null;
    }>;
  } {
    const activeLicenses = this.store.licenses.filter((l) => l.status === 'active').length;
    const unusedCodes = this.store.licenses.filter((l) => l.status === 'unused').length;
    const revokedLicenses = this.store.licenses.filter((l) => l.status === 'revoked').length;
    const pendingPayments = this.store.paymentRequests.filter(
      (p) => p.status === 'pending',
    ).length;

    return {
      stats: { activeLicenses, unusedCodes, revokedLicenses, pendingPayments },
      licenses: this.store.licenses.slice(0, 60).map((l) => ({
        id: l.id,
        maskedCode: l.maskedCode,
        status: l.status,
        devicesUsed: l.boundDeviceHashes.length,
        maxDevices: l.maxDevices,
        transfersUsed: l.transfersUsed ?? 0,
        maxTransfers: l.maxTransfers ?? DEFAULT_MAX_TRANSFERS_PER_SEASON,
        lastTransferAtIso: l.lastTransferAtIso ?? null,
        integrityMode: l.integrityMode ?? 'basic',
        createdAtIso: l.createdAtIso,
        activatedAtIso: l.activatedAtIso,
        expiresAtIso: l.expiresAtIso,
        paymentMethod: l.paymentMethod,
        transactionRef: l.transactionRef,
        payerLabel: l.payerLabel,
        note: l.note,
      })),
      paymentRequests: this.store.paymentRequests.slice(0, 60).map((p) => ({
        id: p.id,
        method: p.method,
        payerLabel: p.payerLabel,
        receiptSummary: p.receiptSummary,
        amountDzd: p.amountDzd,
        status: p.status,
        submittedAtIso: p.submittedAtIso,
        reviewedAtIso: p.reviewedAtIso,
        rejectionReason: p.rejectionReason,
        issuedCodeMasked: p.issuedCodeMasked,
      })),
    };
  }
}
