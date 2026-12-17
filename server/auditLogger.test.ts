import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createAuditLogger, type AuditSystemLogSink } from './auditLogger';
import { ServerSecurityEngine } from './securityEngine';

function createCapturingSink() {
  const info: string[] = [];
  const warn: string[] = [];
  const error: string[] = [];
  const sink: AuditSystemLogSink = {
    info: (line) => info.push(line),
    warn: (line) => warn.push(line),
    error: (line) => error.push(line),
  };
  return { sink, info, warn, error };
}

test('AuditLoggerService tracks subscription activations & passcode changes to system logs and 0600 hash-chained storage', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kunz-audit-test-'));
  const secret = 'audit-test-hmac-secret-with-high-entropy-0123456789';
  const captured = createCapturingSink();

  try {
    const logger = createAuditLogger({
      storeDir: tempDir,
      hmacSecret: secret,
      systemLogSink: captured.sink,
    });

    const e1 = logger.record({
      eventType: 'subscription.activation.succeeded',
      outcome: 'success',
      actorType: 'student',
      actorKey: 'student-device-001',
      requestId: 'req_sub001',
      resourceType: 'license',
      resourceId: 'lic_abc123',
      details: { paymentMethod: 'baridimob', devicesUsed: 1, maxDevices: 2 },
    });

    const e2 = logger.record({
      eventType: 'admin.passcode.changed',
      outcome: 'success',
      actorType: 'admin',
      actorKey: '198.51.100.42',
      requestId: 'req_pwd002',
      resourceType: 'admin_passcode',
    });

    const e3 = logger.record({
      eventType: 'payment.submission.forbidden_card_blocked',
      severity: 'critical',
      outcome: 'blocked',
      actorType: 'student',
      actorKey: 'student-device-001',
      requestId: 'req_blk003',
      resourceType: 'payment',
      details: { method: 'edahabia' },
    });

    // System log routing by severity
    assert.equal(captured.info.length, 2);
    assert.equal(captured.warn.length, 0);
    assert.equal(captured.error.length, 1);

    // Correlation pseudonym is deterministic & non-reversible
    assert.ok(e1.actorIdHash?.startsWith('act_'));
    assert.equal(e1.actorIdHash, e3.actorIdHash);
    assert.notEqual(e1.actorIdHash, e2.actorIdHash);
    assert.equal(e2.prevHash, e1.integrityHash);
    assert.equal(e3.prevHash, e2.integrityHash);

    // File permissions (owner-only 0600 on POSIX; Windows chmod only models 0o666)
    if (process.platform !== 'win32') {
      const fileMode = fs.statSync(logger.getLogFilePath()).mode & 0o777;
      assert.equal(fileMode, 0o600);
    }

    // Chain integrity verification across reload/restart
    const reloaded = createAuditLogger({
      storeDir: tempDir,
      hmacSecret: secret,
      systemLogSink: captured.sink,
    });
    const verifiedBefore = reloaded.verifyIntegrity();
    assert.deepEqual(verifiedBefore, { valid: true, entriesChecked: 3 });

    const e4 = reloaded.record({
      eventType: 'subscription.license.revoked',
      severity: 'warn',
      outcome: 'success',
      actorType: 'admin',
      actorKey: '198.51.100.42',
      resourceType: 'license',
      resourceId: 'lic_abc123',
    });
    assert.equal(e4.sequence, 4);
    assert.equal(e4.prevHash, e3.integrityHash);
    assert.equal(captured.warn.length, 1);
    assert.deepEqual(reloaded.verifyIntegrity(), { valid: true, entriesChecked: 4 });

    // Tampering a single character on disk breaks cryptographic integrity verification
    const rawContent = fs.readFileSync(logger.getLogFilePath(), 'utf8');
    fs.writeFileSync(
      logger.getLogFilePath(),
      rawContent.replace('"devicesUsed":1', '"devicesUsed":9'),
      'utf8',
    );
    const tampered = reloaded.verifyIntegrity();
    assert.equal(tampered.valid, false);
    assert.equal(tampered.firstBrokenLine, 1);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('AuditLoggerService strictly strips all PII, credentials, raw IPs, card numbers, and CRLF injections', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kunz-audit-pii-'));
  const captured = createCapturingSink();

  try {
    const logger = createAuditLogger({
      storeDir: tempDir,
      hmacSecret: 'pii-audit-test-hmac-secret-0123456789abcdef',
      systemLogSink: captured.sink,
    });

    logger.record({
      eventType: 'admin.auth.failed',
      severity: 'warn',
      outcome: 'failure',
      actorType: 'anonymous',
      actorKey: '203.0.113.77',
      requestId: 'req_pii_01',
      resourceType: 'admin_session',
      details: {
        // Forbidden PII / secret keys -> must be dropped completely
        email: 'student.secret@example.dz',
        phone: '0551234567',
        ip: '203.0.113.77',
        passcode: 'SuperSecretPass!2026',
        plainCode: 'KUNZ-ABCD-EFGH-JKLM',
        cardNumber: '6280541288904321',
        cvv: '842',
        payerLabel: 'أمين بن علي',
        deviceId: 'raw-device-identifier-999',
        // Allowed custom key containing embedded PII + CRLF log forging -> must be scrubbed
        diagnostic:
          'Attempt from 203.0.113.77 by user@example.dz phone 0661223344 RIP 00799999001234567890 card 6280 5412 8890 4321 CVV 842 Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig\nFORGED_LINE',
      },
    });

    const forbiddenSubstrings = [
      'student.secret@example.dz',
      'user@example.dz',
      '0551234567',
      '0661223344',
      '203.0.113.77',
      'SuperSecretPass!2026',
      'KUNZ-ABCD-EFGH-JKLM',
      '6280541288904321',
      '6280 5412 8890',
      '842',
      '0079999900123456',
      'أمين بن علي',
      'raw-device-identifier-999',
      'eyJhbGciOiJIUzI1NiJ9',
    ];

    // Parse structured JSONL entries from console output and disk, then inspect only
    // payload fields (details / message) — NOT hex hashes, random eventIds, or timestamps,
    // where a forbidden short substring like "842" can occur by chance (flaky false positive).
    const parseJsonLines = (raw: string): Record<string, unknown>[] =>
      raw
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => JSON.parse(line) as Record<string, unknown>);

    const warnEntries = parseJsonLines(captured.warn.join('\n'));
    const diskEntries = parseJsonLines(fs.readFileSync(logger.getLogFilePath(), 'utf8'));
    assert.equal(warnEntries.length, 1);
    assert.equal(diskEntries.length, 1);

    const collectInspectableStrings = (entry: Record<string, unknown>): string[] => {
      const values: string[] = [];
      const visit = (value: unknown): void => {
        if (typeof value === 'string') {
          values.push(value);
          return;
        }
        if (Array.isArray(value)) {
          value.forEach(visit);
          return;
        }
        if (value && typeof value === 'object') {
          Object.values(value).forEach(visit);
        }
      };
      visit(entry.details);
      if (typeof entry.message === 'string') {
        values.push(entry.message);
      }
      return values;
    };

    const inspectableText = [...warnEntries, ...diskEntries]
      .flatMap(collectInspectableStrings)
      .join('\n')
      .toLowerCase();

    for (const secret of forbiddenSubstrings) {
      assert.equal(
        inspectableText.includes(secret.toLowerCase()),
        false,
        `Audit log leaked forbidden PII/secret substring: ${secret}`,
      );
    }

    const diskDetails = diskEntries[0].details as Record<string, unknown>;
    assert.deepEqual(Object.keys(diskDetails), ['diagnostic']);
    assert.equal(typeof diskDetails.diagnostic, 'string');

    // Verify no injected newline split the JSONL file into extra lines
    const diskLines = fs
      .readFileSync(logger.getLogFilePath(), 'utf8')
      .split('\n')
      .filter(Boolean);
    assert.equal(diskLines.length, 1);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('AuditLoggerService blocks path traversal filenames and rotates oversized files cleanly', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kunz-audit-rot-'));
  const captured = createCapturingSink();

  try {
    assert.throws(() => {
      createAuditLogger({
        storeDir: tempDir,
        fileName: '../escape.jsonl',
        systemLogSink: captured.sink,
      });
    }, /Invalid audit log filename/);

    const logger = createAuditLogger({
      storeDir: tempDir,
      hmacSecret: 'rotation-test-hmac-secret-0123456789abcdef',
      maxFileBytes: 1024,
      maxRotatedFiles: 2,
      systemLogSink: captured.sink,
    });

    for (let i = 0; i < 12; i += 1) {
      logger.record({
        eventType: 'subscription.code.generated',
        outcome: 'success',
        actorType: 'admin',
        actorKey: 'admin-console',
        resourceType: 'license',
        resourceId: `lic_rot_${i}`,
        details: { batchIndex: i },
      });
    }

    assert.equal(fs.existsSync(logger.getLogFilePath()), true);
    assert.equal(fs.existsSync(`${logger.getLogFilePath()}.1`), true);
    assert.equal(logger.verifyIntegrity().valid, true);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('ServerSecurityEngine.changeAdminPasscodeAsync rotates passcode securely via scrypt', async () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kunz-passcode-rot-'));
  const storePath = path.join(tempDir, 'licenses.json');

  try {
    const engine = new ServerSecurityEngine({
      signingSecret: 'passcode-rot-secret-0123456789abcdef',
      storeFilePath: storePath,
      adminEnvPasscode: '',
    });

    const claimed = await engine.claimFirstRunAdminPasscodeAsync('InitialPass!2026');
    assert.equal(claimed.ok, true);

    // Wrong current passcode rejected
    const badCurrent = await engine.changeAdminPasscodeAsync('WrongPass!9999', 'RotatedPass!2027');
    assert.equal(badCurrent.ok, false);
    assert.equal(badCurrent.statusCode, 401);

    // Same passcode rejected
    const samePass = await engine.changeAdminPasscodeAsync('InitialPass!2026', 'InitialPass!2026');
    assert.equal(samePass.ok, false);
    assert.equal(samePass.statusCode, 400);

    // Valid rotation succeeds
    const rotated = await engine.changeAdminPasscodeAsync('InitialPass!2026', 'RotatedPass!2027');
    assert.equal(rotated.ok, true);
    assert.ok(rotated.token);

    // Old passcode fails, new passcode succeeds
    const oldAuth = await engine.authenticateAdminAsync('InitialPass!2026');
    assert.equal(oldAuth.ok, false);
    const newAuth = await engine.authenticateAdminAsync('RotatedPass!2027');
    assert.equal(newAuth.ok, true);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
