import { createHealthPayload } from '@todolist/contracts';
import Fastify from 'fastify';
import type { FastifyInstance } from 'fastify';

export function buildApp(): FastifyInstance {
  const app = Fastify({
    logger: {
      level: process.env.LOG_LEVEL ?? 'info',
    },
    trustProxy: ['loopback', 'linklocal', 'uniquelocal'],
  });

  app.get('/health', () => createHealthPayload('api'));

  return app;
}
