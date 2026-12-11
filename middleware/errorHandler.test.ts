// middleware/errorHandler.test.ts
// Unit & Express HTTP integration tests verifying:
// 1. Centralized global error handler catches sync, async, JSON-parse, payload-limit, and 404 API errors.
// 2. Unified JSON error response shape (`ok: false, error, code, statusCode, requestId, timestamp`).
// 3. Zero stack-trace / internal-path leakage in production (`isProd: true`).
// 4. Sensitive errors logged exclusively via console.error with strict redaction of cards, CVV, CCP, tokens, and PII.
// 5. Edahabia & CCP masking in subscriptionEngine + ServerSecurityEngine guarantees zero full PAN/CVV in local JSON files.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import express from 'express';
import {
  AppHttpError,
  apiNotFoundHandler,
  asyncHandler,
  attachRequestId,
  createErrorHandler,
  redactSensitiveForLog,
  sanitizeTextForLog,
} from './errorHandler';
import {
  buildMaskedPayerLabel,
  buildSafeReceiptSummary,
  createDemoPaymentFields,
  hasForbiddenCardOrCvvFields,
  sanitizeAndMaskPaymentText,
  sanitizePaymentFieldsForProcessing,
  validatePaymentInput,
} from '../src/lib/subscriptionEngine';
import { ServerSecurityEngine } from '../server/securityEngine';

async function startTestApp(isProd: boolean) {
  const errorLogs: string[] = [];
  const app = express();
  app.use(attachRequestId);
  app.use(express.json({ limit: '1kb' }));

  app.get('/api/boom-sync', () => {
    throw new Error(
      'DB crash for student@example.com card 6280 5412 8890 4321 cvv: 739 CCP 12345678/42 Bearer secret_tok_999888777 at /app/applet/server.ts:42',
    );
  });

  app.get(
    '/api/boom-async',
    asyncHandler(async () => {
      await Promise.resolve();
      throw new Error('Async failure with phone 0550123456 and key AIzaSyAbCdEfGhIjKlMnOpQrStUvWxYz123');
    }),
  );

  app.post('/api/forbidden-card', () => {
    throw new AppHttpError(
      400,
      'يُمنع إرسال رقم البطاقة الكامل أو رمز CVV.',
      'FORBIDDEN_CARD_DATA',
    );
  });

  app.post('/api/echo-json', (req, res) => {
    res.json({ ok: true, size: JSON.stringify(req.body).length });
  });

  app.all('/api/*', apiNotFoundHandler);
  app.use(
    createErrorHandler({
      isProd,
      logError: (line) => errorLogs.push(line),
    }),
  );

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  return {
    baseUrl,
    errorLogs,
    close: () => new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve()))),
  };
}

