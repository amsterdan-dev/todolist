import { createHealthPayload } from '@todolist/contracts';
import { sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';

import type { AppDatabase } from '../../shared/infra/db/client';

const READINESS_TIMEOUT_MS = 2_000;

export interface HealthPluginOptions {
  db: AppDatabase;
  pingDatabase?: () => Promise<void>;
}

async function pingWithTimeout(ping: () => Promise<void>): Promise<boolean> {
  let timer: NodeJS.Timeout | undefined;
  const timeoutPromise = new Promise<false>((resolve) => {
    timer = setTimeout(() => resolve(false), READINESS_TIMEOUT_MS);
  });
  try {
    return await Promise.race([ping().then(() => true as const), timeoutPromise]);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export async function healthPlugin(
  fastify: FastifyInstance,
  options: HealthPluginOptions,
): Promise<void> {
  const ping =
    options.pingDatabase ??
    (async () => {
      await options.db.execute(sql`SELECT 1`);
    });

  fastify.get('/health', () => createHealthPayload('api'));

  fastify.get('/health/ready', async (_request, reply) => {
    const ready = await pingWithTimeout(ping);
    if (!ready) {
      return reply.status(503).send({ code: 'NOT_READY', message: 'Database unavailable' });
    }
    return reply.status(200).send({ status: 'ready', service: 'api' });
  });
}
