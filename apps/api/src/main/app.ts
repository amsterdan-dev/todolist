import { createHealthPayload } from '@todolist/contracts';
import Fastify from 'fastify';
import type { FastifyInstance } from 'fastify';

import { createAuth } from '../shared/infra/auth/better-auth';
import type { ApiEnv } from '../shared/infra/config/env';
import type { AppDatabase } from '../shared/infra/db/client';
import { authPlugin } from './plugins/auth.plugin';
import { rpcPlugin } from './plugins/rpc.plugin';
import { createAppRouter } from './router';

export interface BuildAppParams {
  db: AppDatabase;
  env: ApiEnv;
}

export async function buildApp(params: BuildAppParams): Promise<FastifyInstance> {
  const app = Fastify({
    logger: { level: params.env.LOG_LEVEL },
    trustProxy: ['loopback', 'linklocal', 'uniquelocal'],
    bodyLimit: 1_048_576,
  });

  const auth = createAuth(params.db, params.env);
  const router = createAppRouter(params.db, params.env);

  app.get('/health', () => createHealthPayload('api'));
  await app.register(authPlugin, { auth, appUrl: params.env.APP_URL });
  await app.register(rpcPlugin, { auth, router });

  return app;
}
