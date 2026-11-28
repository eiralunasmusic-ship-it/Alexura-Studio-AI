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

export function emitLog(record: Omit<LogRecord, 'timestamp'>): void {
  if (process.env.ALEXURA_SILENT_LOGS === '1') {
    return;
  }
  const payload: LogRecord = {
    timestamp: new Date().toISOString(),
    ...record,
    meta: sanitizeMeta(record.meta),
  };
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

  res.on('finish', () => {
    if (!req.path.startsWith('/api')) return;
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
