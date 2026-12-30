import { createAuthProcedures } from '../features/auth/infra/http/auth.procedures';
import { createListsProcedures } from '../features/lists/infra/http/lists.procedures';
import { createTasksProcedures } from '../features/tasks/infra/http/tasks.procedures';
import type { ApiEnv } from '../shared/infra/config/env';
import type { AppDatabase } from '../shared/infra/db/client';
import { publicOs } from '../shared/infra/http/orpc-base';

export function createAppRouter(db: AppDatabase, env: ApiEnv) {
  return publicOs.router({
    auth: createAuthProcedures(env),
    lists: createListsProcedures(db),
    tasks: createTasksProcedures(db),
  });
}

export type AppRouter = ReturnType<typeof createAppRouter>;
