import pino from 'pino';

export function runMigrations(): void {
  const logger = pino({ level: process.env.LOG_LEVEL ?? 'info' });
  logger.info('Migration runner entrypoint ready (Drizzle migrations wired in Sub-stage 2.1)');
}

runMigrations();
