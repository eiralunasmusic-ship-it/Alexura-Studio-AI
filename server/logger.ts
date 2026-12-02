import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';

export type LogLevel = 'info' | 'warn' | 'error';

export interface LogRecord {
  timestamp: string;
  level: LogLevel;
  event: string;
  reqId?: string;
  method?: string;
  path?: string;
  statusCode?: number;
  durationMs?: number;
  userId?: string;
  message?: string;
  meta?: Record<string, unknown>;
}

const REDACTED_KEYS = new Set([
  'password',
  'passwordHash',
  'passwordSalt',
  'token',
  'authorization',
  'idToken',
  'sig',
  'secret',
]);

function sanitizeMeta(
  meta?: Record<string, unknown>
): Record<string, unknown> | undefined {
  if (!meta) return undefined;
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(meta)) {
    if (REDACTED_KEYS.has(key)) {
      clean[key] = '[REDACTED]';
    } else {
      clean[key] = value;
    }
  }
  return clean;
}

const MAX_METRIC_WINDOW = 250;
const MAX_ERROR_EVENTS = 15;
const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

interface ApiRequestMetric {
  timestampMs: number;
  durationMs: number;
  statusCode: number;
}

export interface MonitoringErrorEvent {
  timestamp: string;
  event: string;
  method?: string;
  path?: string;
  statusCode?: number;
  message?: string;
}

const apiMetricsWindow: ApiRequestMetric[] = [];
const recentErrorEvents: MonitoringErrorEvent[] = [];
let totalApiRequests = 0;
let totalErrorCount = 0;
let activeHttpSockets = 0;
let activeInFlightRequests = 0;

export function trackSocketOpened(): void {
  activeHttpSockets += 1;
}

export function trackSocketClosed(): void {
  activeHttpSockets = Math.max(0, activeHttpSockets - 1);
}

export function trackActiveRequestStart(): () => void {
  activeInFlightRequests += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    activeInFlightRequests = Math.max(0, activeInFlightRequests - 1);
  };
}

function recordTelemetry(payload: LogRecord): void {
  const nowMs = Date.now();
  if (payload.event === 'http.request' && typeof payload.statusCode === 'number') {
    totalApiRequests += 1;
    apiMetricsWindow.push({
      timestampMs: nowMs,
      durationMs: typeof payload.durationMs === 'number' ? payload.durationMs : 0,
      statusCode: payload.statusCode,
    });
    if (apiMetricsWindow.length > MAX_METRIC_WINDOW) {
      apiMetricsWindow.splice(0, apiMetricsWindow.length - MAX_METRIC_WINDOW);
    }
  }

  const isError =
    payload.level === 'error' ||
    (typeof payload.statusCode === 'number' && payload.statusCode >= 400);

  if (isError) {
    totalErrorCount += 1;
    const rawMsg =
      payload.message ||
      (typeof payload.meta?.error === 'string' ? payload.meta.error : undefined);
    recentErrorEvents.unshift({
      timestamp: payload.timestamp,
      event: payload.event,
      method: payload.method,
      path: payload.path,
      statusCode: payload.statusCode,
      message: rawMsg ? rawMsg.slice(0, 160) : undefined,
    });
    if (recentErrorEvents.length > MAX_ERROR_EVENTS) {
      recentErrorEvents.length = MAX_ERROR_EVENTS;
    }
  }
}

export function getMonitoringTelemetry() {
  const cutoff = Date.now() - FIFTEEN_MINUTES_MS;
  const recentWindow = apiMetricsWindow.filter((m) => m.timestampMs >= cutoff);
  const recent4xxCount = recentWindow.filter(
    (m) => m.statusCode >= 400 && m.statusCode < 500
  ).length;
  const recent5xxCount = recentWindow.filter((m) => m.statusCode >= 500).length;
  const avgDurationMs =
    recentWindow.length > 0
      ? Number(
          (
            recentWindow.reduce((sum, item) => sum + item.durationMs, 0) /
            recentWindow.length
          ).toFixed(2)
        )
      : 0;

  return {
    activeHttpSockets,
    activeInFlightRequests,
    totalApiRequests,
    requestsLast15m: recentWindow.length,
    avgDurationMs,
    totalErrors: totalErrorCount,
    recent4xxCount,
    recent5xxCount,
    recentErrors: recentErrorEvents.slice(0, 10),
  };
}

export function resetMonitoringTelemetryForTests(): void {
  apiMetricsWindow.length = 0;
  recentErrorEvents.length = 0;
  totalApiRequests = 0;
  totalErrorCount = 0;
  activeHttpSockets = 0;
  activeInFlightRequests = 0;
}

export function emitLog(record: Omit<LogRecord, 'timestamp'>): void {
  const payload: LogRecord = {
    timestamp: new Date().toISOString(),
    ...record,
    meta: sanitizeMeta(record.meta),
  };
  recordTelemetry(payload);

  if (process.env.ALEXURA_SILENT_LOGS === '1') {
    return;
  }
  const line = JSON.stringify(payload);
  if (record.level === 'error') {
    console.error(line);
  } else if (record.level === 'warn') {
    console.warn(line);
  } else {
    console.info(line);
  }
}

export const logger = {
  info(event: string, meta?: Record<string, unknown>, message?: string) {
    emitLog({ level: 'info', event, meta, message });
  },
  warn(event: string, meta?: Record<string, unknown>, message?: string) {
    emitLog({ level: 'warn', event, meta, message });
  },
  error(event: string, meta?: Record<string, unknown>, message?: string) {
    emitLog({ level: 'error', event, meta, message });
  },
};

export interface RequestWithContext extends Request {
  reqId?: string;
  userId?: string;
}

export function requestLoggerMiddleware(
  req: RequestWithContext,
  res: Response,
  next: NextFunction
) {
  const reqId = crypto.randomBytes(6).toString('hex');
  req.reqId = reqId;
  res.setHeader('X-Request-Id', reqId);
  const start = process.hrtime.bigint();
  const isApi = req.path.startsWith('/api');
  const releaseActive = isApi ? trackActiveRequestStart() : undefined;

  res.on('close', () => {
    releaseActive?.();
  });

  res.on('finish', () => {
    releaseActive?.();
    if (!isApi) return;
    const durationMs = Number(process.hrtime.bigint() - start) / 1_000_000;
    const statusCode = res.statusCode;
    const level: LogLevel =
      statusCode >= 500 ? 'error' : statusCode >= 400 ? 'warn' : 'info';
    emitLog({
      level,
      event: 'http.request',
      reqId,
      method: req.method,
      path: req.path,
      statusCode,
      durationMs: Number(durationMs.toFixed(2)),
      userId: req.userId,
    });
  });

  next();
}
