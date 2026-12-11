// server.ts
// Express + Vite dev/production server for Kunz El Ouloum BAC SVT.

import 'dotenv/config';
import express from 'express';
import { createHash } from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { GoogleGenAI } from '@google/genai';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { getCapitaineVoicePersona } from './src/data/capitaineVoices.ts';
import { OFFLINE_TTS_PACK_STATS } from './src/data/offlineTtsManifest.ts';
import {
  FREE_CORE_CHAPTER_IDS,
  LAYER1_PACK_VERSION,
  PREMIUM_CORE_CHAPTER_IDS,
  buildLayer2UnitPlatesCatalog,
  buildLayer3AudioPacksCatalog,
  parseSingleByteRange,
  serializeLayer1PremiumCorePack,
} from './src/lib/threeLayerContent.ts';
import {
  DEFAULT_RANGE_CHUNK_BYTES,
  METHODOLOGY_UNIT_DESCRIPTORS,
  getMethodologyUnitDescriptor,
  isValidMethodologyUnitId,
  serializeMethodologyUnitPayload,
  type MethodologyUnitId,
} from './src/lib/methodologyPackEngine.ts';
import {
  PREMIUM_LESSON_CHUNK_BYTES,
  PREMIUM_LESSON_PACK_DESCRIPTORS,
  PREMIUM_LESSON_PACK_MAX_BYTES,
  getPremiumLessonPackDescriptor,
  isValidPremiumLessonPackId,
  serializePremiumLessonPackPayload,
  type PremiumLessonPackId,
} from './src/lib/premiumLessonPackEngine.ts';
import {
  ServerSecurityEngine,
  SlidingWindowRateLimiter,
  type ServerPaymentMethodId,
} from './server/securityEngine.ts';
import { ApkAntiPiracyEngine } from './server/apkAntiPiracyEngine.ts';
import { buildHealthSnapshot } from './server/healthCheck.ts';
import { createAuditLogger } from './server/auditLogger.ts';
import {
  buildMaskedPayerLabel,
  buildSafeReceiptSummary,
  hasForbiddenCardOrCvvFields,
  sanitizePaymentFieldsForProcessing,
  validatePaymentInput,
} from './src/lib/subscriptionEngine.ts';
import {
  AppHttpError,
  apiNotFoundHandler,
  asyncHandler,
  attachRequestId,
  createErrorHandler,
  redactSensitiveForLog,
  registerProcessErrorHandlers,
} from './middleware/errorHandler.ts';
import { createPerformanceMonitor } from './middleware/performanceMonitor.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

let geminiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  if (!geminiClient) {
    geminiClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        timeout: 20_000,
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return geminiClient;
}

interface CachedTtsAudio {
  buffer: Buffer;
  contentType: 'audio/wav' | 'audio/mpeg';
}

const MAX_TTS_CACHE = 120;
const MAX_TTS_CACHE_BYTES = 24 * 1024 * 1024; // 24 MiB hard memory cap
const ttsAudioCache = new Map<string, CachedTtsAudio>();
let ttsAudioCacheBytes = 0;

function logSecurityEvent(
  level: 'info' | 'warn' | 'error',
  event: string,
  meta: Record<string, unknown> = {},
): void {
  const safeMeta = redactSensitiveForLog(meta) as Record<string, unknown>;
  const payload = JSON.stringify({
    ts: new Date().toISOString(),
    level,
    event,
    ...safeMeta,
  });
  if (level === 'error') {
    console.error(payload);
  } else if (level === 'warn') {
    console.warn(payload);
  } else {
    console.log(payload);
  }
}

// Track Gemini free-tier quota cooldown so we do not spam 429 requests or error logs
let geminiTtsCooldownUntil = 0;

// Circuit breaker for unofficial msedge-tts WebSocket (fast fail under datacenter blocks)
const MSEDGE_FAILURE_THRESHOLD = 3;
const MSEDGE_COOLDOWN_MS = 5 * 60 * 1000;
const MSEDGE_TIMEOUT_MS = 10_000;
let msEdgeConsecutiveFailures = 0;
let msEdgeCircuitOpenUntil = 0;

const GEMINI_TTS_PRIMARY_MODEL =
  process.env.GEMINI_TTS_PRIMARY_MODEL?.trim() || 'gemini-3.8-flash-lite-tts';
const GEMINI_TTS_FALLBACK_MODEL =
  process.env.GEMINI_TTS_FALLBACK_MODEL?.trim() || 'gemini-3.8-flash-tts';
const GEMINI_SEARCH_MODEL =
  process.env.GEMINI_SEARCH_MODEL?.trim() || 'gemini-4-hydrogen';

