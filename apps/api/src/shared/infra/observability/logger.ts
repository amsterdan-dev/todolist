import { randomUUID } from 'node:crypto';
import type { IncomingMessage } from 'node:http';

import type { LoggerOptions } from 'pino';

import type { ApiEnv } from '../config/env';

const SENSITIVE_QUERY_KEYS = new Set(['code', 'state', 'token']);
const REQUEST_ID_PATTERN = /^[\w-]{1,64}$/;

export const PINO_REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'res.headers["set-cookie"]',
  '*.password',
  '*.currentPassword',
  '*.newPassword',
  '*.token',
  '*.secret',
];

function redactParamIfSensitive(params: URLSearchParams, key: string): void {
  if (SENSITIVE_QUERY_KEYS.has(key.toLowerCase())) {
    params.set(key, '[Redacted]');
  }
}

export function maskSensitiveUrl(rawUrl: string | undefined): string {
  if (!rawUrl || !rawUrl.includes('?')) {
    return rawUrl ?? '';
  }
  const parsed = new URL(rawUrl, 'http://local.internal');
  for (const key of parsed.searchParams.keys()) {
    redactParamIfSensitive(parsed.searchParams, key);
  }
  return `${parsed.pathname}${parsed.search}`;
}

export function resolveRequestId(req: IncomingMessage): string {
  const headerValue = req.headers['x-request-id'];
  const raw = Array.isArray(headerValue) ? headerValue[0] : headerValue;
  if (typeof raw === 'string' && REQUEST_ID_PATTERN.test(raw)) {
    return raw;
  }
  return randomUUID();
}

export function buildLoggerOptions(env: Pick<ApiEnv, 'APP_ENV' | 'LOG_LEVEL'>): LoggerOptions {
  const usePretty = env.APP_ENV === 'development' && env.LOG_LEVEL !== 'silent';
  return {
    level: env.LOG_LEVEL,
    redact: {
      paths: PINO_REDACT_PATHS,
      censor: '[Redacted]',
    },
    serializers: {
      req: (req: { method?: string; url?: string; headers?: Record<string, unknown> }) => ({
        method: req.method,
        url: maskSensitiveUrl(req.url),
        headers: req.headers,
      }),
    },
    ...(usePretty ? { transport: { target: 'pino-pretty', options: { colorize: true } } } : {}),
  };
}
