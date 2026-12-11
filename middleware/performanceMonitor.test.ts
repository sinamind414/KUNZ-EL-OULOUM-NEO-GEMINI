import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import type { Request, Response } from 'express';
import {
  createPerformanceMonitor,
  isMonitoredApiPath,
  isSensitiveExcludedPath,
  normalizePathForMatch,
  resolveSafeRouteLabel,
  resolveSlowThresholdMs,
  type PerformanceLogEntry,
} from './performanceMonitor.ts';

function createMockReqRes(overrides: {
  method?: string;
  originalUrl?: string;
  path?: string;
  baseUrl?: string;
  routePath?: string;
  statusCode?: number;
  requestId?: string;
}) {
  const req = {
    method: overrides.method ?? 'GET',
    originalUrl: overrides.originalUrl ?? overrides.path ?? '/api/health',
    path: overrides.path ?? '/api/health',
    baseUrl: overrides.baseUrl ?? '',
    route: overrides.routePath ? { path: overrides.routePath } : undefined,
  } as unknown as Request;

  const emitter = new EventEmitter();
  const res = Object.assign(emitter, {
    statusCode: overrides.statusCode ?? 200,
    writableEnded: false,
    locals: overrides.requestId ? { requestId: overrides.requestId } : {},
  }) as unknown as Response & EventEmitter & { writableEnded: boolean };

  return { req, res };
}

test('excludes sensitive routes for compliance including traversal, casing, and encoding bypasses', () => {
  const excludedCases = [
    '/api/admin/login',
    '/api/admin/passcode',
    '/api/admin/dashboard',
    '/api/admin/codes/generate',
    '/api/admin/payments/req_123/approve',
    '/api/payments/submit',
    '/api/payments/status',
    '/api/session/init',
    '/api/session/verify',
    '/api/session/revoke',
    '/api/entitlement/redeem',
    '/api/entitlement/redeem/',
    '/API/ADMIN/PASSCODE',
    '/api//payments///submit',
    '/api/public/../admin/login',
    '/api/./session/verify',
    '/api/%61dmin/login',
    '/api/admin%2fpasscode',
    '/api/admin%252flogin',
    '/api/payments/submit?token=secret123',
    '/api/admin\\login',
    '/api/auth/callback',
    '/api/audit/logs',
    '/api/billing/checkout',
  ];

  for (const candidate of excludedCases) {
    assert.equal(
      isSensitiveExcludedPath(candidate),
      true,
      `Expected sensitive route to be excluded: ${candidate}`,
    );
    assert.equal(
      isMonitoredApiPath(candidate),
      false,
      `Expected sensitive route NOT to be monitored: ${candidate}`,
    );
  }

  // Non-API paths are also ignored by the API performance monitor
  assert.equal(isMonitoredApiPath('/'), false);
  assert.equal(isMonitoredApiPath('/health'), false);
  assert.equal(isMonitoredApiPath('/assets/index.js'), false);
  assert.equal(isMonitoredApiPath('/audio/ch1.mp3'), false);

  // Regular non-sensitive API endpoints ARE monitored
  const monitoredCases = [
    '/api/health',
    '/api/entitlement/status',
    '/api/entitlement/validate',
    '/api/premium/chapters/ch-1',
    '/api/tts',
    '/api/bac-predictions/search',
  ];
  for (const candidate of monitoredCases) {
    assert.equal(
      isMonitoredApiPath(candidate),
      true,
      `Expected non-sensitive API route to be monitored: ${candidate}`,
    );
  }
});

