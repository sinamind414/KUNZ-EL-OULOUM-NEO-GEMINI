// server/healthCheck.ts
// Lightweight server readiness & system heartbeat payload builder for GET /health
// (and GET /api/health). Intentionally avoids exposing secrets, env vars, OS/runtime
// versions, hostnames, or filesystem paths to unauthenticated monitoring probes.

export type HealthStatus = 'ok' | 'degraded' | 'shutting_down';

export interface HealthHeartbeat {
  timestamp: string;
  uptimeSeconds: number;
}

export interface HealthChecks {
  server: 'ready' | 'shutting_down';
  storage: 'ok' | 'degraded';
}

export interface HealthCheckPayload {
  ok: boolean;
  ready: boolean;
  status: HealthStatus;
  heartbeat: HealthHeartbeat;
  checks: HealthChecks;
  /** Retained for backward compatibility with existing /api/health consumers. */
  storageHealthy: boolean;
}

export interface BuildHealthSnapshotOptions {
  storageHealthy: boolean;
  shuttingDown?: boolean;
  uptimeSeconds?: number;
  now?: Date;
}

export function buildHealthSnapshot(options: BuildHealthSnapshotOptions): {
  statusCode: 200 | 503;
  payload: HealthCheckPayload;
} {
  const shuttingDown = Boolean(options.shuttingDown);
  const storageHealthy = Boolean(options.storageHealthy);
  const ready = !shuttingDown && storageHealthy;

  const status: HealthStatus = shuttingDown
    ? 'shutting_down'
    : storageHealthy
      ? 'ok'
      : 'degraded';

  const rawUptime =
    typeof options.uptimeSeconds === 'number' && Number.isFinite(options.uptimeSeconds)
      ? options.uptimeSeconds
      : process.uptime();
  const uptimeSeconds = Math.max(0, Math.floor(rawUptime));
  const timestamp = (options.now ?? new Date()).toISOString();

  return {
    statusCode: ready ? 200 : 503,
    payload: {
      ok: ready,
      ready,
      status,
      heartbeat: {
        timestamp,
        uptimeSeconds,
      },
      checks: {
        server: shuttingDown ? 'shutting_down' : 'ready',
        storage: storageHealthy ? 'ok' : 'degraded',
      },
      storageHealthy,
    },
  };
}
