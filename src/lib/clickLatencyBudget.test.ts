// src/lib/clickLatencyBudget.test.ts
// Unit tests verifying the strict < 3s (3000ms) click-response SLA across all
// network, TTS, worker, chunked download, and route-prefetch helpers.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  INTERACTIVE_AUDIO_ASSET_TIMEOUT_MS,
  INTERACTIVE_CHUNK_TIMEOUT_MS,
  INTERACTIVE_NETWORK_TIMEOUT_MS,
  INTERACTIVE_RETRY_DELAY_MS,
  INTERACTIVE_TTS_TIMEOUT_MS,
  INTERACTIVE_WORKER_TIMEOUT_MS,
  MAX_USER_CLICK_BUDGET_MS,
  createChunkPrefetcher,
  createDeadlineBudget,
  fetchWithInteractiveTimeout,
} from './clickLatencyBudget';
import { SPLASH_DURATION_MS, SPLASH_EXIT_MS } from './splashConfig';

describe('Strict < 3s click latency SLA constants', () => {
  it('keeps every interactive timeout strictly below 3000ms with UI render headroom', () => {
    assert.equal(MAX_USER_CLICK_BUDGET_MS, 3000);
    assert.ok(INTERACTIVE_NETWORK_TIMEOUT_MS < MAX_USER_CLICK_BUDGET_MS);
    assert.ok(INTERACTIVE_TTS_TIMEOUT_MS < MAX_USER_CLICK_BUDGET_MS);
    assert.ok(INTERACTIVE_AUDIO_ASSET_TIMEOUT_MS < MAX_USER_CLICK_BUDGET_MS);
    assert.ok(INTERACTIVE_WORKER_TIMEOUT_MS < 1500);
    assert.ok(INTERACTIVE_CHUNK_TIMEOUT_MS < MAX_USER_CLICK_BUDGET_MS);
    assert.ok(INTERACTIVE_RETRY_DELAY_MS <= 250);
    assert.ok(SPLASH_DURATION_MS + SPLASH_EXIT_MS < MAX_USER_CLICK_BUDGET_MS);
  });
});

describe('createDeadlineBudget', () => {
  it('tracks cumulative elapsed time and expires cleanly before 3s', () => {
    let fakeNow = 10_000;
    const budget = createDeadlineBudget(2400, () => fakeNow);

    assert.equal(budget.remainingMs(), 2400);
    assert.equal(budget.isExpired(), false);

    fakeNow += 1100;
    assert.equal(budget.remainingMs(), 1300);
    assert.equal(budget.isExpired(), false);

    fakeNow += 1400;
    assert.equal(budget.remainingMs(), 0);
    assert.equal(budget.isExpired(), true);
  });

  it('clamps oversized requested budgets strictly below 3000ms', () => {
    const budget = createDeadlineBudget(15_000, () => 0);
    assert.ok(budget.budgetMs < MAX_USER_CLICK_BUDGET_MS);
  });
});

describe('fetchWithInteractiveTimeout', () => {
  it('aborts a hung request within the configured interactive timeout', async () => {
    const start = Date.now();
    const hangingFetch: typeof fetch = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'));
        });
      });

    await assert.rejects(
      () =>
        fetchWithInteractiveTimeout(
          '/api/slow-endpoint',
          {},
          { timeoutMs: 120, fetchImpl: hangingFetch },
        ),
      (err: unknown) => err instanceof DOMException && err.name === 'AbortError',
    );

    const elapsed = Date.now() - start;
    assert.ok(elapsed < 1000, `Expected fast abort (<1000ms), got ${elapsed}ms`);
  });

  it('propagates caller AbortSignal immediately', async () => {
    const caller = new AbortController();
    const hangingFetch: typeof fetch = (_input, init) =>
      new Promise((_resolve, reject) => {
        if (init?.signal?.aborted) {
          reject(new DOMException('Aborted', 'AbortError'));
          return;
        }
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'));
        });
      });

    caller.abort();
    await assert.rejects(
      () =>
        fetchWithInteractiveTimeout(
          '/api/cancelled',
          { signal: caller.signal },
          { timeoutMs: 2400, fetchImpl: hangingFetch },
        ),
      (err: unknown) => err instanceof DOMException && err.name === 'AbortError',
    );
  });
});

describe('createChunkPrefetcher', () => {
  it('deduplicates repeated prefetches and allows retry after transient error', async () => {
    let callsA = 0;
    let callsB = 0;
    let shouldFailB = true;

    const prefetcher = createChunkPrefetcher({
      a: async () => {
        callsA += 1;
      },
      b: async () => {
        callsB += 1;
        if (shouldFailB) throw new Error('offline');
      },
    });

    await Promise.all([prefetcher.prefetch('a'), prefetcher.prefetch('a')]);
    assert.equal(callsA, 1);
    assert.equal(prefetcher.hasPrefetched('a'), true);

    await prefetcher.prefetch('b');
    assert.equal(callsB, 1);
    assert.equal(prefetcher.hasPrefetched('b'), false);

    shouldFailB = false;
    await prefetcher.prefetch('b');
    assert.equal(callsB, 2);
    assert.equal(prefetcher.hasPrefetched('b'), true);
  });

  it('skips idle prefetching when saveData is enabled', async () => {
    let calls = 0;
    const prefetcher = createChunkPrefetcher({
      lessons: async () => {
        calls += 1;
      },
    });

    const cancel = prefetcher.scheduleIdlePrefetch(['lessons'], {
      delayMs: 5,
      saveData: true,
    });
    await new Promise((r) => setTimeout(r, 30));
    cancel();
    assert.equal(calls, 0);
  });
});
