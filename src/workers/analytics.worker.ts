// src/workers/analytics.worker.ts
// Dedicated Web Worker for heavy performance reports, 7-day review analytics, and gap diagnosis.

import { handleAnalyticsWorkerRequest } from './analyticsWorkerHandler';
import type {
  AnalyticsWorkerRequest,
  WorkerRpcRequestEnvelope,
  WorkerRpcResponseEnvelope,
} from './workerProtocol';

const workerScope = self as unknown as {
  onmessage:
    | ((event: MessageEvent<WorkerRpcRequestEnvelope<AnalyticsWorkerRequest>>) => void)
    | null;
  postMessage: (message: WorkerRpcResponseEnvelope<unknown>) => void;
};

workerScope.onmessage = (
  event: MessageEvent<WorkerRpcRequestEnvelope<AnalyticsWorkerRequest>>,
) => {
  const { id, request } = event.data;
  try {
    const data = handleAnalyticsWorkerRequest(request);
    workerScope.postMessage({ id, ok: true, data });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    workerScope.postMessage({ id, ok: false, error: message });
  }
};
