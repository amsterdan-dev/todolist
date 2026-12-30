import { drizzle } from 'drizzle-orm/node-postgres';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';

import * as authSchema from './schema/auth.schema';
import * as listsSchema from './schema/lists.schema';
import * as tasksSchema from './schema/tasks.schema';

const POOL_MAX_CONNECTIONS = 10;
const POOL_CONNECTION_TIMEOUT_MS = 3_000;
const POOL_IDLE_TIMEOUT_MS = 30_000;

export const databaseSchema = {
  ...authSchema,
  ...listsSchema,
  ...tasksSchema,
};

export type AppDatabase = NodePgDatabase<typeof databaseSchema>;

export interface DatabaseConnection {
  db: AppDatabase;
  pool: Pool;
}

export function createDatabase(databaseUrl: string): DatabaseConnection {
  const pool = new Pool({
    connectionString: databaseUrl,
    max: POOL_MAX_CONNECTIONS,
    connectionTimeoutMillis: POOL_CONNECTION_TIMEOUT_MS,
    idleTimeoutMillis: POOL_IDLE_TIMEOUT_MS,
  });

  const db = drizzle(pool, { schema: databaseSchema });
  return { db, pool };
}
