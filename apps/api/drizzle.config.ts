import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'postgresql',
  schema: [
    './src/shared/infra/db/schema/auth.schema.ts',
    './src/shared/infra/db/schema/lists.schema.ts',
    './src/shared/infra/db/schema/tasks.schema.ts',
  ],
  out: './migrations',
  dbCredentials: {
    url: process.env.DATABASE_URL ?? 'postgresql://postgres:docker@postgres:5432/todolist',
  },
});
