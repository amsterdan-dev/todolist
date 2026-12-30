import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pino from 'pino';

import { createDatabase } from './client';

function resolveMigrationsFolder(): string {
  const directPath = resolve(process.cwd(), 'migrations');
  if (existsSync(directPath)) {
    return directPath;
  }
  return resolve(process.cwd(), 'apps/api/migrations');
}

function getDatabaseUrl(): string {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required to run database migrations.');
  }
  return databaseUrl;
}

export async function runMigrations(): Promise<void> {
  const logger = pino({ level: process.env.LOG_LEVEL ?? 'info' });
  const migrationsFolder = resolveMigrationsFolder();
  const { db, pool } = createDatabase(getDatabaseUrl());

  try {
    logger.info({ migrationsFolder }, 'Applying PostgreSQL migrations');
    await migrate(db, { migrationsFolder });
    logger.info('PostgreSQL migrations applied successfully');
  } finally {
    await pool.end();
  }
}

void runMigrations().catch((error: unknown) => {
  const logger = pino({ level: process.env.LOG_LEVEL ?? 'info' });
  logger.error({ err: error }, 'Database migration failed');
  process.exit(1);
});