function sanitizeTextForArabicTts(raw: string): string {
  return raw
    .replace(/\r?\n+/g, '، ')
    .replace(/[←→⟶⟵]/g, '، ثم ')
    .replace(/[·•|]/g, '، ')
    .replace(/[*#_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 2200);
}

function sanitizeForNeuralSsml(cleaned: string): string {
  return cleaned
    .replace(/&/g, ' و ')
    .replace(/</g, ' أقل من ')
    .replace(/>/g, ' أكبر من ')
    .replace(/["']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseRetryDelayMs(message: string): number {
  const match = message.match(/retryDelay["']?\s*:\s*["']?(\d+)s/i);
  if (match) {
    const seconds = Number(match[1]);
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(seconds * 1000, 10 * 60 * 1000);
    }
  }
  return 2 * 60 * 1000;
}

function ensureWavBuffer(rawBuffer: Buffer, sampleRate = 24000): Buffer {
  if (
    rawBuffer.length >= 12 &&
    rawBuffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    rawBuffer.subarray(8, 12).toString('ascii') === 'WAVE'
  ) {
    return rawBuffer;
  }
  // Wrap raw 16-bit mono PCM in a standard 44-byte RIFF/WAVE header
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(36 + rawBuffer.length, 4);
  header.write('WAVE', 8, 'ascii');
  header.write('fmt ', 12, 'ascii');
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36, 'ascii');
  header.writeUInt32LE(rawBuffer.length, 40);
  return Buffer.concat([header, rawBuffer]);
}

async function synthesizeArabicNeuralFallback(cleanedText: string): Promise<Buffer> {
  const safeText = sanitizeForNeuralSsml(cleanedText);
  if (!safeText) {
    throw new Error('Empty SSML payload');
  }
  const tts = new MsEdgeTTS();
  try {
    const mp3Buffer = await new Promise<Buffer>((resolve, reject) => {
      let settled = false;
      const done = (err: Error | null, buf?: Buffer) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (err) reject(err);
        else resolve(buf!);
      };

      const timer = setTimeout(() => {
        try {
          tts.close();
        } catch {
          // Ignore
        }
        done(new Error('Neural TTS fallback timed out'));
      }, MSEDGE_TIMEOUT_MS);

      tts
        .setMetadata(
          'ar-DZ-IsmaelNeural',
          OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3,
        )
        .then(() => {
          if (settled) return;
          const { audioStream } = tts.toStream(safeText, {
            rate: '+6%',
            pitch: '+3Hz',
          });
          const chunks: Buffer[] = [];
          audioStream.on('data', (chunk: Buffer) => {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
          });
          audioStream.on('end', () => {
            done(null, Buffer.concat(chunks));
          });
          audioStream.on('error', (err: Error) => {
            done(err);
          });
        })
        .catch((err: unknown) => {
          done(err instanceof Error ? err : new Error(String(err)));
        });
    });

    if (mp3Buffer.length < 512) {
      throw new Error(`Neural TTS returned empty audio (${mp3Buffer.length} bytes)`);
    }
    return mp3Buffer;
  } finally {
    try {
      tts.close();
    } catch {
      // Ignore socket close error
    }
  }
}

function getTtsCache(key: string): CachedTtsAudio | undefined {
  const existing = ttsAudioCache.get(key);
  if (!existing) return undefined;
  // Promote to most-recently-used position
  ttsAudioCache.delete(key);
  ttsAudioCache.set(key, existing);
  return existing;
}

function storeTtsCache(key: string, entry: CachedTtsAudio) {
  const entryBytes = entry.buffer.byteLength;
  if (entryBytes > MAX_TTS_CACHE_BYTES) return;

  const existing = ttsAudioCache.get(key);
  if (existing) {
    ttsAudioCacheBytes -= existing.buffer.byteLength;
    ttsAudioCache.delete(key);
  }

  while (
    ttsAudioCache.size >= MAX_TTS_CACHE ||
    (ttsAudioCacheBytes + entryBytes > MAX_TTS_CACHE_BYTES && ttsAudioCache.size > 0)
  ) {
    const oldestKey = ttsAudioCache.keys().next().value;
    if (!oldestKey) break;
    const evicted = ttsAudioCache.get(oldestKey);
    if (evicted) {
      ttsAudioCacheBytes -= evicted.buffer.byteLength;
    }
    ttsAudioCache.delete(oldestKey);
  }

  ttsAudioCache.set(key, entry);
  ttsAudioCacheBytes += entryBytes;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(attachRequestId);
  app.use(
    createPerformanceMonitor({
      routeSlowThresholdsMs: {
        '/api/tts': 2500,
        '/api/bac-predictions/search': 2500,
      },
    }),
  );
  app.use(express.json({ limit: '512kb' }));

  const securityEngine = new ServerSecurityEngine();
  const apkAntiPiracy = new ApkAntiPiracyEngine();
  const auditLogger = createAuditLogger();
  let shuttingDown = false;
  const authRateLimiter = new SlidingWindowRateLimiter(8, 15 * 60 * 1000);
  const apkNonceRateLimiter = new SlidingWindowRateLimiter(30, 5 * 60 * 1000);
  const sessionRateLimiter = new SlidingWindowRateLimiter(120, 5 * 60 * 1000);
  const entitlementValidateLimiter = new SlidingWindowRateLimiter(90, 5 * 60 * 1000);
  const paymentSubmitLimiter = new SlidingWindowRateLimiter(6, 15 * 60 * 1000);
  const aiApiLimiter = new SlidingWindowRateLimiter(40, 10 * 60 * 1000);

  const paymentStatusLimiter = new SlidingWindowRateLimiter(30, 5 * 60 * 1000);
  const adminReadLimiter = new SlidingWindowRateLimiter(60, 5 * 60 * 1000);

  const getRequestId = (res: express.Response): string | undefined =>
    typeof res.locals?.requestId === 'string' ? res.locals.requestId : undefined;

  // Use Express-resolved req.ip (respecting `trust proxy: 1`) instead of spoofable leftmost X-Forwarded-For
  const getClientIp = (req: express.Request): string =>
    (req.ip || req.socket.remoteAddress || 'unknown').trim().slice(0, 64);

  const extractBearerToken = (req: express.Request): string => {
    const auth = req.headers.authorization;
    if (typeof auth !== 'string' || !auth.startsWith('Bearer ')) return '';
    return auth.slice(7).trim();
  };

  const extractDeviceId = (req: express.Request): string => {
    const raw = req.headers['x-kunz-device-id'];
    return typeof raw === 'string' ? raw.trim().slice(0, 128) : '';
  };

  const verifyMutatingOrigin = (
    req: express.Request,
    res: express.Response,
    next: express.NextFunction,
  ) => {
    const hostHeader = (req.headers['x-forwarded-host'] || req.headers.host || '').toString();
    const expectedHost = hostHeader.split(',')[0].trim().toLowerCase();
    if (!expectedHost) {
      next();
      return;
    }

    const origin = req.headers.origin;
    const referer = req.headers.referer;
    const candidate =
      typeof origin === 'string' && origin.length > 0
        ? origin
        : typeof referer === 'string' && referer.length > 0
          ? referer
          : '';

    if (candidate) {
      try {
        const candidateHost = new URL(candidate).host.toLowerCase();
        if (candidateHost !== expectedHost) {
          res.status(403).json({ error: 'طلب مرفوض: مصدر الطلب غير مطابق للنطاق.' });
          return;
        }
      } catch {
        res.status(403).json({ error: 'طلب مرفوض: ترويسة المصدر غير صالحة.' });
        return;
      }
    }
    next();
  };

  const requireAdminAuth = (
    req: express.Request,
    res: express.Response,
    next: express.NextFunction,
  ) => {
    const token = extractBearerToken(req);
    if (!token || !securityEngine.verifyAdminToken(token)) {
      auditLogger.record({
        eventType: 'admin.auth.unauthorized',
        severity: 'warn',
        outcome: 'denied',
        actorType: 'anonymous',
        actorKey: getClientIp(req),
        requestId: getRequestId(res),
        resourceType: 'admin_session',
        details: { method: req.method, path: req.path },
      });
      res.status(401).json({ error: 'غير مصرّح — يتطلب تسجيل دخول الإدارة.' });
      return;
    }
    next();
  };

  // Baseline security headers (omits X-Frame-Options to remain compatible with preview iframe)
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(self), camera=(self)');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    if ((req.path.startsWith('/api/') && req.path !== '/api/tts') || req.path === '/health') {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    } else if (
      req.path === '/sw.js' ||
      req.path === '/dev-sw.js' ||
      req.path === '/sw-notifications.js' ||
      req.path === '/manifest.webmanifest'
    ) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      if (req.path.endsWith('.js')) {
        res.setHeader('Service-Worker-Allowed', '/');
      }
    }
    next();
  });

  const handleHealthCheck = (_req: express.Request, res: express.Response) => {
    const { statusCode, payload } = buildHealthSnapshot({
      storageHealthy: securityEngine.isStoreHealthy(),
      shuttingDown,
    });
    res.status(statusCode).json(payload);
  };

  app.get('/health', handleHealthCheck);
  app.get('/api/health', handleHealthCheck);

  // ---------------------------------------------------------------------------
  // REVOCABLE STUDENT SESSION ROUTES (Security Guardian Token Verification)
  // ---------------------------------------------------------------------------
  app.post('/api/session/init', verifyMutatingOrigin, (req, res) => {
    const ip = getClientIp(req);
    const limit = sessionRateLimiter.check(`sess-init:${ip}`);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({
        ok: false,
        error: 'تم تجاوز حد إنشاء الجلسات مؤقتاً. حاول بعد قليل.',
      });
      return;
    }

    const deviceId = extractDeviceId(req);
    const ua = typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : '';
    const issued = securityEngine.issueStudentSessionToken({
      deviceId,
      userAgent: ua,
    });

    if (!issued.ok || !issued.token) {
      res.status(issued.statusCode).json({
        ok: false,
        error: issued.error ?? 'تعذّر تهيئة الجلسة الآمنة.',
      });
      return;
    }

    res.json({
      ok: true,
      token: issued.token,
      sessionId: issued.sessionId,
      expiresAtIso: issued.expiresAtIso,
    });
  });

  app.post('/api/session/verify', verifyMutatingOrigin, (req, res) => {
    const ip = getClientIp(req);
    const limit = sessionRateLimiter.check(`sess-verify:${ip}`);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({
        valid: false,
        reason: 'rate_limited',
        error: 'تم تجاوز حد التحقق من الجلسة مؤقتاً.',
      });
      return;
    }

    const token = extractBearerToken(req);
    const deviceId = extractDeviceId(req);
    const ua = typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : '';
    const check = securityEngine.verifyStudentSessionToken({
      token,
      deviceId,
      userAgent: ua,
    });

    if (!check.valid) {
      res.status(check.statusCode).json({
        valid: false,
        reason: check.reason ?? 'unauthorized',
        error: 'انتهت الجلسة الأمنية أو تم إلغاؤها من الخادم.',
      });
      return;
    }

    res.json({
      valid: true,
      sessionId: check.sessionId,
      expiresAtIso: check.expiresAtIso,
    });
  });

  app.post('/api/session/revoke', verifyMutatingOrigin, (req, res) => {
    const ip = getClientIp(req);
    const limit = sessionRateLimiter.check(`sess-revoke:${ip}`);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({ ok: false, error: 'تم تجاوز حد الطلبات مؤقتاً.' });
      return;
    }

    const token = extractBearerToken(req);
    const deviceId = extractDeviceId(req);
    const ua = typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : '';
    const check = securityEngine.verifyStudentSessionToken({
      token,
      deviceId,
      userAgent: ua,
    });

    if (!check.valid || !check.sessionId) {
      res.status(check.statusCode).json({
        ok: false,
        reason: check.reason ?? 'unauthorized',
        error: 'الجلسة غير صالحة أو ملغاة مسبقاً.',
      });
      return;
    }

    securityEngine.revokeStudentSession(check.sessionId);
    auditLogger.record({
      eventType: 'session.revoked',
      outcome: 'success',
      actorType: 'student',
      actorKey: deviceId || ip,
      requestId: getRequestId(res),
      resourceType: 'student_session',
      resourceId: check.sessionId,
    });
    res.json({ ok: true, revoked: true, sessionId: check.sessionId });
  });

  // ---------------------------------------------------------------------------
  // SERVER-AUTHORITATIVE ANTI-PIRACY & ENTITLEMENT ROUTES (Domains 2 & 3 Gate)
  // ---------------------------------------------------------------------------
  app.get('/api/entitlement/status', (req, res) => {
    const ip = getClientIp(req);
    const limit = entitlementValidateLimiter.check(`status:${ip}`);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({
        active: false,
        domains: ['d1'],
        reason: 'rate_limited',
      });
      return;
    }
    const token = extractBearerToken(req);
    const deviceId = extractDeviceId(req);
    const ua = typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : '';
    const check = securityEngine.verifyEntitlementToken({ token, deviceId, userAgent: ua });
    if (!check.valid || !check.entitlement) {
      res.status(200).json({ active: false, domains: ['d1'], reason: check.reason });
      return;
    }
    const lic = check.entitlement.license;
    res.json({
      active: true,
      domains: check.entitlement.domains,
      validationSeal: securityEngine.hashDeviceFingerprint(
        `${lic.id}|${deviceId}|${lic.expiresAtIso}`,
        ua,
      ),
      license: {
        id: lic.id,
        activatedAtIso: lic.activatedAtIso,
        expiresAtIso: lic.expiresAtIso,
        paymentMethod: lic.paymentMethod,
        transactionRef: lic.transactionRef,
        payerLabel: lic.payerLabel,
        devicesUsed: lic.boundDeviceHashes.length,
        maxDevices: lic.maxDevices,
      },
    });
  });

  // Strict server-side subscription token validation endpoint gating Majals 2 & 3
  app.post('/api/entitlement/validate', verifyMutatingOrigin, (req, res) => {
    const ip = getClientIp(req);
    const limit = entitlementValidateLimiter.check(`validate:${ip}`);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({
        valid: false,
        domains: ['d1'],
        reason: 'rate_limited',
        error: 'تم تجاوز حد طلبات التحقق مؤقتاً. حاول بعد قليل.',
      });
      return;
    }

    const token = extractBearerToken(req);
    const deviceId = extractDeviceId(req);
    const ua = typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : '';
    const targetDomainId =
      typeof req.body?.targetDomainId === 'string' ? req.body.targetDomainId : undefined;
    const targetChapterId =
      typeof req.body?.targetChapterId === 'string' ? req.body.targetChapterId : undefined;

    if (targetChapterId) {
      const chapterVerdict = securityEngine.verifyChapterAccess({
        chapterId: targetChapterId,
        token,
        deviceId,
        userAgent: ua,
      });
      if (!chapterVerdict.authorized) {
        res.status(chapterVerdict.statusCode).json({
          valid: false,
          domains: ['d1'],
          reason: chapterVerdict.reason ?? 'unauthorized',
          error: 'فشل التحقق من صلاحية الاشتراك للوحدة المطلوبة.',
        });
        return;
      }
    }

    const check = securityEngine.verifyEntitlementToken({
      token,
      deviceId,
      userAgent: ua,
    });

    if (!check.valid || !check.entitlement) {
      res.status(check.statusCode).json({
        valid: false,
        domains: ['d1'],
        reason: check.reason ?? 'unauthorized',
        error: 'رمز الاشتراك غير صالح أو منتهي أو غير مطابق لهذا الجهاز.',
      });
      return;
    }

    if (
      targetDomainId &&
      targetDomainId !== 'd1' &&
      !check.entitlement.domains.includes(targetDomainId as 'd2' | 'd3')
    ) {
      res.status(403).json({
        valid: false,
        domains: ['d1'],
        reason: 'domain_not_entitled',
        error: 'هذا المجال غير مشمول في الترخيص الحالي.',
      });
      return;
    }

    const lic = check.entitlement.license;
    const validatedAtIso = new Date().toISOString();
    const validationSeal = securityEngine.hashDeviceFingerprint(
      `${lic.id}|${deviceId}|${lic.expiresAtIso}`,
      ua,
    );

    res.json({
      valid: true,
      domains: check.entitlement.domains,
      validatedAtIso,
      validationSeal,
      license: {
        id: lic.id,
        activatedAtIso: lic.activatedAtIso,
        expiresAtIso: lic.expiresAtIso,
        paymentMethod: lic.paymentMethod,
        transactionRef: lic.transactionRef,
        payerLabel: lic.payerLabel,
        devicesUsed: lic.boundDeviceHashes.length,
        maxDevices: lic.maxDevices,
      },
    });
  });

  app.post('/api/entitlement/redeem', verifyMutatingOrigin, (req, res) => {
    const ip = getClientIp(req);
    const limit = authRateLimiter.check(`redeem:${ip}`);
    if (!limit.allowed) {
      auditLogger.record({
        eventType: 'subscription.activation.rate_limited',
        severity: 'warn',
        outcome: 'blocked',
        actorType: 'student',
        actorKey: ip,
        requestId: getRequestId(res),
        resourceType: 'subscription',
        details: { retryAfterSec: limit.retryAfterSec },
      });
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({
        error: `محاولات كثيرة جداً. لحماية الأكواد من التخمين، انتظر ${Math.ceil(limit.retryAfterSec / 60)} دقيقة ثم حاول مجدداً.`,
      });
      return;
    }

    const code = typeof req.body?.code === 'string' ? req.body.code : '';
    const deviceId = extractDeviceId(req);
    const ua = typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : '';

    const result = securityEngine.redeemActivationCode({
      code,
      deviceId,
      userAgent: ua,
    });

    if (!result.ok || !result.token || !result.license) {
      auditLogger.record({
        eventType: 'subscription.activation.failed',
        severity: 'warn',
        outcome: 'failure',
        actorType: 'student',
        actorKey: deviceId || ip,
        requestId: getRequestId(res),
        resourceType: 'subscription',
        details: { statusCode: result.statusCode },
      });
      res.status(result.statusCode).json({ error: result.error });
      return;
    }

    auditLogger.record({
      eventType: 'subscription.activation.succeeded',
      severity: 'info',
      outcome: 'success',
      actorType: 'student',
      actorKey: deviceId || ip,
      requestId: getRequestId(res),
      resourceType: 'license',
      resourceId: result.license.id,
      details: {
        paymentMethod: result.license.paymentMethod,
        devicesUsed: result.license.boundDeviceHashes.length,
        maxDevices: result.license.maxDevices,
      },
    });

    const deviceHash = securityEngine.hashDeviceFingerprint(deviceId, ua);
    const transferSeq = result.license.transfersUsed ?? 0;
    const maxTransfers = result.license.maxTransfers ?? 1;
    const sqlCipherEnvelope = apkAntiPiracy.deriveSqlCipherKeyEnvelope({
      licenseId: result.license.id,
      deviceHash,
      transferSeq,
    });
    const offlineCertificate = apkAntiPiracy.signOfflineLicenseCertificate({
      licenseId: result.license.id,
      maskedCode: result.license.maskedCode,
      deviceHash,
      domains: ['d1', 'd2', 'd3'],
      integrityMode: result.license.integrityMode ?? 'web_verified',
      transferSeq,
      maxTransfers,
      sqlCipherKeyId: sqlCipherEnvelope.keyId,
      expiresAtIso: result.license.expiresAtIso,
    });

    res.json({
      ok: true,
      token: result.token,
      offlineCertificate,
      sqlCipherEnvelope,
      license: {
        id: result.license.id,
        activatedAtIso: result.license.activatedAtIso,
        expiresAtIso: result.license.expiresAtIso,
        paymentMethod: result.license.paymentMethod,
        transactionRef: result.license.transactionRef,
        payerLabel: result.license.payerLabel,
        devicesUsed: result.license.boundDeviceHashes.length,
        maxDevices: result.license.maxDevices,
        transfersUsed: transferSeq,
        maxTransfers,
      },
    });
  });

  // ---------------------------------------------------------------------------
  // ANDROID APK v1 ANTI-PIRACY ROUTES:
  // Ed25519 Offline License + SQLCipher Keystore Delivery + Play Integrity BASIC + 1 Transfer/Season
  // ---------------------------------------------------------------------------
  app.get('/api/apk/security-config', (_req, res) => {
    res.json(apkAntiPiracy.getPublicConfig());
  });

  app.post('/api/apk/integrity-nonce', verifyMutatingOrigin, (req, res) => {
    const ip = getClientIp(req);
    const limit = apkNonceRateLimiter.check(`apk-nonce:${ip}`);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({
        ok: false,
        error: 'تم تجاوز حد طلبات التحقق مؤقتاً. حاول بعد قليل.',
      });
      return;
    }

    const deviceId = extractDeviceId(req);
    const issued = apkAntiPiracy.issueIntegrityNonce(deviceId);
    if (!issued.ok || !issued.nonce) {
      res.status(400).json({ ok: false, error: issued.error });
      return;
    }
    res.json({
      ok: true,
      nonce: issued.nonce,
      expiresAtIso: issued.expiresAtIso,
      minimumVerdict: 'MEETS_BASIC_INTEGRITY',
      allowNonGmsFallback: true,
    });
  });

  app.post('/api/apk/activate', verifyMutatingOrigin, asyncHandler(async (req, res) => {
    const ip = getClientIp(req);
    const limit = authRateLimiter.check(`apk-activate:${ip}`);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({
        ok: false,
        error: `محاولات كثيرة جداً. انتظر ${Math.ceil(limit.retryAfterSec / 60)} دقيقة ثم حاول مجدداً.`,
      });
      return;
    }

    const code = typeof req.body?.code === 'string' ? req.body.code : '';
    const deviceId = extractDeviceId(req);
    const ua = typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : '';
    const platform = req.body?.platform === 'android_apk' ? 'android_apk' : 'web_pwa';
    const integrityToken =
      typeof req.body?.integrityToken === 'string'
        ? req.body.integrityToken.trim().slice(0, 4096)
        : undefined;
    const integrityNonce =
      typeof req.body?.integrityNonce === 'string'
        ? req.body.integrityNonce.trim().slice(0, 128)
        : undefined;
    const gmsAvailable =
      typeof req.body?.gmsAvailable === 'boolean' ? req.body.gmsAvailable : true;
    const hardwareKeystoreBound =
      typeof req.body?.hardwareKeystoreBound === 'boolean'
        ? req.body.hardwareKeystoreBound
        : false;

    const integrity = await apkAntiPiracy.evaluatePlayIntegrityPolicy({
      integrityToken,
      nonce: integrityNonce,
      deviceId,
      gmsAvailable,
      hardwareKeystoreBound,
      platform,
    });

    if (!integrity.allowed) {
      auditLogger.record({
        eventType: 'apk.integrity.rejected',
        severity: 'warn',
        outcome: 'blocked',
        actorType: 'student',
        actorKey: deviceId || ip,
        requestId: getRequestId(res),
        resourceType: 'apk_license',
        details: {
          reason: integrity.reason ?? 'integrity_failed',
          verdictLevel: integrity.verdictLevel,
          platform,
        },
      });
      res.status(integrity.statusCode).json({
        ok: false,
        reason: integrity.reason ?? 'integrity_failed',
        error: 'فشل فحص سلامة التطبيق (Play Integrity BASIC). تأكد من استعمال النسخة الرسمية.',
      });
      return;
    }

    const result = securityEngine.redeemActivationCode({
      code,
      deviceId,
      userAgent: ua,
    });

    if (!result.ok || !result.token || !result.license) {
      res.status(result.statusCode).json({ ok: false, error: result.error });
      return;
    }

    securityEngine.updateLicenseIntegrityMode(result.license.id, integrity.integrityMode);
    const deviceHash = securityEngine.hashDeviceFingerprint(deviceId, ua);
    const transferSeq = result.license.transfersUsed ?? 0;
    const maxTransfers = result.license.maxTransfers ?? 1;

    const sqlCipherEnvelope = apkAntiPiracy.deriveSqlCipherKeyEnvelope({
      licenseId: result.license.id,
      deviceHash,
      transferSeq,
    });
    const offlineCertificate = apkAntiPiracy.signOfflineLicenseCertificate({
      licenseId: result.license.id,
      maskedCode: result.license.maskedCode,
      deviceHash,
      domains: ['d1', 'd2', 'd3'],
      integrityMode: integrity.integrityMode,
      transferSeq,
      maxTransfers,
      sqlCipherKeyId: sqlCipherEnvelope.keyId,
      expiresAtIso: result.license.expiresAtIso,
    });

    auditLogger.record({
      eventType: 'apk.license.activated',
      severity: 'info',
      outcome: 'success',
      actorType: 'student',
      actorKey: deviceId || ip,
      requestId: getRequestId(res),
      resourceType: 'apk_license',
      resourceId: result.license.id,
      details: {
        integrityMode: integrity.integrityMode,
        verdictLevel: integrity.verdictLevel,
        transferSeq,
      },
    });

    res.json({
      ok: true,
      token: result.token,
      integrityVerdict: integrity.verdictLevel,
      integrityMode: integrity.integrityMode,
      offlineCertificate,
      sqlCipherEnvelope,
      license: {
        id: result.license.id,
        activatedAtIso: result.license.activatedAtIso,
        expiresAtIso: result.license.expiresAtIso,
        paymentMethod: result.license.paymentMethod,
        transactionRef: result.license.transactionRef,
        payerLabel: result.license.payerLabel,
        devicesUsed: result.license.boundDeviceHashes.length,
        maxDevices: result.license.maxDevices,
        transfersUsed: transferSeq,
        maxTransfers,
      },
    });
  }));

  app.post('/api/apk/transfer', verifyMutatingOrigin, asyncHandler(async (req, res) => {
    const ip = getClientIp(req);
    const limit = authRateLimiter.check(`apk-transfer:${ip}`);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({
        ok: false,
        error: `محاولات نقل كثيرة جداً. انتظر ${Math.ceil(limit.retryAfterSec / 60)} دقيقة ثم حاول مجدداً.`,
      });
      return;
    }

    const code = typeof req.body?.code === 'string' ? req.body.code : '';
    const deviceId = extractDeviceId(req);
    const ua = typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : '';
    const platform = req.body?.platform === 'android_apk' ? 'android_apk' : 'web_pwa';
    const integrityToken =
      typeof req.body?.integrityToken === 'string'
        ? req.body.integrityToken.trim().slice(0, 4096)
        : undefined;
    const integrityNonce =
      typeof req.body?.integrityNonce === 'string'
        ? req.body.integrityNonce.trim().slice(0, 128)
        : undefined;
    const gmsAvailable =
      typeof req.body?.gmsAvailable === 'boolean' ? req.body.gmsAvailable : true;
    const hardwareKeystoreBound =
      typeof req.body?.hardwareKeystoreBound === 'boolean'
        ? req.body.hardwareKeystoreBound
        : false;

    const integrity = await apkAntiPiracy.evaluatePlayIntegrityPolicy({
      integrityToken,
      nonce: integrityNonce,
      deviceId,
      gmsAvailable,
      hardwareKeystoreBound,
      platform,
    });

    if (!integrity.allowed) {
      res.status(integrity.statusCode).json({
        ok: false,
        reason: integrity.reason ?? 'integrity_failed',
        error: 'فشل فحص سلامة الجهاز الجديد (Play Integrity BASIC).',
      });
      return;
    }

    const transfer = securityEngine.transferLicenseToNewDevice({
      code,
      targetDeviceId: deviceId,
      userAgent: ua,
      integrityMode: integrity.integrityMode,
    });

    if (!transfer.ok || !transfer.token || !transfer.license || !transfer.deviceHash) {
      auditLogger.record({
        eventType: 'apk.license.transfer_rejected',
        severity: 'warn',
        outcome: 'denied',
        actorType: 'student',
        actorKey: deviceId || ip,
        requestId: getRequestId(res),
        resourceType: 'apk_license',
        details: { reason: transfer.reason ?? 'transfer_failed', statusCode: transfer.statusCode },
      });
      res.status(transfer.statusCode).json({
        ok: false,
        reason: transfer.reason,
        error: transfer.error,
      });
      return;
    }

    const transferSeq = transfer.license.transfersUsed ?? 1;
    const maxTransfers = transfer.license.maxTransfers ?? 1;
    const sqlCipherEnvelope = apkAntiPiracy.deriveSqlCipherKeyEnvelope({
      licenseId: transfer.license.id,
      deviceHash: transfer.deviceHash,
      transferSeq,
    });
    const offlineCertificate = apkAntiPiracy.signOfflineLicenseCertificate({
      licenseId: transfer.license.id,
      maskedCode: transfer.license.maskedCode,
      deviceHash: transfer.deviceHash,
      domains: ['d1', 'd2', 'd3'],
      integrityMode: integrity.integrityMode,
      transferSeq,
      maxTransfers,
      sqlCipherKeyId: sqlCipherEnvelope.keyId,
      expiresAtIso: transfer.license.expiresAtIso,
    });

    auditLogger.record({
      eventType: 'apk.license.transferred',
      severity: 'info',
      outcome: 'success',
      actorType: 'student',
      actorKey: deviceId || ip,
      requestId: getRequestId(res),
      resourceType: 'apk_license',
      resourceId: transfer.license.id,
      details: {
        transfersUsed: transferSeq,
        maxTransfers,
        revokedDeviceCount: transfer.revokedDeviceCount ?? 1,
        integrityMode: integrity.integrityMode,
      },
    });

    res.json({
      ok: true,
      token: transfer.token,
      integrityVerdict: integrity.verdictLevel,
      integrityMode: integrity.integrityMode,
      revokedDeviceCount: transfer.revokedDeviceCount ?? 1,
      offlineCertificate,
      sqlCipherEnvelope,
      license: {
        id: transfer.license.id,
        activatedAtIso: transfer.license.activatedAtIso,
        expiresAtIso: transfer.license.expiresAtIso,
        paymentMethod: transfer.license.paymentMethod,
        transactionRef: transfer.license.transactionRef,
        payerLabel: transfer.license.payerLabel,
        devicesUsed: transfer.license.boundDeviceHashes.length,
        maxDevices: transfer.license.maxDevices,
        transfersUsed: transferSeq,
        maxTransfers,
      },
    });
  }));

  app.get('/api/premium/chapters/:chapterId', (req, res) => {
    const ip = getClientIp(req);
    const limit = entitlementValidateLimiter.check(`chapter:${ip}`);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({
        authorized: false,
        reason: 'rate_limited',
        error: 'تم تجاوز حد طلبات التحقق مؤقتاً. حاول بعد قليل.',
      });
      return;
    }

    const chapterId = typeof req.params.chapterId === 'string' ? req.params.chapterId : '';
    const token = extractBearerToken(req);
    const deviceId = extractDeviceId(req);
    const ua = typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : '';

    const verdict = securityEngine.verifyChapterAccess({
      chapterId,
      token,
      deviceId,
      userAgent: ua,
    });

    if (!verdict.authorized) {
      res.status(verdict.statusCode).json({
        authorized: false,
        domainId: verdict.domainId,
        reason: verdict.reason,
        error: 'هذا المجال محمي — يتطلب اشتراكاً مفعّلاً وموثّقاً من الخادم.',
      });
      return;
    }

    res.json({
      authorized: true,
      domainId: verdict.domainId,
      expiresAtIso: verdict.expiresAtIso ?? null,
      licenseSeal: verdict.licenseSeal ?? null,
    });
  });

  // 3-Layer Content Architecture: Cached Layer 1 Premium Core Pack (< 1 MB)
  let cachedLayer1Pack: {
    buffer: Buffer;
    gzipBytes: number;
    sha256Hex: string;
    totalPlates: number;
    estimatedPlatesBytes: number;
    totalAudioClips: number;
  } | null = null;

  const getLayer1PackArtifact = () => {
    if (!cachedLayer1Pack) {
      const json = serializeLayer1PremiumCorePack();
      const buffer = Buffer.from(json, 'utf8');
      const gzipBytes = gzipSync(buffer).byteLength;
      const sha256Hex = createHash('sha256').update(buffer).digest('hex');
      const platesCatalog = buildLayer2UnitPlatesCatalog();
      const audioCatalog = buildLayer3AudioPacksCatalog();
      cachedLayer1Pack = {
        buffer,
        gzipBytes,
        sha256Hex,
        totalPlates: platesCatalog.reduce((sum, u) => sum + u.plateCount, 0),
        estimatedPlatesBytes: platesCatalog.reduce(
          (sum, u) => sum + u.estimatedBytes,
          0,
        ),
        totalAudioClips: audioCatalog.reduce((sum, p) => sum + p.clipCount, 0),
      };
    }
    return cachedLayer1Pack;
  };

  app.get('/api/packs/manifest', (req, res) => {
    const ip = getClientIp(req);
    const limit = entitlementValidateLimiter.check(`manifest:${ip}`);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({
        error: 'تم تجاوز حد طلبات الفهرس مؤقتاً. حاول بعد قليل.',
      });
      return;
    }

    const artifact = getLayer1PackArtifact();
    res.setHeader('Cache-Control', 'no-cache');
    res.json({
      packVersion: LAYER1_PACK_VERSION,
      freeChapterIds: [...FREE_CORE_CHAPTER_IDS],
      premiumChapterIds: [...PREMIUM_CORE_CHAPTER_IDS],
      layer1: {
        rawBytes: artifact.buffer.byteLength,
        gzipBytes: artifact.gzipBytes,
        sha256Hex: artifact.sha256Hex,
        chapterCount: PREMIUM_CORE_CHAPTER_IDS.length,
        supportsRangeResume: true,
        endpoint: '/api/packs/premium-core',
      },
      layer2: {
        totalPlates: artifact.totalPlates,
        estimatedTotalBytes: artifact.estimatedPlatesBytes,
      },
      layer3: {
        totalClips: artifact.totalAudioClips,
        totalBytes: OFFLINE_TTS_PACK_STATS.totalBytes,
        downloadedAtActivation: false,
      },
    });
  });

  app.get('/api/packs/premium-core', (req, res) => {
    const ip = getClientIp(req);
    const limit = entitlementValidateLimiter.check(`pack:${ip}`);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({
        error: 'تم تجاوز حد طلبات تحميل الحزمة مؤقتاً. حاول بعد قليل.',
      });
      return;
    }

    const token = extractBearerToken(req);
    const deviceId = extractDeviceId(req);
    const ua =
      typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : '';

    // Enforce server-verified active subscription before streaming any premium payload
    const verdict = securityEngine.verifyChapterAccess({
      chapterId: 'u4',
      token,
      deviceId,
      userAgent: ua,
    });
    if (!verdict.authorized) {
      res.status(verdict.statusCode).json({
        authorized: false,
        reason: verdict.reason,
        error: 'الحزمة الأساسية المتميزة (و4–و11) تتطلب اشتراكاً مفعّلاً وموثّقاً.',
      });
      return;
    }

    const artifact = getLayer1PackArtifact();
    const totalBytes = artifact.buffer.byteLength;
    const etag = `"${artifact.sha256Hex.slice(0, 24)}"`;
    const ifRange =
      typeof req.headers['if-range'] === 'string' ? req.headers['if-range'].trim() : '';
    const ignoreRangeDueToEtagMismatch = Boolean(ifRange && ifRange !== etag);
    const rangeResult = ignoreRangeDueToEtagMismatch
      ? ({ status: 'none' } as const)
      : parseSingleByteRange(req.headers.range, totalBytes);

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('ETag', etag);
    res.setHeader('X-Kunz-Pack-Version', LAYER1_PACK_VERSION);
    res.setHeader('X-Kunz-Pack-Sha256', artifact.sha256Hex);
    res.setHeader('Cache-Control', 'private, no-store');

    if (rangeResult.status === 'unsatisfiable') {
      res.setHeader('Content-Range', `bytes */${totalBytes}`);
      res.status(416).end();
      return;
    }

    if (rangeResult.status === 'valid') {
      const { start, end, length } = rangeResult.range;
      res.setHeader('Content-Range', `bytes ${start}-${end}/${totalBytes}`);
      res.setHeader('Content-Length', String(length));
      res.status(206).send(artifact.buffer.subarray(start, end + 1));
      return;
    }

    res.setHeader('Content-Length', String(totalBytes));
    res.status(200).send(artifact.buffer);
  });

  // Modular Premium Lesson Packs (u4..u11, < 1 MB each) with chunked HTTP Range (206 Partial Content)
  interface CachedPremiumLessonPackArtifact {
    buffer: Buffer;
    gzipBytes: number;
    sha256Hex: string;
    etag: string;
  }
  const cachedPremiumLessonPacks = new Map<
    PremiumLessonPackId,
    CachedPremiumLessonPackArtifact
  >();

  const getPremiumLessonPackArtifact = (
    packId: PremiumLessonPackId,
  ): CachedPremiumLessonPackArtifact => {
    const existing = cachedPremiumLessonPacks.get(packId);
    if (existing) return existing;
    const json = serializePremiumLessonPackPayload(packId);
    const buffer = Buffer.from(json, 'utf8');
    const gzipBytes = gzipSync(buffer).byteLength;
    const sha256Hex = createHash('sha256').update(buffer).digest('hex');
    const artifact: CachedPremiumLessonPackArtifact = {
      buffer,
      gzipBytes,
      sha256Hex,
      etag: `"${sha256Hex.slice(0, 24)}"`,
    };
    cachedPremiumLessonPacks.set(packId, artifact);
    return artifact;
  };

  app.get('/api/packs/lessons/manifest', (req, res) => {
    const ip = getClientIp(req);
    const limit = entitlementValidateLimiter.check(`lesson-manifest:${ip}`);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({
        error: 'تم تجاوز حد طلبات فهرس الدروس البريميوم مؤقتاً. حاول بعد قليل.',
      });
      return;
    }

    const packs = PREMIUM_LESSON_PACK_DESCRIPTORS.map((desc) => {
      const artifact = getPremiumLessonPackArtifact(desc.id);
      return {
        id: desc.id,
        order: desc.order,
        domainId: desc.domainId,
        codeAr: desc.codeAr,
        titleAr: desc.titleAr,
        subtitleAr: desc.subtitleAr,
        chapterIds: [...desc.chapterIds],
        chapterCount: desc.chapterIds.length,
        rawBytes: artifact.buffer.byteLength,
        gzipBytes: artifact.gzipBytes,
        sha256Hex: artifact.sha256Hex,
        supportsRangeResume: true,
        recommendedChunkBytes: PREMIUM_LESSON_CHUNK_BYTES,
        endpoint: desc.endpoint,
      };
    });

    res.setHeader('Cache-Control', 'no-cache');
    res.json({
      packVersion: LAYER1_PACK_VERSION,
      maxPackBytes: PREMIUM_LESSON_PACK_MAX_BYTES,
      packs,
    });
  });

  app.get('/api/packs/lessons/:packId', (req, res) => {
    const ip = getClientIp(req);
    const limit = entitlementValidateLimiter.check(`lesson-pack:${ip}`);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({
        error: 'تم تجاوز حد طلبات تحميل حزم الدروس مؤقتاً. حاول بعد قليل.',
      });
      return;
    }

    const rawPackId = typeof req.params.packId === 'string' ? req.params.packId : '';
    if (!isValidPremiumLessonPackId(rawPackId)) {
      res.status(404).json({ error: 'حزمة الدروس البريميوم المطلوبة غير موجودة.' });
      return;
    }

    const desc = getPremiumLessonPackDescriptor(rawPackId);
    const token = extractBearerToken(req);
    const deviceId = extractDeviceId(req);
    const ua =
      typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : '';
    const verdict = securityEngine.verifyChapterAccess({
      chapterId: desc.chapterIds[0] ?? 'u4',
      token,
      deviceId,
      userAgent: ua,
    });
    if (!verdict.authorized) {
      res.status(verdict.statusCode).json({
        authorized: false,
        reason: verdict.reason,
        error: 'حزمة الدروس البريميوم محمية وتتطلب اشتراكاً مفعّلاً وموثّقاً على هذا الجهاز.',
      });
      return;
    }

    const artifact = getPremiumLessonPackArtifact(desc.id);
    const totalBytes = artifact.buffer.byteLength;
    const ifRange =
      typeof req.headers['if-range'] === 'string' ? req.headers['if-range'].trim() : '';
    const ignoreRangeDueToEtagMismatch = Boolean(ifRange && ifRange !== artifact.etag);
    const rangeResult = ignoreRangeDueToEtagMismatch
      ? ({ status: 'none' } as const)
      : parseSingleByteRange(req.headers.range, totalBytes);

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('ETag', artifact.etag);
    res.setHeader('X-Kunz-Pack-Version', LAYER1_PACK_VERSION);
    res.setHeader('X-Kunz-Pack-Sha256', artifact.sha256Hex);
    res.setHeader('Cache-Control', 'private, no-store');

    if (rangeResult.status === 'unsatisfiable') {
      res.setHeader('Content-Range', `bytes */${totalBytes}`);
      res.status(416).end();
      return;
    }

    if (rangeResult.status === 'valid') {
      const { start, end, length } = rangeResult.range;
      res.setHeader('Content-Range', `bytes ${start}-${end}/${totalBytes}`);
      res.setHeader('Content-Length', String(length));
      res.status(206).send(artifact.buffer.subarray(start, end + 1));
      return;
    }

    res.setHeader('Content-Length', String(totalBytes));
    res.status(200).send(artifact.buffer);
  });

  // Modular Methodology Units (< 1 MB each) with HTTP Range (206 Partial Content) resumable downloads
  interface CachedMethodologyUnitArtifact {
    buffer: Buffer;
    gzipBytes: number;
    sha256Hex: string;
    etag: string;
  }
  const cachedMethodologyUnits = new Map<
    MethodologyUnitId,
    CachedMethodologyUnitArtifact
  >();

  const getMethodologyUnitArtifact = (
    unitId: MethodologyUnitId,
  ): CachedMethodologyUnitArtifact => {
    const existing = cachedMethodologyUnits.get(unitId);
    if (existing) return existing;
    const json = serializeMethodologyUnitPayload(unitId);
    const buffer = Buffer.from(json, 'utf8');
    const gzipBytes = gzipSync(buffer).byteLength;
    const sha256Hex = createHash('sha256').update(buffer).digest('hex');
    const artifact: CachedMethodologyUnitArtifact = {
      buffer,
      gzipBytes,
      sha256Hex,
      etag: `"${sha256Hex.slice(0, 24)}"`,
    };
    cachedMethodologyUnits.set(unitId, artifact);
    return artifact;
  };

  app.get('/api/packs/methodology/manifest', (req, res) => {
    const ip = getClientIp(req);
    const limit = entitlementValidateLimiter.check(`methodo-manifest:${ip}`);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({
        error: 'تم تجاوز حد طلبات فهرس المنهجية مؤقتاً. حاول بعد قليل.',
      });
      return;
    }

    const units = METHODOLOGY_UNIT_DESCRIPTORS.map((desc) => {
      const artifact = getMethodologyUnitArtifact(desc.id);
      return {
        id: desc.id,
        order: desc.order,
        titleAr: desc.titleAr,
        subtitleAr: desc.subtitleAr,
        isFreeTier: desc.isFreeTier,
        itemCount: desc.itemCount,
        rawBytes: artifact.buffer.byteLength,
        gzipBytes: artifact.gzipBytes,
        sha256Hex: artifact.sha256Hex,
        supportsRangeResume: true,
        recommendedChunkBytes: DEFAULT_RANGE_CHUNK_BYTES,
        endpoint: desc.endpoint,
      };
    });

    res.setHeader('Cache-Control', 'no-cache');
    res.json({
      packVersion: LAYER1_PACK_VERSION,
      maxUnitBytes: 1_048_576,
      units,
    });
  });

  app.get('/api/packs/methodology/:unitId', (req, res) => {
    const ip = getClientIp(req);
    const limit = entitlementValidateLimiter.check(`methodo-unit:${ip}`);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({
        error: 'تم تجاوز حد طلبات تحميل وحدات المنهجية مؤقتاً. حاول بعد قليل.',
      });
      return;
    }

    const rawUnitId = typeof req.params.unitId === 'string' ? req.params.unitId : '';
    if (!isValidMethodologyUnitId(rawUnitId)) {
      res.status(404).json({ error: 'الوحدة المنهجية المطلوبة غير موجودة.' });
      return;
    }

    const desc = getMethodologyUnitDescriptor(rawUnitId);
    if (!desc.isFreeTier) {
      const token = extractBearerToken(req);
      const deviceId = extractDeviceId(req);
      const ua =
        typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : '';
      const verdict = securityEngine.verifyChapterAccess({
        chapterId: 'u4',
        token,
        deviceId,
        userAgent: ua,
      });
      if (!verdict.authorized) {
        res.status(verdict.statusCode).json({
          authorized: false,
          reason: verdict.reason,
          error: 'هذه الوحدة المنهجية محمية وتتطلب اشتراكاً مفعّلاً وموثّقاً.',
        });
        return;
      }
    }

    const artifact = getMethodologyUnitArtifact(desc.id);
    const totalBytes = artifact.buffer.byteLength;
    const ifRange =
      typeof req.headers['if-range'] === 'string' ? req.headers['if-range'].trim() : '';
    const ignoreRangeDueToEtagMismatch = Boolean(ifRange && ifRange !== artifact.etag);
    const rangeResult = ignoreRangeDueToEtagMismatch
      ? ({ status: 'none' } as const)
      : parseSingleByteRange(req.headers.range, totalBytes);

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('ETag', artifact.etag);
    res.setHeader('X-Kunz-Pack-Version', LAYER1_PACK_VERSION);
    res.setHeader('X-Kunz-Pack-Sha256', artifact.sha256Hex);
    res.setHeader('Cache-Control', 'private, no-store');

    if (rangeResult.status === 'unsatisfiable') {
      res.setHeader('Content-Range', `bytes */${totalBytes}`);
      res.status(416).end();
      return;
    }

    if (rangeResult.status === 'valid') {
      const { start, end, length } = rangeResult.range;
      res.setHeader('Content-Range', `bytes ${start}-${end}/${totalBytes}`);
      res.setHeader('Content-Length', String(length));
      res.status(206).send(artifact.buffer.subarray(start, end + 1));
      return;
    }

    res.setHeader('Content-Length', String(totalBytes));
    res.status(200).send(artifact.buffer);
  });

  // Payment receipt verification queue (NEVER auto-unlocks Domains 2 & 3 on client!)
  app.post('/api/payments/submit', verifyMutatingOrigin, (req, res) => {
    const ip = getClientIp(req);
    const limit = paymentSubmitLimiter.check(`pay:${ip}`);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({
        error: 'تم إرسال عدة طلبات دفع مؤخراً. يرجى الانتظار قليلاً قبل إرسال طلب جديد.',
      });
      return;
    }

    const method = req.body?.method as ServerPaymentMethodId;
    if (method !== 'baridimob' && method !== 'edahabia' && method !== 'ccp') {
      res.status(400).json({ error: 'وسيلة الدفع غير صالحة.' });
      return;
    }

    // Reject requests attempting to send full card numbers, CVV/CVC, PINs, or expiry dates
    if (
      hasForbiddenCardOrCvvFields(req.body) ||
      hasForbiddenCardOrCvvFields(req.body?.fields)
    ) {
      auditLogger.record({
        eventType: 'payment.submission.forbidden_card_blocked',
        severity: 'critical',
        outcome: 'blocked',
        actorType: 'student',
        actorKey: extractDeviceId(req) || ip,
        requestId: getRequestId(res),
        resourceType: 'payment',
        details: { method, trigger: 'forbidden_fields' },
      });
      throw new AppHttpError(
        400,
        'يُمنع إرسال رقم البطاقة الكامل أو رمز الأمان (CVV) أو تاريخ الصلاحية. أدخل مرجع الوصل وآخر 4 أرقام فقط.',
        'FORBIDDEN_CARD_DATA',
      );
    }

    const sanitized = sanitizePaymentFieldsForProcessing(method, req.body?.fields);
    if (sanitized.hadForbiddenCardFields) {
      auditLogger.record({
        eventType: 'payment.submission.forbidden_card_blocked',
        severity: 'critical',
        outcome: 'blocked',
        actorType: 'student',
        actorKey: extractDeviceId(req) || ip,
        requestId: getRequestId(res),
        resourceType: 'payment',
        details: { method, trigger: 'embedded_pan_or_cvv' },
      });
      throw new AppHttpError(
        400,
        'تم اكتشاف رقم بطاقة كامل أو رمز CVV داخل بيانات الطلب. لأمانك لا يُقبل إلا مرجع الوصل وآخر 4 أرقام.',
        'FORBIDDEN_CARD_DATA',
      );
    }

    const fields = sanitized.fields;
    const validation = validatePaymentInput(method, fields);
    if (!validation.valid) {
      res.status(400).json({
        error: 'بيانات وصل الدفع غير مكتملة أو غير صحيحة.',
        fieldErrors: validation.errors,
      });
      return;
    }

    // Immediately mask sensitive Edahabia / CCP / BaridiMob details before persistence
    const payerLabel = buildMaskedPayerLabel(method, fields);
    const receiptSummary = buildSafeReceiptSummary(method, fields);
    const deviceId = extractDeviceId(req);
    const ua = typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : '';

    const submitted = securityEngine.submitPaymentVerificationRequest({
      method,
      payerLabel,
      receiptSummary,
      deviceId,
      userAgent: ua,
    });

    if (!submitted.ok) {
      res.status(400).json({ error: submitted.error });
      return;
    }

    auditLogger.record({
      eventType: 'payment.submission.received',
      severity: 'info',
      outcome: 'success',
      actorType: 'student',
      actorKey: deviceId || ip,
      requestId: getRequestId(res),
      resourceType: 'payment',
      resourceId: submitted.requestId,
      details: { method, status: submitted.status },
    });

    res.status(201).json({
      ok: true,
      status: submitted.status,
      requestId: submitted.requestId,
      claimSecret: submitted.claimSecret,
      payerLabel,
    });
  });

  app.post('/api/payments/status', verifyMutatingOrigin, (req, res) => {
    const ip = getClientIp(req);
    const limit = paymentStatusLimiter.check(`pay-status:${ip}`);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({
        error: 'تم تجاوز حد فحص حالة الدفع مؤقتاً. يرجى المحاولة بعد قليل.',
      });
      return;
    }

    const requestId = typeof req.body?.requestId === 'string' ? req.body.requestId : '';
    const claimSecret = typeof req.body?.claimSecret === 'string' ? req.body.claimSecret : '';
    const deviceId = extractDeviceId(req);
    const ua = typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : '';

    const result = securityEngine.checkAndClaimPaymentRequest({
      requestId,
      claimSecret,
      deviceId,
      userAgent: ua,
    });

    if (!result.ok) {
      res.status(result.statusCode).json({ error: result.error });
      return;
    }

    if (result.paymentStatus === 'approved' && result.license && result.token) {
      auditLogger.record({
        eventType: 'subscription.claim.activated',
        severity: 'info',
        outcome: 'success',
        actorType: 'student',
        actorKey: deviceId || ip,
        requestId: getRequestId(res),
        resourceType: 'license',
        resourceId: result.license.id,
        details: {
          paymentMethod: result.license.paymentMethod,
          paymentRequestId: requestId,
        },
      });
    }

    res.json({
      ok: true,
      paymentStatus: result.paymentStatus,
      rejectionReason: result.rejectionReason ?? null,
      token: result.token ?? null,
      license: result.license
        ? {
            id: result.license.id,
            activatedAtIso: result.license.activatedAtIso,
            expiresAtIso: result.license.expiresAtIso,
            paymentMethod: result.license.paymentMethod,
            transactionRef: result.license.transactionRef,
            payerLabel: result.license.payerLabel,
            devicesUsed: result.license.boundDeviceHashes.length,
            maxDevices: result.license.maxDevices,
          }
        : null,
    });
  });

  // ---------------------------------------------------------------------------
  // ADMIN PANEL ROUTES (Activation Code Issuance, Receipt Approval, Revocation)
  // ---------------------------------------------------------------------------
  app.get('/api/admin/bootstrap-status', (req, res) => {
    const ip = getClientIp(req);
    const limit = adminReadLimiter.check(`admin-bootstrap:${ip}`);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({ error: 'تم تجاوز حد الطلبات مؤقتاً.' });
      return;
    }
    res.json(securityEngine.getAdminBootstrapStatus());
  });

  app.post('/api/admin/claim', verifyMutatingOrigin, asyncHandler(async (req, res) => {
    const ip = getClientIp(req);
    const limit = authRateLimiter.check(`admin-claim:${ip}`);
    if (!limit.allowed) {
      auditLogger.record({
        eventType: 'admin.passcode.claim_rejected',
        severity: 'warn',
        outcome: 'blocked',
        actorType: 'anonymous',
        actorKey: ip,
        requestId: getRequestId(res),
        resourceType: 'admin_passcode',
        details: { retryAfterSec: limit.retryAfterSec },
      });
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({ error: 'محاولات كثيرة جداً. يرجى الانتظار قليلاً.' });
      return;
    }
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    const result = await securityEngine.claimFirstRunAdminPasscodeAsync(passcode);
    if (!result.ok) {
      auditLogger.record({
        eventType: 'admin.passcode.claim_rejected',
        severity: 'warn',
        outcome: 'denied',
        actorType: 'anonymous',
        actorKey: ip,
        requestId: getRequestId(res),
        resourceType: 'admin_passcode',
      });
      res.status(409).json({ error: result.error });
      return;
    }
    auditLogger.record({
      eventType: 'admin.passcode.claimed',
      severity: 'info',
      outcome: 'success',
      actorType: 'admin',
      actorKey: ip,
      requestId: getRequestId(res),
      resourceType: 'admin_passcode',
    });
    res.status(201).json({ ok: true, token: result.token });
  }));

  app.post('/api/admin/passcode', verifyMutatingOrigin, requireAdminAuth, asyncHandler(async (req, res) => {
    const ip = getClientIp(req);
    const limit = authRateLimiter.check(`admin-passcode:${ip}`);
    if (!limit.allowed) {
      auditLogger.record({
        eventType: 'admin.passcode.change_rejected',
        severity: 'warn',
        outcome: 'blocked',
        actorType: 'admin',
        actorKey: ip,
        requestId: getRequestId(res),
        resourceType: 'admin_passcode',
        details: { retryAfterSec: limit.retryAfterSec },
      });
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({ error: 'محاولات كثيرة جداً. يرجى الانتظار قليلاً.' });
      return;
    }
    const currentPasscode =
      typeof req.body?.currentPasscode === 'string' ? req.body.currentPasscode : '';
    const newPasscode =
      typeof req.body?.newPasscode === 'string' ? req.body.newPasscode : '';
    const result = await securityEngine.changeAdminPasscodeAsync(currentPasscode, newPasscode);
    if (!result.ok) {
      auditLogger.record({
        eventType: 'admin.passcode.change_rejected',
        severity: 'warn',
        outcome: result.statusCode === 401 ? 'denied' : 'failure',
        actorType: 'admin',
        actorKey: ip,
        requestId: getRequestId(res),
        resourceType: 'admin_passcode',
        details: { statusCode: result.statusCode },
      });
      res.status(result.statusCode).json({ error: result.error });
      return;
    }
    auditLogger.record({
      eventType: 'admin.passcode.changed',
      severity: 'info',
      outcome: 'success',
      actorType: 'admin',
      actorKey: ip,
      requestId: getRequestId(res),
      resourceType: 'admin_passcode',
    });
    res.json({ ok: true, token: result.token });
  }));

  app.post('/api/admin/login', verifyMutatingOrigin, asyncHandler(async (req, res) => {
    const ip = getClientIp(req);
    const limit = authRateLimiter.check(`admin-login:${ip}`);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      auditLogger.record({
        eventType: 'admin.auth.rate_limited',
        severity: 'warn',
        outcome: 'blocked',
        actorType: 'anonymous',
        actorKey: ip,
        requestId: getRequestId(res),
        resourceType: 'admin_session',
        details: { retryAfterSec: limit.retryAfterSec },
      });
      res.status(429).json({
        error: `تم قفل تسجيل الدخول مؤقتاً للحماية من التخمين. انتظر ${Math.ceil(limit.retryAfterSec / 60)} دقيقة.`,
      });
      return;
    }
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    const result = await securityEngine.authenticateAdminAsync(passcode);
    if (!result.ok) {
      auditLogger.record({
        eventType: 'admin.auth.failed',
        severity: 'warn',
        outcome: 'failure',
        actorType: 'anonymous',
        actorKey: ip,
        requestId: getRequestId(res),
        resourceType: 'admin_session',
      });
      res.status(401).json({ error: result.error });
      return;
    }
    auditLogger.record({
      eventType: 'admin.auth.succeeded',
      severity: 'info',
      outcome: 'success',
      actorType: 'admin',
      actorKey: ip,
      requestId: getRequestId(res),
      resourceType: 'admin_session',
    });
    res.json({ ok: true, token: result.token });
  }));

  app.get('/api/admin/dashboard', requireAdminAuth, (_req, res) => {
    res.json(securityEngine.getAdminDashboardSnapshot());
  });

  app.post('/api/admin/codes/generate', verifyMutatingOrigin, requireAdminAuth, (req, res) => {
    const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 200) : '';
    const payerLabel =
      typeof req.body?.payerLabel === 'string'
        ? req.body.payerLabel.trim().slice(0, 80) || 'كود تفعيل رسمي'
        : 'كود تفعيل رسمي';
    const rawMaxDevices = req.body?.maxDevices;
    const maxDevices =
      typeof rawMaxDevices === 'number' && Number.isFinite(rawMaxDevices) ? rawMaxDevices : 2;
    const { license, plainCode } = securityEngine.generateOfficialActivationCode({
      note,
      payerLabel,
      maxDevices,
    });
    auditLogger.record({
      eventType: 'subscription.code.generated',
      severity: 'info',
      outcome: 'success',
      actorType: 'admin',
      actorKey: getClientIp(req),
      requestId: getRequestId(res),
      resourceType: 'license',
      resourceId: license.id,
      details: { maxDevices: license.maxDevices },
    });
    res.status(201).json({ ok: true, plainCode, licenseId: license.id });
  });

  app.post(
    '/api/admin/payments/:id/approve',
    verifyMutatingOrigin,
    requireAdminAuth,
    (req, res) => {
      const result = securityEngine.approvePaymentRequest(req.params.id);
      if (!result.ok) {
        res.status(400).json({ error: result.error });
        return;
      }
      auditLogger.record({
        eventType: 'payment.request.approved',
        severity: 'info',
        outcome: 'success',
        actorType: 'admin',
        actorKey: getClientIp(req),
        requestId: getRequestId(res),
        resourceType: 'payment',
        resourceId: req.params.id,
        details: { licenseId: result.license?.id ?? null },
      });
      res.json({ ok: true, plainCode: result.plainCode, licenseId: result.license?.id });
    },
  );

  app.post(
    '/api/admin/payments/:id/reject',
    verifyMutatingOrigin,
    requireAdminAuth,
    (req, res) => {
      const reason =
        typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 200) : '';
      const result = securityEngine.rejectPaymentRequest(req.params.id, reason);
      if (!result.ok) {
        res.status(400).json({ error: result.error });
        return;
      }
      auditLogger.record({
        eventType: 'payment.request.rejected',
        severity: 'info',
        outcome: 'success',
        actorType: 'admin',
        actorKey: getClientIp(req),
        requestId: getRequestId(res),
        resourceType: 'payment',
        resourceId: req.params.id,
      });
      res.json({ ok: true });
    },
  );

  app.post(
    '/api/admin/licenses/:id/revoke',
    verifyMutatingOrigin,
    requireAdminAuth,
    (req, res) => {
      const result = securityEngine.revokeLicense(req.params.id);
      if (!result.ok) {
        res.status(404).json({ error: result.error });
        return;
      }
      auditLogger.record({
        eventType: 'subscription.license.revoked',
        severity: 'warn',
        outcome: 'success',
        actorType: 'admin',
        actorKey: getClientIp(req),
        requestId: getRequestId(res),
        resourceType: 'license',
        resourceId: req.params.id,
      });
      res.json({ ok: true });
    },
  );

  app.post('/api/tts', verifyMutatingOrigin, asyncHandler(async (req, res) => {
    const ttsLimit = aiApiLimiter.check(`tts:${getClientIp(req)}`);
    if (!ttsLimit.allowed) {
      res.setHeader('Retry-After', String(ttsLimit.retryAfterSec));
      res.status(429).json({ error: 'تم بلوغ الحد المؤقت لطلبات القراءة الصوتية.' });
      return;
    }
    const rawText = typeof req.body?.text === 'string' ? req.body.text : '';
    const persona = getCapitaineVoicePersona('pirate_cool');
    const cleaned = sanitizeTextForArabicTts(rawText);
    if (!cleaned) {
      res.status(400).json({ error: 'النص المطلوب قراءته فارغ.' });
      return;
    }

    const cacheKey = `${persona.id}::${cleaned}`;
    const cached = getTtsCache(cacheKey);
    if (cached) {
      res.setHeader('Content-Type', cached.contentType);
      res.setHeader('Cache-Control', 'private, max-age=3600');
      res.send(cached.buffer);
      return;
    }

    // 1. Primary unified voice: Algerian young male neural Arabic voice (ar-DZ-IsmaelNeural)
    // Matches all 555 embedded offline MP3 clips; guarded by circuit-breaker against datacenter blocks.
    if (Date.now() >= msEdgeCircuitOpenUntil) {
      try {
        const mp3Buffer = await synthesizeArabicNeuralFallback(cleaned);
        msEdgeConsecutiveFailures = 0;
        storeTtsCache(cacheKey, { buffer: mp3Buffer, contentType: 'audio/mpeg' });
        res.setHeader('Content-Type', 'audio/mpeg');
        res.setHeader('Cache-Control', 'private, max-age=3600');
        res.send(mp3Buffer);
        return;
      } catch (neuralErr) {
        msEdgeConsecutiveFailures += 1;
        if (msEdgeConsecutiveFailures >= MSEDGE_FAILURE_THRESHOLD) {
          msEdgeCircuitOpenUntil = Date.now() + MSEDGE_COOLDOWN_MS;
          logSecurityEvent('warn', 'tts_neural_circuit_opened', {
            failures: msEdgeConsecutiveFailures,
            cooldownSec: Math.round(MSEDGE_COOLDOWN_MS / 1000),
          });
        } else {
          logSecurityEvent('warn', 'tts_neural_fallback_failed', {
            failures: msEdgeConsecutiveFailures,
            reason: neuralErr instanceof Error ? neuralErr.message.slice(0, 120) : 'unknown',
          });
        }
        // Fall through to Gemini TTS backup if neural socket is temporarily unreachable
      }
    }

    // 2. Secondary backup: Gemini TTS when available
    const ai = getGeminiClient();
    const canTryGemini = Boolean(ai) && Date.now() >= geminiTtsCooldownUntil;

    if (ai && canTryGemini) {
      try {
        const synthesizeWithModel = async (model: string) =>
          ai.models.generateContent({
            model,
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: cleaned,
                    speechMetadata: {
                      style: persona.ttsStylePrompt,
                    },
                  },
                ],
              },
            ],
            config: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: persona.prebuiltVoiceName },
                },
              },
            },
          });

        let response;
        try {
          response = await synthesizeWithModel(GEMINI_TTS_PRIMARY_MODEL);
        } catch (primaryErr) {
          const primaryStatus = (primaryErr as { status?: number })?.status;
          if (
            primaryStatus === 429 ||
            primaryStatus === 404 ||
            primaryStatus === 500 ||
            primaryStatus === 503
          ) {
            response = await synthesizeWithModel(GEMINI_TTS_FALLBACK_MODEL);
          } else {
            throw primaryErr;
          }
        }

        const part = response.candidates?.[0]?.content?.parts?.[0];
        const base64Audio = part?.inlineData?.data;
        if (base64Audio) {
          const wavBuffer = ensureWavBuffer(Buffer.from(base64Audio, 'base64'), 24000);
          storeTtsCache(cacheKey, { buffer: wavBuffer, contentType: 'audio/wav' });
          res.setHeader('Content-Type', 'audio/wav');
          res.setHeader('Cache-Control', 'private, max-age=3600');
          res.send(wavBuffer);
          return;
        }
      } catch (geminiErr) {
        const apiErr = geminiErr as { status?: number; message?: string };
        const status = typeof apiErr?.status === 'number' ? apiErr.status : 502;
        const message = geminiErr instanceof Error ? geminiErr.message : '';
        if (status === 429) {
          geminiTtsCooldownUntil = Date.now() + parseRetryDelayMs(message);
        }
        logSecurityEvent('warn', 'tts_gemini_backup_failed', { status });
      }
    }

    res.status(503).json({
      error: 'تعذّر توليد الصوت العربي الآن، حاول مرة أخرى.',
    });
  }));

  // ---------------------------------------------------------------------------
  // BAC SVT 2013–2026 Methodological Predictions — Live Google Search Grounding
  // ---------------------------------------------------------------------------
  interface CachedBacPredictionResult {
    summary: string;
    sources: Array<{ title: string; uri: string }>;
    searchQueries: string[];
    searchedAtIso: string;
    expiresAt: number;
  }
  const MAX_PREDICTION_CACHE = 60;
  const PREDICTION_CACHE_TTL_MS = 30 * 60 * 1000;
  const predictionSearchCache = new Map<string, CachedBacPredictionResult>();

  app.post('/api/bac-predictions/search', verifyMutatingOrigin, asyncHandler(async (req, res) => {
    const searchLimit = aiApiLimiter.check(`pred:${getClientIp(req)}`);
    if (!searchLimit.allowed) {
      res.setHeader('Retry-After', String(searchLimit.retryAfterSec));
      res.status(429).json({
        error: 'تم بلوغ الحد المؤقت لطلبات البحث المباشر. يمكنك التصفح داخل الأرشيف المدمج أدناه.',
      });
      return;
    }
    const rawQuery = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
    const rawDomain = typeof req.body?.domainAr === 'string' ? req.body.domainAr.trim() : '';
    const rawExercise =
      typeof req.body?.exerciseAr === 'string' ? req.body.exerciseAr.trim() : '';

    if (!rawQuery || rawQuery.length < 2) {
      res.status(400).json({
        error: 'يرجى إدخال كلمة مفتاحية أو موضوع للبحث في بكالوريات 2013–2026.',
      });
      return;
    }

    const safeQuery = rawQuery.slice(0, 220);
    const safeDomain = rawDomain.slice(0, 80);
    const safeExercise = rawExercise.slice(0, 60);
    const cacheKey = `${safeQuery.toLowerCase()}::${safeDomain}::${safeExercise}`;

    const now = Date.now();
    const cached = predictionSearchCache.get(cacheKey);
    if (cached) {
      if (now < cached.expiresAt) {
        res.json({
          summary: cached.summary,
          sources: cached.sources,
          searchQueries: cached.searchQueries,
          searchedAtIso: cached.searchedAtIso,
          cached: true,
        });
        return;
      }
      predictionSearchCache.delete(cacheKey);
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'خدمة البحث المباشر عبر الويب غير مفعّلة حالياً (مفتاح الخدمة غير متوفر). يمكنك تصفح والبحث الفوري في أرشيف توقعات 2013–2026 أدناه.',
      });
      return;
    }

    const scopeParts = [
      safeDomain ? `المجال: ${safeDomain}` : '',
      safeExercise ? `نمط التمرين: ${safeExercise}` : '',
    ].filter(Boolean);

    const prompt = [
      `ابحث وقدّم ملخصاً منهجياً مركزاً لأهم الأسئلة المنهجية التي تكررت في بكالوريا الجزائر علوم الطبيعة والحياة (شعبة علوم تجريبية) بين 2013 و 2026 حول: «${safeQuery}».`,
      scopeParts.length > 0 ? `نطاق التصفية: ${scopeParts.join(' · ')}.` : '',
      'ركّز على صيغ التعليمات المتكررة، الدورات التي وردت فيها، خطوات الإجابة النموذجية، الفخاخ المنهجية، وزاوية التوقع المرجّحة.',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const response = await ai.models.generateContent({
        model: GEMINI_SEARCH_MODEL,
        contents: prompt,
        config: {
          systemInstruction:
            'أنت أستاذ مفتش خبير في منهجية علوم الطبيعة والحياة للبكالوريا الجزائرية (3 ثانوي علوم تجريبية). ' +
            'استخدم أداة بحث Google للتحقق من المواضيع الرسمية لبكالوريات 2013–2026 وتقديم ملخص منهجي عربي واضح ودقيق ومختصر (لا يتجاوز 260 كلمة). ' +
            'نظّم إجابتك حصراً في 4 عناوين واضحة تبدأ بـ **العنوان**:\n' +
            '1) **الأسئلة المنهجية المتكررة (2013–2026)**: اذكر أبرز أنماط التعليمات وسنوات الدورات.\n' +
            '2) **منهجية الإجابة النموذجية للتنقيط**: 3 خطوات عملية (استغلال الوثائق، الربط، الاستنتاج).\n' +
            '3) **الفخ القاتل وكيف تتفاداه**: الخطأ الأكثر تسبباً في ضياع النقاط.\n' +
            '4) **زاوية التوقّع المقترحة للبكالوريا**: الفكرة أو الوضع التجريبي المرجّح التركيز عليه.\n' +
            'تجنّب ذكر أسماء كتب تجارية أو مؤلفين خاصين.',
          tools: [{ googleSearch: {} }],
        },
      });

      const summary = (response.text ?? '').trim();
      if (!summary) {
        res.status(502).json({
          error: 'لم يُرجع البحث المباشر ملخصاً واضحاً. حاول صياغة سؤال أدق.',
        });
        return;
      }

      const groundingMeta = response.candidates?.[0]?.groundingMetadata;
      const rawChunks = groundingMeta?.groundingChunks ?? [];
      const seenUris = new Set<string>();
      const sources: Array<{ title: string; uri: string }> = [];
      for (const chunk of rawChunks) {
        const uri = chunk?.web?.uri?.trim();
        const title = chunk?.web?.title?.trim();
        if (uri && /^https?:\/\//i.test(uri) && !seenUris.has(uri)) {
          try {
            const parsedUrl = new URL(uri);
            seenUris.add(uri);
            sources.push({
              uri,
              title: title || parsedUrl.hostname,
            });
          } catch {
            // Skip malformed grounding URLs without aborting the response
          }
        }
      }

      const searchQueries = Array.isArray(groundingMeta?.webSearchQueries)
        ? groundingMeta.webSearchQueries
            .filter((q): q is string => typeof q === 'string' && q.trim().length > 0)
            .slice(0, 5)
        : [];

      const searchedAtIso = new Date().toISOString();
      const storeNow = Date.now();
      for (const [k, entry] of predictionSearchCache) {
        if (storeNow >= entry.expiresAt) {
          predictionSearchCache.delete(k);
        }
      }
      if (predictionSearchCache.size >= MAX_PREDICTION_CACHE) {
        const oldest = predictionSearchCache.keys().next().value;
        if (oldest) predictionSearchCache.delete(oldest);
      }
      predictionSearchCache.set(cacheKey, {
        summary,
        sources,
        searchQueries,
        searchedAtIso,
        expiresAt: Date.now() + PREDICTION_CACHE_TTL_MS,
      });

      res.json({
        summary,
        sources,
        searchQueries,
        searchedAtIso,
        cached: false,
      });
    } catch (err) {
      const apiErr = err as { status?: number; message?: string };
      const status = typeof apiErr?.status === 'number' ? apiErr.status : 502;
      if (status === 429) {
        res.status(429).json({
          error:
            'تم بلوغ الحد المؤقت لطلبات البحث المباشر. يمكنك الاستمرار في البحث الفوري داخل الأرشيف أدناه أو المحاولة بعد قليل.',
        });
        return;
      }
      if (status === 401 || status === 403) {
        res.status(status).json({
          error:
            'تعذّر التحقق من صلاحية مفتاح البحث المباشر. تحقق من إعدادات المفتاح في Settings > Secrets.',
        });
        return;
      }
      logSecurityEvent('warn', 'bac_predictions_search_failed', { status });
      res.status(502).json({
        error: 'تعذّر الاتصال بخدمة البحث المباشر الآن. يمكنك استخدام نتائج الأرشيف المدمج أدناه.',
      });
    }
  }));

  // Never serve SPA index.html for unknown /api/* endpoints (unified JSON error response)
  app.all('/api/*', apiNotFoundHandler);

  // Centralized global error handler: unifies JSON error responses, suppresses stack traces
  // in production, and logs sensitive errors exclusively via console.error with PII redaction.
  app.use(createErrorHandler({ isProd: IS_PROD }));

  const httpServer = http.createServer(app);

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, 'dist');
    const STATIC_ASSET_EXT_RE =
      /\.(?:png|jpe?g|webp|svg|ico|woff2?|mp3|wav|ogg|json|js|mjs|css|map|webmanifest)$/i;
    app.use('/audio', express.static(path.join(distDir, 'audio'), { maxAge: '7d' }));
    app.use('/audio', (_req, res) => {
      res.status(404).end();
    });
    app.use(express.static(distDir));
    // Never return SPA index.html (200 OK) for missing static assets, which would
    // poison Service Worker caches with HTML under image/font/JSON keys.
    app.get('*', (req, res) => {
      if (
        req.path.startsWith('/assets/') ||
        req.path.startsWith('/icons/') ||
        req.path.startsWith('/fonts/') ||
        req.path.startsWith('/tutor/') ||
        req.path.startsWith('/src/assets/') ||
        STATIC_ASSET_EXT_RE.test(req.path)
      ) {
        res.status(404).end();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    app.use('/audio', express.static(path.resolve(__dirname, 'public', 'audio')));
    app.use('/audio', (_req, res) => {
      res.status(404).end();
    });
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: !hmrDisabled,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`[server] Kunz El Ouloum listening on http://0.0.0.0:${PORT}`);
    if (IS_PROD && securityEngine.isSigningKeyEphemeral()) {
      logSecurityEvent('warn', 'ephemeral_signing_key_in_production', {
        hint: 'Set SUBSCRIPTION_SIGNING_SECRET to preserve sessions across restarts',
      });
    }
  });

  const handleShutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    auditLogger.record({
      eventType: 'system.server.shutdown',
      severity: 'info',
      outcome: 'success',
      actorType: 'system',
      resourceType: 'server',
      details: { signal },
    });
    const forceTimer = setTimeout(() => {
      logSecurityEvent('warn', 'server_shutdown_forced', { signal });
      process.exit(0);
    }, 10_000);
    forceTimer.unref();
    httpServer.close(() => {
      clearTimeout(forceTimer);
      process.exit(0);
    });
  };
  process.on('SIGTERM', () => handleShutdown('SIGTERM'));
  process.on('SIGINT', () => handleShutdown('SIGINT'));
}

registerProcessErrorHandlers();

startServer().catch((err) => {
  console.error('[server] Fatal startup error:', err instanceof Error ? err.message : 'Unknown');
  process.exit(1);
});
