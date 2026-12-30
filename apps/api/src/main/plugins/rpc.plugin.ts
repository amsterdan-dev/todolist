import { onError } from '@orpc/server';
import { RPCHandler } from '@orpc/server/fastify';
import type { FastifyInstance, FastifyRequest } from 'fastify';

import type { AppAuth } from '../../shared/infra/auth/better-auth';
import { handleOrpcError } from '../../shared/infra/http/domain-error.mapper';
import type { AppRouter } from '../router';

export interface RpcPluginOptions {
  auth: AppAuth;
  router: AppRouter;
}

function setStringHeader(
  headers: Headers,
  key: string,
  value: string | string[] | undefined,
): void {
  if (typeof value === 'string') {
    headers.set(key, value);
  }
}

function extractHeaders(rawHeaders: FastifyRequest['headers']): Headers {
  const headers = new Headers();
  for (const [key, value] of Object.entries(rawHeaders)) {
    setStringHeader(headers, key, value);
  }
  return headers;
}

async function resolveUserId(auth: AppAuth, request: FastifyRequest): Promise<string | null> {
  const session = await auth.api.getSession({ headers: extractHeaders(request.headers) });
  return session?.user.id ?? null;
}

export async function rpcPlugin(
  fastify: FastifyInstance,
  options: RpcPluginOptions,
): Promise<void> {
  fastify.addContentTypeParser('*', (_request, _payload, done) => {
    done(null);
  });

  const handler = new RPCHandler(options.router, {
    interceptors: [onError((error) => handleOrpcError(error))],
  });

  fastify.all('/rpc/*', async (request, reply) => {
    const userId = await resolveUserId(options.auth, request);
    const result = await handler.handle(request, reply, {
      prefix: '/rpc',
      context: { userId },
    });
    if (!result.matched) {
      return reply.status(404).send({ code: 'NOT_FOUND', message: 'Procedure not found' });
    }
  });
}
