import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';

import type { AppAuth } from '../../shared/infra/auth/better-auth';

export interface AuthPluginOptions {
  auth: AppAuth;
  appUrl: string;
}

function appendHeaderEntry(
  headers: Headers,
  key: string,
  value: string | string[] | undefined,
): void {
  if (Array.isArray(value)) {
    value.forEach((item) => headers.append(key, item));
    return;
  }
  if (typeof value === 'string') {
    headers.set(key, value);
  }
}

function toWebHeaders(rawHeaders: FastifyRequest['headers']): Headers {
  const headers = new Headers();
  for (const [key, value] of Object.entries(rawHeaders)) {
    appendHeaderEntry(headers, key, value);
  }
  return headers;
}

function serializeRequestBody(request: FastifyRequest): string | undefined {
  if (request.method === 'GET' || request.method === 'HEAD') {
    return undefined;
  }
  if (request.body === undefined || request.body === null) {
    return undefined;
  }
  return typeof request.body === 'string' ? request.body : JSON.stringify(request.body);
}

function copyResponseHeaders(response: Response, reply: FastifyReply): void {
  response.headers.forEach((value, key) => {
    if (key.toLowerCase() !== 'set-cookie') {
      reply.header(key, value);
    }
  });
  const cookies = response.headers.getSetCookie();
  if (cookies.length > 0) {
    reply.header('set-cookie', cookies);
  }
}

export async function authPlugin(
  fastify: FastifyInstance,
  options: AuthPluginOptions,
): Promise<void> {
  fastify.all('/api/auth/*', async (request, reply) => {
    const targetUrl = new URL(request.url, options.appUrl);
    const webRequest = new Request(targetUrl, {
      method: request.method,
      headers: toWebHeaders(request.headers),
      body: serializeRequestBody(request),
    });
    const response = await options.auth.handler(webRequest);
    reply.status(response.status);
    copyResponseHeaders(response, reply);
    const payload = await response.text();
    return reply.send(payload.length > 0 ? payload : null);
  });
}