test('global error handler unifies JSON responses, hides stack traces in production, and logs redacted sensitive errors', async () => {
  const prod = await startTestApp(true);
  try {
    // 1. Synchronous internal exception -> unified 500 JSON, ZERO stack trace, ZERO raw message or PII leaked
    const syncRes = await fetch(`${prod.baseUrl}/api/boom-sync?token=super_secret_query_token`);
    assert.equal(syncRes.status, 500);
    const syncBody = (await syncRes.json()) as Record<string, unknown>;
    assert.equal(syncBody.ok, false);
    assert.equal(syncBody.code, 'INTERNAL_SERVER_ERROR');
    assert.equal(syncBody.statusCode, 500);
    assert.equal(typeof syncBody.requestId, 'string');
    assert.equal(typeof syncBody.timestamp, 'string');
    assert.equal('stack' in syncBody, false, 'Production error response must NEVER include stack trace');

    const serializedResponse = JSON.stringify(syncBody);
    assert.equal(serializedResponse.includes('6280'), false);
    assert.equal(serializedResponse.includes('739'), false);
    assert.equal(serializedResponse.includes('12345678'), false);
    assert.equal(serializedResponse.includes('/app/applet/'), false);
    assert.equal(serializedResponse.includes('student@example.com'), false);

    // Server-side console.error log MUST exist and MUST redact all user PII/card/CVV/CCP/tokens/query
    assert.equal(prod.errorLogs.length, 1);
    const logged = prod.errorLogs[0];
    assert.equal(logged.includes('6280 5412 8890'), false);
    assert.equal(logged.includes('739'), false);
    assert.equal(logged.includes('12345678/42'), false);
    assert.equal(logged.includes('student@example.com'), false);
    assert.equal(logged.includes('secret_tok_999888777'), false);
    assert.equal(logged.includes('super_secret_query_token'), false);
    assert.ok(logged.includes('•••• •••• •••• 4321'));
    assert.ok(logged.includes('[REDACTED]'));
    assert.ok(logged.includes('CCP ••••5678 / ••'));

    // 2. Async rejected promise caught via asyncHandler -> unified 500 JSON + redacted log
    const asyncRes = await fetch(`${prod.baseUrl}/api/boom-async`);
    assert.equal(asyncRes.status, 500);
    const asyncBody = (await asyncRes.json()) as Record<string, unknown>;
    assert.equal(asyncBody.ok, false);
    assert.equal(asyncBody.code, 'INTERNAL_SERVER_ERROR');
    assert.equal('stack' in asyncBody, false);
    assert.equal(prod.errorLogs.length, 2);
    assert.equal(prod.errorLogs[1].includes('0550123456'), false);
    assert.equal(prod.errorLogs[1].includes('AIzaSyAbCdEfGhIjKlMnOpQrStUvWxYz123'), false);

    // 3. Malformed JSON -> unified 400 INVALID_JSON
    const badJsonRes = await fetch(`${prod.baseUrl}/api/echo-json`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"broken": ',
    });
    assert.equal(badJsonRes.status, 400);
    const badJsonBody = (await badJsonRes.json()) as Record<string, unknown>;
    assert.equal(badJsonBody.ok, false);
    assert.equal(badJsonBody.code, 'INVALID_JSON');
    assert.equal(badJsonBody.statusCode, 400);

    // 4. Oversized payload -> unified 413 PAYLOAD_TOO_LARGE
    const largeRes = await fetch(`${prod.baseUrl}/api/echo-json`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filler: 'A'.repeat(2048) }),
    });
    assert.equal(largeRes.status, 413);
    const largeBody = (await largeRes.json()) as Record<string, unknown>;
    assert.equal(largeBody.ok, false);
    assert.equal(largeBody.code, 'PAYLOAD_TOO_LARGE');

    // 5. Unknown /api/* route -> unified 404 API_ROUTE_NOT_FOUND
    const notFoundRes = await fetch(`${prod.baseUrl}/api/does-not-exist`);
    assert.equal(notFoundRes.status, 404);
    const notFoundBody = (await notFoundRes.json()) as Record<string, unknown>;
    assert.equal(notFoundBody.ok, false);
    assert.equal(notFoundBody.code, 'API_ROUTE_NOT_FOUND');
    assert.equal(notFoundBody.statusCode, 404);

    // 6. Operational AppHttpError -> safe message and code preserved
    const appErrRes = await fetch(`${prod.baseUrl}/api/forbidden-card`, { method: 'POST' });
    assert.equal(appErrRes.status, 400);
    const appErrBody = (await appErrRes.json()) as Record<string, unknown>;
    assert.equal(appErrBody.ok, false);
    assert.equal(appErrBody.code, 'FORBIDDEN_CARD_DATA');
  } finally {
    await prod.close();
  }
});

test('non-production error handler includes redacted diagnostics stack while redactSensitiveForLog scrubs nested secrets', async () => {
  const dev = await startTestApp(false);
  try {
    const res = await fetch(`${dev.baseUrl}/api/boom-sync`);
    assert.equal(res.status, 500);
    const body = (await res.json()) as Record<string, unknown>;
    assert.equal(body.ok, false);
    assert.equal(typeof body.stack, 'string');
    // Even in development, stack must not echo raw PAN or CVV
    assert.equal(String(body.stack).includes('6280 5412 8890'), false);
    assert.equal(String(body.stack).includes('739'), false);
  } finally {
    await dev.close();
  }

  const redacted = redactSensitiveForLog({
    authorization: 'Bearer abcdef1234567890',
    cvv: '842',
    cardNumber: '6280541288904321',
    ccpAccount: '12345678',
    ccpKey: '42',
    nested: {
      note: 'Edahabia 6280-5412-8890-4321 CVV 842',
    },
  }) as Record<string, unknown>;

  assert.equal(redacted.authorization, '[REDACTED]');
  assert.equal(redacted.cvv, '[REDACTED]');
  assert.equal(redacted.cardNumber, '[REDACTED]');
  assert.equal(redacted.ccpAccount, '[REDACTED]');
  assert.equal(redacted.ccpKey, '[REDACTED]');
  assert.equal(
    JSON.stringify(redacted).includes('6280') || JSON.stringify(redacted).includes('842'),
    false,
  );
  assert.equal(sanitizeTextForLog('RIP 00799999001234567890').includes('0079999900123456'), false);
});

