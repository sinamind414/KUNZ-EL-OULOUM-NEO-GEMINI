// src/workers/workerClient.ts
// Lazy singleton RPC client for SM-2 and Performance Analytics Web Workers.
// Automatically falls back to pure in-process execution when Web Workers are
// unavailable (SSR, Node unit tests, or restricted browser environments).

import { handleAnalyticsWorkerRequest } from './analyticsWorkerHandler';
import { handleSm2WorkerRequest } from './sm2WorkerHandler';
import { INTERACTIVE_WORKER_TIMEOUT_MS } from '../lib/clickLatencyBudget';
import { CAHIER_QCM } from '../lib/cahierCorpus';
import type {
  AnalyticsWorkerRequest,
  AnalyticsWorkerResultMap,
  Sm2WorkerRequest,
  Sm2WorkerResultMap,
  WorkerRpcRequestEnvelope,
  WorkerRpcResponseEnvelope,
} from './workerProtocol';

export interface WorkerLike<TRequest, TResponse> {
  onmessage: ((event: MessageEvent<WorkerRpcResponseEnvelope<TResponse>>) => void) | null;
  onerror: ((event: ErrorEvent | Event) => void) | null;
  postMessage: (message: WorkerRpcRequestEnvelope<TRequest>) => void;
  terminate: () => void;
}

interface PendingCall<TResponse> {
  resolve: (value: TResponse) => void;
  reject: (reason?: unknown) => void;
  request: unknown;
  timeoutId: ReturnType<typeof setTimeout>;
}

const WORKER_TIMEOUT_MS = INTERACTIVE_WORKER_TIMEOUT_MS;

export interface WorkerRpcChannel<
  TRequest extends { type: string },
  TResultMap extends Record<TRequest['type'], unknown>,
> {
  call: <TReq extends TRequest>(
    request: TReq,
  ) => Promise<TResultMap[TReq['type']]>;
  isUsingRealWorker: () => boolean;
  terminate: () => void;
}

/**
 * Creates a resilient, request-ID-multiplexed RPC channel over a Web Worker
 * with transparent fallback to a pure synchronous handler on failure or when
 * Web Workers are unsupported in the current runtime.
 */
export function createWorkerRpcChannel<
  TRequest extends { type: string },
  TResultMap extends Record<TRequest['type'], unknown>,
>(options: {
  createWorker: () => WorkerLike<TRequest, unknown> | null;
  fallbackHandler: <TReq extends TRequest>(request: TReq) => TResultMap[TReq['type']];
  timeoutMs?: number;
}): WorkerRpcChannel<TRequest, TResultMap> {
  const timeoutMs = options.timeoutMs ?? WORKER_TIMEOUT_MS;
  let worker: WorkerLike<TRequest, unknown> | null = null;
  let workerDisabled = false;
  let nextId = 1;
  const pending = new Map<number, PendingCall<unknown>>();

  const rejectOrFallbackAllPending = () => {
    const entries = Array.from(pending.entries());
    pending.clear();
    for (const [, entry] of entries) {
      clearTimeout(entry.timeoutId);
      try {
        const result = options.fallbackHandler(entry.request as TRequest);
        entry.resolve(result);
      } catch (err) {
        entry.reject(err);
      }
    }
  };

  const ensureWorker = (): WorkerLike<TRequest, unknown> | null => {
    if (workerDisabled) return null;
    if (worker) return worker;
    try {
      const created = options.createWorker();
      if (!created) {
        workerDisabled = true;
        return null;
      }
      created.onmessage = (event) => {
        const payload = event.data;
        if (!payload || typeof payload.id !== 'number') return;
        const entry = pending.get(payload.id);
        if (!entry) return;
        pending.delete(payload.id);
        clearTimeout(entry.timeoutId);
        if (payload.ok) {
          entry.resolve(payload.data);
        } else {
          entry.reject(new Error(payload.error));
        }
      };
      created.onerror = () => {
        workerDisabled = true;
        if (worker) {
          try {
            worker.terminate();
          } catch {
            // Ignore cleanup errors
          }
          worker = null;
        }
        rejectOrFallbackAllPending();
      };
      worker = created;
      return worker;
    } catch {
      workerDisabled = true;
      return null;
    }
  };

  const call = <TReq extends TRequest>(
    request: TReq,
  ): Promise<TResultMap[TReq['type']]> => {
    const activeWorker = ensureWorker();
    if (!activeWorker) {
      return Promise.resolve().then(() => options.fallbackHandler(request));
    }

    const id = nextId++;
    return new Promise<TResultMap[TReq['type']]>((resolve, reject) => {
      const timeoutId = setTimeout(() => {
        if (!pending.has(id)) return;
        pending.delete(id);
        try {
          resolve(options.fallbackHandler(request));
        } catch (err) {
          reject(err);
        }
      }, timeoutMs);

      pending.set(id, {
        resolve: resolve as (value: unknown) => void,
        reject,
        request,
        timeoutId,
      });

      try {
        activeWorker.postMessage({ id, request });
      } catch {
        pending.delete(id);
        clearTimeout(timeoutId);
        workerDisabled = true;
        try {
          resolve(options.fallbackHandler(request));
        } catch (err) {
          reject(err);
        }
      }
    });
  };

  const terminate = () => {
    if (worker) {
      try {
        worker.terminate();
      } catch {
        // Ignore cleanup errors
      }
      worker = null;
    }
    rejectOrFallbackAllPending();
  };

  return {
    call,
    isUsingRealWorker: () => worker !== null && !workerDisabled,
    terminate,
  };
}

function canSpawnBrowserWorker(): boolean {
  return typeof window !== 'undefined' && typeof Worker !== 'undefined';
}

const sm2Channel = createWorkerRpcChannel<Sm2WorkerRequest, Sm2WorkerResultMap>({
  createWorker: () =>
    canSpawnBrowserWorker()
      ? (new Worker(new URL('./sm2.worker.ts', import.meta.url), {
          type: 'module',
        }) as unknown as WorkerLike<Sm2WorkerRequest, unknown>)
      : null,
  fallbackHandler: handleSm2WorkerRequest,
});

const analyticsChannel = createWorkerRpcChannel<
  AnalyticsWorkerRequest,
  AnalyticsWorkerResultMap
>({
  createWorker: () =>
    canSpawnBrowserWorker()
      ? (new Worker(new URL('./analytics.worker.ts', import.meta.url), {
          type: 'module',
        }) as unknown as WorkerLike<AnalyticsWorkerRequest, unknown>)
      : null,
  fallbackHandler: handleAnalyticsWorkerRequest,
});

export function callSm2Worker<TReq extends Sm2WorkerRequest>(
  request: TReq,
): Promise<Sm2WorkerResultMap[TReq['type']]> {
  const payload = (
    request.type === 'build_completed_sprint' && !request.qcmBank
      ? { ...request, qcmBank: CAHIER_QCM }
      : request
  ) as TReq;
  return sm2Channel.call(payload);
}

export function callAnalyticsWorker<TReq extends AnalyticsWorkerRequest>(
  request: TReq,
): Promise<AnalyticsWorkerResultMap[TReq['type']]> {
  return analyticsChannel.call(request);
}

export function getComputeWorkersStatus(): {
  sm2WorkerActive: boolean;
  analyticsWorkerActive: boolean;
} {
  return {
    sm2WorkerActive: sm2Channel.isUsingRealWorker(),
    analyticsWorkerActive: analyticsChannel.isUsingRealWorker(),
  };
}

export function terminateComputeWorkers(): void {
  sm2Channel.terminate();
  analyticsChannel.terminate();
}
