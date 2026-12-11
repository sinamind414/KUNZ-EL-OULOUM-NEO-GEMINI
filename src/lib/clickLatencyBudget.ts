// src/lib/clickLatencyBudget.ts
// Single source of truth enforcing the strict < 3-second (3000ms) user-click SLA
// across every interactive network request, TTS playback, Web Worker RPC,
// resumable Range chunk transfer, and lazy route/panel prefetch in Kunz El Ouloum.

/** Hard product SLA: clicking ANY button must show a visible result in < 3 seconds. */
export const MAX_USER_CLICK_BUDGET_MS = 3000;

/** Interactive API/auth/entitlement fetch ceiling (leaves >= 600ms UI render headroom). */
export const INTERACTIVE_NETWORK_TIMEOUT_MS = 2400;

/** Live TTS (/api/tts) ceiling before instant fallback to OS voice or status notice. */
export const INTERACTIVE_TTS_TIMEOUT_MS = 2300;

/** Static MP3/audio asset fetch ceiling before instant fallback. */
export const INTERACTIVE_AUDIO_ASSET_TIMEOUT_MS = 2200;

/** Web Worker RPC ceiling before seamless in-process synchronous fallback. */
export const INTERACTIVE_WORKER_TIMEOUT_MS = 800;

/** Per-chunk HTTP Range fetch ceiling for resumable lesson/methodology downloads. */
export const INTERACTIVE_CHUNK_TIMEOUT_MS = 2400;

/** Bounded retry backoff delay that stays well within the cumulative < 2.5s budget. */
export const INTERACTIVE_RETRY_DELAY_MS = 180;

export interface DeadlineBudget {
  readonly startedAtMs: number;
  readonly budgetMs: number;
  remainingMs: (nowMs?: number) => number;
  isExpired: (nowMs?: number) => boolean;
}

/**
 * Tracks a cumulative wall-clock deadline across multi-step async flows
 * (e.g. nonce -> activate -> validate, or fetch + retry) so total latency
 * after a student click never snowballs past 3 seconds.
 */
export function createDeadlineBudget(
  budgetMs: number = INTERACTIVE_NETWORK_TIMEOUT_MS,
  nowFn: () => number = () => Date.now(),
): DeadlineBudget {
  const safeBudget = Math.max(100, Math.min(budgetMs, MAX_USER_CLICK_BUDGET_MS - 100));
  const startedAtMs = nowFn();
  return {
    startedAtMs,
    budgetMs: safeBudget,
    remainingMs: (nowMs?: number) => {
      const current = nowMs ?? nowFn();
      return Math.max(0, safeBudget - (current - startedAtMs));
    },
    isExpired: (nowMs?: number) => {
      const current = nowMs ?? nowFn();
      return current - startedAtMs >= safeBudget;
    },
  };
}

export interface InteractiveFetchOptions {
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

/**
 * Executes `fetch` with a guaranteed hard AbortController timeout (< 3s) while
 * cleanly forwarding any caller-provided `init.signal` abort event.
 */
export async function fetchWithInteractiveTimeout(
  url: string,
  init: RequestInit = {},
  options: InteractiveFetchOptions = {},
): Promise<Response> {
  const fetchFn = options.fetchImpl ?? fetch;
  const timeoutMs = Math.max(
    100,
    Math.min(
      options.timeoutMs ?? INTERACTIVE_NETWORK_TIMEOUT_MS,
      MAX_USER_CLICK_BUDGET_MS - 100,
    ),
  );

  const controller = new AbortController();
  const externalSignal = init.signal;

  if (externalSignal?.aborted) {
    controller.abort(externalSignal.reason);
  }

  const onExternalAbort = () => {
    controller.abort(externalSignal?.reason);
  };
  externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

  const timer = setTimeout(() => {
    controller.abort(new DOMException('Interactive timeout exceeded', 'AbortError'));
  }, timeoutMs);

  try {
    return await fetchFn(url, {
      ...init,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

export interface ChunkPrefetcher<TKey extends string> {
  prefetch: (key: TKey) => Promise<void>;
  hasPrefetched: (key: TKey) => boolean;
  scheduleIdlePrefetch: (
    keys: readonly TKey[],
    options?: {
      delayMs?: number;
      saveData?: boolean;
    },
  ) => () => void;
}

/**
 * Deduplicated, fail-safe route/panel chunk prefetcher for hover/focus and idle
 * warmup so clicking any button opens target views in < 100ms instead of stalling
 * on cold dynamic imports.
 */
export function createChunkPrefetcher<TKey extends string>(
  loaders: Record<TKey, () => Promise<unknown>>,
): ChunkPrefetcher<TKey> {
  const inFlightOrDone = new Map<TKey, Promise<void>>();

  const prefetch = (key: TKey): Promise<void> => {
    const existing = inFlightOrDone.get(key);
    if (existing) return existing;
    const loader = loaders[key];
    if (!loader) return Promise.resolve();

    const task = Promise.resolve()
      .then(() => loader())
      .then(() => undefined)
      .catch(() => {
        // Allow retry on explicit click if a transient preload failed
        inFlightOrDone.delete(key);
      });

    inFlightOrDone.set(key, task);
    return task;
  };

  const scheduleIdlePrefetch = (
    keys: readonly TKey[],
    options?: { delayMs?: number; saveData?: boolean },
  ): (() => void) => {
    const saveData =
      options?.saveData ??
      Boolean(
        typeof navigator !== 'undefined' &&
          (navigator as Navigator & { connection?: { saveData?: boolean } })
            .connection?.saveData,
      );

    if (saveData || keys.length === 0) {
      return () => {};
    }

    let cancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const baseDelay = Math.max(0, options?.delayMs ?? 350);

    keys.forEach((key, idx) => {
      const timer = setTimeout(() => {
        if (cancelled) return;
        void prefetch(key);
      }, baseDelay + idx * 140);
      timers.push(timer);
    });

    return () => {
      cancelled = true;
      for (const t of timers) {
        clearTimeout(t);
      }
    };
  };

  return {
    prefetch,
    hasPrefetched: (key: TKey) => inFlightOrDone.has(key),
    scheduleIdlePrefetch,
  };
}