test('Edahabia and CCP masking blocks full card numbers & CVV and guarantees zero raw secrets in local JSON storage', () => {
  // 1. Forbidden card & CVV field detection
  assert.equal(
    hasForbiddenCardOrCvvFields({ cardNumber: '6280541288904321', cvv: '739' }),
    true,
  );
  assert.equal(hasForbiddenCardOrCvvFields({ edahabiaLast4: '4321' }), false);

  // 2. Sanitization flags & truncates pasted full Edahabia PAN and scrubs CVV
  const dirtyEdahabia = sanitizePaymentFieldsForProcessing('edahabia', {
    edahabiaLast4: '6280 5412 8890 4321',
    edahabiaReceiptRef: 'EDH-2026-449102 CVV: 739',
    edahabiaHolderName: 'أمين بن علي',
    cvv: '739',
  });
  assert.equal(dirtyEdahabia.hadForbiddenCardFields, true);
  assert.equal(dirtyEdahabia.fields.edahabiaLast4, '4321');
  assert.equal(dirtyEdahabia.fields.edahabiaReceiptRef.includes('739'), false);

  // 3. Validation explicitly rejects embedded PAN or CVV in Edahabia & CCP fields
  const badEdahabiaVal = validatePaymentInput('edahabia', {
    ...createDemoPaymentFields('edahabia'),
    edahabiaReceiptRef: '6280 5412 8890 4321 cvv 912',
  });
  assert.equal(badEdahabiaVal.valid, false);
  assert.ok(badEdahabiaVal.errors.edahabiaReceiptRef);

  const badCcpVal = validatePaymentInput('ccp', {
    ...createDemoPaymentFields('ccp'),
    ccpReceiptRef: 'DZ-2026 CVV 555',
  });
  assert.equal(badCcpVal.valid, false);
  assert.ok(badCcpVal.errors.ccpReceiptRef);

  // 4. Masking output for CCP also scrubs full CCP account if repeated inside receipt ref
  const ccpFields = {
    ...createDemoPaymentFields('ccp'),
    ccpAccount: '12345678',
    ccpKey: '42',
    ccpReceiptRef: 'REF-12345678-OK',
  };
  const ccpLabel = buildMaskedPayerLabel('ccp', ccpFields);
  const ccpSummary = buildSafeReceiptSummary('ccp', ccpFields);
  assert.equal(ccpLabel, 'CCP ••••5678 / ••');
  assert.equal(ccpSummary.includes('12345678'), false);
  assert.equal(ccpSummary.includes('••••5678'), true);

  // 5. Defense-in-depth: ServerSecurityEngine local JSON store NEVER persists raw PAN, CVV, RIP, or CCP+key
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kunz-mask-store-'));
  const storePath = path.join(tempDir, 'licenses.json');
  try {
    const engine = new ServerSecurityEngine({
      signingSecret: 'test-masking-secret-entropy-0123456789abcdef',
      storeFilePath: storePath,
    });

    const edhReq = engine.submitPaymentVerificationRequest({
      method: 'edahabia',
      payerLabel: '6280 5412 8890 4321',
      receiptSummary: 'وصل الذهبية: EDH-2026-449102 CVV 739',
      deviceId: 'student-dev-mask-001',
    });
    assert.equal(edhReq.ok, true);

    const ccpReq = engine.submitPaymentVerificationRequest({
      method: 'ccp',
      payerLabel: 'CCP 12345678 / 42',
      receiptSummary: 'وصل CCP: 12345678 clé 42',
      deviceId: 'student-dev-mask-002',
    });
    assert.equal(ccpReq.ok, true);

    const rawDiskJson = fs.readFileSync(storePath, 'utf8');
    assert.equal(rawDiskJson.includes('6280 5412 8890'), false);
    assert.equal(rawDiskJson.includes('739'), false);
    assert.equal(rawDiskJson.includes('12345678'), false);
    assert.ok(rawDiskJson.includes('•••• •••• •••• 4321'));
    assert.ok(rawDiskJson.includes('CCP ••••5678 / ••'));

    const snapshot = engine.getAdminDashboardSnapshot();
    const snapshotJson = JSON.stringify(snapshot);
    assert.equal(snapshotJson.includes('6280 5412 8890'), false);
    assert.equal(snapshotJson.includes('739'), false);
    assert.equal(snapshotJson.includes('12345678'), false);

    const arabicMasked = sanitizeAndMaskPaymentText('6280 5412 8890 4321 رمز الأمان 864');
    assert.equal(arabicMasked.includes('864'), false);
    assert.equal(arabicMasked.includes('6280 5412 8890'), false);
    assert.equal(arabicMasked.includes('•••• •••• •••• 4321'), true);
    assert.equal(arabicMasked.includes('[محجوب]'), true);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
