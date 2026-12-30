import { Writable } from 'node:stream';

import pino from 'pino';
import { describe, expect, it } from 'vite-plus/test';

import { buildLoggerOptions, maskSensitiveUrl, resolveRequestId } from './logger';

describe('Pino Observability and Redaction', () => {
  it('redacts sensitive headers, payload fields and OAuth query params from serialized logs', () => {
    const chunks: string[] = [];
    const sink = new Writable({
      write(chunk, _encoding, callback) {
        chunks.push(String(chunk));
        callback();
      },
    });

    const options = buildLoggerOptions({ APP_ENV: 'production', LOG_LEVEL: 'info' });
    const logger = pino(options, sink);

    logger.info(
      {
        req: {
          method: 'GET',
          url: '/api/auth/callback/google?code=oauth_secret_123&state=csrf_xyz&token=tok_999&keep=ok',
          headers: {
            authorization: 'Bearer top-secret-jwt',
            cookie: 'better-auth.session_token=cookie-secret',
          },
        },
        res: {
          headers: { 'set-cookie': 'better-auth.session_token=new-cookie-secret' },
        },
        body: {
          password: 'MyPassword123!',
          currentPassword: 'OldPassword123!',
          newPassword: 'NewPassword123!',
          token: 'reset-token-abc',
          secret: 'super-secret-key',
        },
      },
      'request handled',
    );

    const output = chunks.join('');
    expect(output).not.toContain('oauth_secret_123');
    expect(output).not.toContain('csrf_xyz');
    expect(output).not.toContain('tok_999');
    expect(output).not.toContain('top-secret-jwt');
    expect(output).not.toContain('cookie-secret');
    expect(output).not.toContain('new-cookie-secret');
    expect(output).not.toContain('MyPassword123!');
    expect(output).not.toContain('OldPassword123!');
    expect(output).not.toContain('NewPassword123!');
    expect(output).not.toContain('reset-token-abc');
    expect(output).not.toContain('super-secret-key');
    expect(output).toContain('keep=ok');
    expect(output).toContain('[Redacted]');
  });

  it('enables pino-pretty only in development and validates incoming x-request-id', () => {
    const devOpts = buildLoggerOptions({ APP_ENV: 'development', LOG_LEVEL: 'info' });
    const stagingOpts = buildLoggerOptions({ APP_ENV: 'staging', LOG_LEVEL: 'info' });
    expect(devOpts.transport).toBeDefined();
    expect(stagingOpts.transport).toBeUndefined();

    expect(maskSensitiveUrl('/health')).toBe('/health');
    expect(resolveRequestId({ headers: { 'x-request-id': 'req_valid-123' } } as never)).toBe(
      'req_valid-123',
    );
    expect(
      resolveRequestId({ headers: { 'x-request-id': 'bad id with spaces!' } } as never),
    ).not.toBe('bad id with spaces!');
  });
});
