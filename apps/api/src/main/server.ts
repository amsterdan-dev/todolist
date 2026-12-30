import { parseApiEnv } from '../shared/infra/config/env';
import { createDatabase } from '../shared/infra/db/client';
import { buildApp } from './app';

const SHUTDOWN_TIMEOUT_MS = 10_000;

function registerShutdown(closeAll: () => Promise<void>): void {
  const handleSignal = () => {
    const timer = setTimeout(() => process.exit(1), SHUTDOWN_TIMEOUT_MS);
    timer.unref();
    void closeAll().then(() => process.exit(0));
  };

  process.on('SIGTERM', handleSignal);
  process.on('SIGINT', handleSignal);
}

async function start(): Promise<void> {
  const env = parseApiEnv();
  const { db, pool } = createDatabase(env.DATABASE_URL);
  const app = await buildApp({ db, env });

  registerShutdown(async () => {
    await app.close();
    await pool.end();
  });

  await app.listen({ host: env.HOST, port: env.PORT });
}

void start();
