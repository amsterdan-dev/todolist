import { resolve } from 'node:path';

import { sql } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/node-postgres/migrator';

import type { DatabaseConnection } from './client';
import { createDatabase } from './client';
import { user } from './schema/auth.schema';
import { lists } from './schema/lists.schema';
import { tasks } from './schema/tasks.schema';

let migrated = false;

export async function createTestDatabase(): Promise<DatabaseConnection> {
  const url =
    process.env.DATABASE_URL ?? 'postgresql://postgres:docker@postgres-test:5432/todolist_test';
  const connection = createDatabase(url);
  if (!migrated) {
    await migrate(connection.db, { migrationsFolder: resolve(process.cwd(), 'migrations') });
    migrated = true;
  }
  await connection.db.execute(
    sql`TRUNCATE TABLE "tasks", "lists", "session", "account", "verification", "user" CASCADE`,
  );
  return connection;
}

export async function seedTestUser(connection: DatabaseConnection, userId: string): Promise<void> {
  await connection.db
    .insert(user)
    .values({
      id: userId,
      name: `User ${userId}`,
      email: `${userId}@test.local`,
      emailVerified: false,
    })
    .onConflictDoNothing();
}

export async function seedTestList(
  connection: DatabaseConnection,
  params: { userId: string; listId: string; position?: number },
): Promise<void> {
  await seedTestUser(connection, params.userId);
  await connection.db.insert(lists).values({
    id: params.listId,
    userId: params.userId,
    title: 'Seeded List',
    color: 'slate',
    illustration: 'sunburst',
    position: params.position ?? 0,
  });
}

export async function seedTestTask(
  connection: DatabaseConnection,
  params: { id: string; listId: string; status: 'pending' | 'completed'; position: number },
): Promise<void> {
  await connection.db.insert(tasks).values({
    id: params.id,
    listId: params.listId,
    title: 'Seeded Task',
    status: params.status,
    priority: 'medium',
    completedAt: params.status === 'completed' ? new Date() : null,
    position: params.position,
  });
}
