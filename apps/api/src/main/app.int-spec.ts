import { describe, expect, it } from 'vite-plus/test';

import type { ApiEnv } from '../shared/infra/config/env';
import { parseApiEnv } from '../shared/infra/config/env';
import { createTestDatabase } from '../shared/infra/db/test-db.helper';
import { buildApp } from './app';
import { assertSeedAllowed, DEMO_USER, seedDatabase } from './seed';

function makeTestEnv(overrides: Partial<ApiEnv> = {}): ApiEnv {
  return parseApiEnv({
    NODE_ENV: 'test',
    APP_ENV: 'development',
    HOST: '::',
    PORT: '3001',
    LOG_LEVEL: 'silent',
    DATABASE_URL:
      process.env.DATABASE_URL ?? 'postgresql://postgres:docker@postgres-test:5432/todolist_test',
    APP_URL: 'http://localhost:3000',
    BETTER_AUTH_SECRET: 'test-only-secret-at-least-32-characters',
    ALLOW_DB_SEED: 'true',
    ...overrides,
  });
}

describe('API Hardening, Healthchecks, Docs, Rate Limit and Seed', () => {
  it('exposes /health, /health/ready (200 and 503 NOT_READY) and echoes x-request-id', async () => {
    const connection = await createTestDatabase();
    try {
      const app = await buildApp({ db: connection.db, env: makeTestEnv() });
      const live = await app.inject({
        method: 'GET',
        url: '/health',
        headers: { 'x-request-id': 'req-trace-01' },
      });
      expect(live.statusCode).toBe(200);
      expect(live.headers['x-request-id']).toBe('req-trace-01');

      const ready = await app.inject({ method: 'GET', url: '/health/ready' });
      expect(ready.statusCode).toBe(200);
      await app.close();

      const brokenApp = await buildApp({
        db: connection.db,
        env: makeTestEnv(),
        pingDatabase: async () => {
          throw new Error('DB down');
        },
      });
      const notReady = await brokenApp.inject({ method: 'GET', url: '/health/ready' });
      expect(notReady.statusCode).toBe(503);
      expect(notReady.json()).toMatchObject({ code: 'NOT_READY' });
      await brokenApp.close();
    } finally {
      await connection.pool.end();
    }
  });

  it('serves /docs only in development and hides it in staging/production', async () => {
    const connection = await createTestDatabase();
    try {
      const devApp = await buildApp({
        db: connection.db,
        env: makeTestEnv({ APP_ENV: 'development' }),
      });
      const docsHtml = await devApp.inject({ method: 'GET', url: '/docs' });
      const docsSpec = await devApp.inject({ method: 'GET', url: '/docs/openapi.json' });
      expect(docsHtml.statusCode).toBe(200);
      expect(docsSpec.statusCode).toBe(200);
      expect(docsSpec.json()).toHaveProperty('openapi');
      await devApp.close();

      const prodApp = await buildApp({
        db: connection.db,
        env: makeTestEnv({ APP_ENV: 'production' }),
      });
      expect((await prodApp.inject({ method: 'GET', url: '/docs' })).statusCode).toBe(404);
      await prodApp.close();
    } finally {
      await connection.pool.end();
    }
  });

  it('enforces @fastify/rate-limit on /rpc/* and reports OAuth enabled providers', async () => {
    const connection = await createTestDatabase();
    try {
      const env = makeTestEnv({
        GOOGLE_CLIENT_ID: 'google-id',
        GOOGLE_CLIENT_SECRET: 'google-secret',
      });
      const app = await buildApp({ db: connection.db, env, rateLimitMax: 2 });

      const first = await app.inject({
        method: 'POST',
        url: '/rpc/auth/getEnabledProviders',
        headers: { 'content-type': 'application/json' },
        payload: JSON.stringify({ json: {} }),
      });
      expect(first.statusCode).toBe(200);
      expect(first.json()).toMatchObject({ json: { google: true, github: false } });

      await app.inject({
        method: 'POST',
        url: '/rpc/auth/getEnabledProviders',
        headers: { 'content-type': 'application/json' },
        payload: JSON.stringify({ json: {} }),
      });

      const limited = await app.inject({
        method: 'POST',
        url: '/rpc/auth/getEnabledProviders',
        headers: { 'content-type': 'application/json' },
        payload: JSON.stringify({ json: {} }),
      });
      expect(limited.statusCode).toBe(429);
      expect(limited.json()).toMatchObject({ code: 'TOO_MANY_REQUESTS' });
      await app.close();
    } finally {
      await connection.pool.end();
    }
  });

  it('blocks db:seed in production/disabled and runs idempotently 2x with valid Better Auth login', async () => {
    expect(() => assertSeedAllowed({ APP_ENV: 'production', ALLOW_DB_SEED: 'true' })).toThrow();
    expect(() => assertSeedAllowed({ APP_ENV: 'development', ALLOW_DB_SEED: 'false' })).toThrow();

    const connection = await createTestDatabase();
    try {
      const env = makeTestEnv();
      const firstRun = await seedDatabase(connection.db, env);
      const secondRun = await seedDatabase(connection.db, env);

      expect(firstRun.listsCount).toBe(3);
      expect(secondRun).toEqual(firstRun);

      const app = await buildApp({ db: connection.db, env });
      const signIn = await app.inject({
        method: 'POST',
        url: '/api/auth/sign-in/email',
        headers: { 'content-type': 'application/json', origin: env.APP_URL },
        payload: JSON.stringify({ email: DEMO_USER.email, password: DEMO_USER.password }),
      });
      expect(signIn.statusCode).toBe(200);
      await app.close();
    } finally {
      await connection.pool.end();
    }
  });
});