test('logs normal API latency to info sink and flags slow requests to warn sink with route overrides', () => {
  const infoLogs: PerformanceLogEntry[] = [];
  const warnLogs: PerformanceLogEntry[] = [];
  let clockNs = 1_000_000_000n;

  const middleware = createPerformanceMonitor({
    slowThresholdMs: 500,
    routeSlowThresholdsMs: {
      '/api/tts': 2000,
    },
    nowNs: () => clockNs,
    nowDate: () => new Date('2026-11-29T09:00:00.000Z'),
    sink: {
      info: (line) => infoLogs.push(JSON.parse(line) as PerformanceLogEntry),
      warn: (line) => warnLogs.push(JSON.parse(line) as PerformanceLogEntry),
    },
  });

  // 1. Fast request (42.5ms < 500ms) -> info
  {
    const { req, res } = createMockReqRes({
      method: 'GET',
      originalUrl: '/api/premium/chapters/unit-1?debug=1&email=student@example.dz',
      path: '/api/premium/chapters/unit-1',
      routePath: '/api/premium/chapters/:chapterId',
      statusCode: 200,
      requestId: 'req_fast001',
    });

    let nextCalled = false;
    middleware(req, res, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, true);

    clockNs += 42_500_000n; // 42.5ms
    res.writableEnded = true;
    res.emit('finish');
    // Second close event must NOT double-log
    res.emit('close');
  }

  assert.equal(infoLogs.length, 1);
  assert.equal(warnLogs.length, 0);
  assert.deepEqual(infoLogs[0], {
    ts: '2026-11-29T09:00:00.000Z',
    channel: 'API_PERFORMANCE',
    level: 'info',
    event: 'api_request_completed',
    requestId: 'req_fast001',
    method: 'GET',
    route: '/api/premium/chapters/:chapterId',
    statusCode: 200,
    durationMs: 42.5,
    slow: false,
    slowThresholdMs: 500,
    aborted: false,
  });

  // 2. Slow standard API request (715.25ms >= 500ms) -> warn
  {
    const { req, res } = createMockReqRes({
      method: 'POST',
      originalUrl: '/api/entitlement/validate',
      path: '/api/entitlement/validate',
      routePath: '/api/entitlement/validate',
      statusCode: 200,
      requestId: 'req_slow002',
    });

    middleware(req, res, () => {});
    clockNs += 715_250_000n;
    res.writableEnded = true;
    res.emit('finish');
  }

  assert.equal(warnLogs.length, 1);
  assert.equal(warnLogs[0].event, 'api_slow_request');
  assert.equal(warnLogs[0].level, 'warn');
  assert.equal(warnLogs[0].slow, true);
  assert.equal(warnLogs[0].durationMs, 715.25);
  assert.equal(warnLogs[0].slowThresholdMs, 500);
  assert.equal(warnLogs[0].aborted, false);

  // 3. Per-route threshold override: /api/tts at 1200ms (< 2000ms) -> info; at 2450ms -> warn
  {
    const { req, res } = createMockReqRes({
      method: 'POST',
      originalUrl: '/api/tts',
      path: '/api/tts',
      routePath: '/api/tts',
      statusCode: 200,
      requestId: 'req_tts_ok',
    });
    middleware(req, res, () => {});
    clockNs += 1_200_000_000n;
    res.writableEnded = true;
    res.emit('finish');
  }
  assert.equal(infoLogs.length, 2);
  assert.equal(infoLogs[1].route, '/api/tts');
  assert.equal(infoLogs[1].slowThresholdMs, 2000);
  assert.equal(infoLogs[1].slow, false);

  {
    const { req, res } = createMockReqRes({
      method: 'POST',
      originalUrl: '/api/tts',
      path: '/api/tts',
      routePath: '/api/tts',
      statusCode: 504,
      requestId: 'req_tts_slow',
    });
    middleware(req, res, () => {});
    clockNs += 2_450_000_000n;
    // Simulate client disconnect before response ended
    res.writableEnded = false;
    res.emit('close');
  }
  assert.equal(warnLogs.length, 2);
  assert.equal(warnLogs[1].route, '/api/tts');
  assert.equal(warnLogs[1].slow, true);
  assert.equal(warnLogs[1].aborted, true);
  assert.equal(warnLogs[1].statusCode, 504);
});

test('never emits performance logs or attaches listeners on excluded sensitive routes', () => {
  const emitted: string[] = [];
  const middleware = createPerformanceMonitor({
    sink: {
      info: (line) => emitted.push(line),
      warn: (line) => emitted.push(line),
    },
  });

  const sensitiveUrls = [
    '/api/admin/passcode',
    '/api/admin/login',
    '/api/payments/submit',
    '/api/payments/status',
    '/api/session/init',
    '/api/entitlement/redeem',
    '/api/foo/../admin/dashboard',
  ];

  for (const url of sensitiveUrls) {
    const { req, res } = createMockReqRes({
      method: 'POST',
      originalUrl: url,
      path: url,
      requestId: 'req_sensitive',
    });

    let nextCalled = false;
    middleware(req, res, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, true);
    assert.equal(res.listenerCount('finish'), 0);
    assert.equal(res.listenerCount('close'), 0);

    res.writableEnded = true;
    res.emit('finish');
  }

  assert.equal(emitted.length, 0);
});

test('sanitizes unmatched routes, strips query strings, masks opaque IDs, and bounds thresholds', () => {
  assert.equal(
    normalizePathForMatch('/api//foo/../bar/%2e%2e/health/?token=abc#frag'),
    '/api/health',
  );

  const label = resolveSafeRouteLabel({
    baseUrl: '',
    route: undefined,
    originalUrl:
      '/api/unknown/550e8400-e29b-41d4-a716-446655440000/123456789/abcdef0123456789xyz?passcode=Secret123',
    path: '/api/unknown/550e8400-e29b-41d4-a716-446655440000/123456789/abcdef0123456789xyz',
  });
  assert.equal(label, '/api/unknown/:id/:id/:id');
  assert.equal(label.includes('Secret123'), false);

  const crlfLabel = resolveSafeRouteLabel({
    baseUrl: '',
    route: undefined,
    originalUrl: '/api/test%0d%0aFAKE_LOG_LINE/student@example.dz',
    path: '/api/test',
  });
  assert.equal(crlfLabel.includes('\n'), false);
  assert.equal(crlfLabel.includes('\r'), false);
  assert.equal(crlfLabel.includes('student@example.dz'), false);

  // Threshold validation & bounds
  assert.equal(resolveSlowThresholdMs(undefined, undefined), 500);
  assert.equal(resolveSlowThresholdMs(undefined, '750'), 750);
  assert.equal(resolveSlowThresholdMs(undefined, 'not-a-number'), 500);
  assert.equal(resolveSlowThresholdMs(1), 10);
  assert.equal(resolveSlowThresholdMs(999_999), 60_000);
});
