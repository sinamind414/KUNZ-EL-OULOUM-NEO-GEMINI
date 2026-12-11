// src/workers/sm2.worker.ts
// Dedicated Web Worker for SM-2 spaced-repetition calculations & Completed Units Sprint generation.

import { handleSm2WorkerRequest } from './sm2WorkerHandler';
import type {
  Sm2WorkerRequest,
  WorkerRpcRequestEnvelope,
  WorkerRpcResponseEnvelope,
} from './workerProtocol';

const workerScope = self as unknown as {
  onmessage: ((event: MessageEvent<WorkerRpcRequestEnvelope<Sm2WorkerRequest>>) => void) | null;
  postMessage: (message: WorkerRpcResponseEnvelope<unknown>) => void;
};

workerScope.onmessage = (
  event: MessageEvent<WorkerRpcRequestEnvelope<Sm2WorkerRequest>>,
) => {
  const { id, request } = event.data;
  try {
    const data = handleSm2WorkerRequest(request);
    workerScope.postMessage({ id, ok: true, data });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    workerScope.postMessage({ id, ok: false, error: message });
  }
};
