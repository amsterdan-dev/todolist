import Fastify from 'fastify';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';

import { createAuth } from '../shared/infra/auth/better-auth';
import type { ApiEnv } from '../shared/infra/config/env';
import type { AppDatabase } from '../shared/infra/db/client';
import { buildLoggerOptions, resolveRequestId } from '../shared/infra/observability/logger';
import { authPlugin } from './plugins/auth.plugin';
import { docsPlugin } from './plugins/docs.plugin';
import { healthPlugin } from './plugins/health.plugin';
import { rpcPlugin } from './plugins/rpc.plugin';
import { createAppRouter } from './router';

export interface BuildAppParams {
  db: AppDatabase;
  env: ApiEnv;
  rateLimitMax?: number;
  pingDatabase?: () => Promise<void>;
}

function logCompletedRequest(request: FastifyRequest, reply: FastifyReply): void {
  if (request.url.startsWith('/health')) {
    return;
  }
  const meta = { statusCode: reply.statusCode, responseTimeMs: Math.round(reply.elapsedTime) };
  if (reply.statusCode >= 500) {
    request.log.error(meta, 'request failed');
    return;
  }
  if (reply.statusCode >= 400) {
    request.log.warn(meta, 'request warning');
    return;
  }
  request.log.info(meta, 'request completed');
}

export async function buildApp(params: BuildAppParams): Promise<FastifyInstance> {
  const app = Fastify({
    logger: buildLoggerOptions(params.env),
    disableRequestLogging: true,
    genReqId: resolveRequestId,
    trustProxy: ['loopback', 'linklocal', 'uniquelocal'],
    bodyLimit: 1_048_576,
  });

  app.addHook('onSend', async (request, reply) => {
    reply.header('x-request-id', request.id);
  });
  app.addHook('onResponse', async (request, reply) => {
    logCompletedRequest(request, reply);
  });

  const auth = createAuth(params.db, params.env);
  const router = createAppRouter(params.db, params.env);

  await app.register(healthPlugin, { db: params.db, pingDatabase: params.pingDatabase });
  await app.register(authPlugin, { auth, appUrl: params.env.APP_URL });
  await app.register(rpcPlugin, { auth, router, rateLimitMax: params.rateLimitMax });
  if (params.env.APP_ENV === 'development') {
    await app.register(docsPlugin);
  }
  return app;
}
