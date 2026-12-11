import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import http from 'node:http';
import { buildHealthSnapshot } from './healthCheck';

test('buildHealthSnapshot returns 200 ready payload with valid heartbeat when healthy', () => {
  const fixedNow = new Date('2026-11-29T09:15:00.000Z');
  const { statusCode, payload } = buildHealthSnapshot({
    storageHealthy: true,
    shuttingDown: false,
    uptimeSeconds: 142.87,
    now: fixedNow,
  });

  assert.equal(statusCode, 200);
  assert.equal(payload.ok, true);
  assert.equal(payload.ready, true);
  assert.equal(payload.status, 'ok');
  assert.equal(payload.storageHealthy, true);
  assert.deepEqual(payload.heartbeat, {
    timestamp: '2026-11-29T09:15:00.000Z',
    uptimeSeconds: 142,
  });
  assert.deepEqual(payload.checks, {
    server: 'ready',
    storage: 'ok',
  });
});

test('buildHealthSnapshot returns 503 degraded when storage check fails and 503 shutting_down on shutdown', () => {
  const degraded = buildHealthSnapshot({
    storageHealthy: false,
    shuttingDown: false,
    uptimeSeconds: -5,
    now: new Date('2026-11-29T09:15:00.000Z'),
  });
  assert.equal(degraded.statusCode, 503);
  assert.equal(degraded.payload.ok, false);
  assert.equal(degraded.payload.ready, false);
  assert.equal(degraded.payload.status, 'degraded');
  assert.equal(degraded.payload.checks.storage, 'degraded');
  assert.equal(degraded.payload.heartbeat.uptimeSeconds, 0);

  const stopping = buildHealthSnapshot({
    storageHealthy: true,
    shuttingDown: true,
    uptimeSeconds: 50,
    now: new Date('2026-11-29T09:15:00.000Z'),
  });
  assert.equal(stopping.statusCode, 503);
  assert.equal(stopping.payload.ok, false);
  assert.equal(stopping.payload.ready, false);
  assert.equal(stopping.payload.status, 'shutting_down');
  assert.equal(stopping.payload.checks.server, 'shutting_down');
});

test('GET /health serves non-cacheable JSON readiness response without leaking internals', async () => {
  const app = express();
  app.get('/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const { statusCode, payload } = buildHealthSnapshot({
      storageHealthy: true,
      shuttingDown: false,
      uptimeSeconds: 12,
    });
    res.status(statusCode).json(payload);
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');

  try {
    const res = await fetch(`http://127.0.0.1:${addr.port}/health`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('cache-control'), 'no-store, no-cache, must-revalidate');
    assert.match(res.headers.get('content-type') ?? '', /application\/json/);

    const bodyText = await res.text();
    const json = JSON.parse(bodyText) as {
      ok: boolean;
      ready: boolean;
      status: string;
      heartbeat: { timestamp: string; uptimeSeconds: number };
      checks: { server: string; storage: string };
    };
    assert.equal(json.ok, true);
    assert.equal(json.ready, true);
    assert.equal(json.status, 'ok');
    assert.equal(typeof json.heartbeat.timestamp, 'string');
    assert.equal(json.heartbeat.uptimeSeconds, 12);
    assert.equal(json.checks.server, 'ready');
    assert.equal(json.checks.storage, 'ok');

    // Verify no internal paths, env vars, or process secrets leak in payload
    assert.equal(bodyText.includes('process'), false);
    assert.equal(bodyText.includes('/app/'), false);
    assert.equal(bodyText.includes('SECRET'), false);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
