import { fileURLToPath } from 'node:url';

import { eq } from 'drizzle-orm';
import pino from 'pino';

import { makeListsUseCases } from '../features/lists/infra/factories/lists.factory';
import { makeTasksUseCases } from '../features/tasks/infra/factories/tasks.factory';
import { createAuth } from '../shared/infra/auth/better-auth';
import type { ApiEnv } from '../shared/infra/config/env';
import { parseApiEnv } from '../shared/infra/config/env';
import type { AppDatabase } from '../shared/infra/db/client';
import { createDatabase } from '../shared/infra/db/client';
import { user } from '../shared/infra/db/schema/auth.schema';

export const DEMO_USER = {
  name: 'Demo User',
  email: 'demo@todolist.dev',
  password: 'DemoPassword123!',
};

const SEED_LISTS = [
  {
    title: 'Lançamento da v1',
    color: 'violet' as const,
    illustration: 'rocket' as const,
    tasks: [
      {
        title: 'Revisar testes de contrato no PostgreSQL',
        priority: 'high' as const,
        dueDate: '2026-12-31',
      },
      {
        title: 'Publicar imagens no GHCR e validar staging',
        priority: 'medium' as const,
        dueDate: null,
      },
    ],
  },
  {
    title: 'Estudos de Engenharia',
    color: 'emerald' as const,
    illustration: 'books' as const,
    tasks: [
      {
        title: 'Praticar Clean Architecture + Object Calisthenics',
        priority: 'medium' as const,
        dueDate: null,
      },
    ],
  },
  {
    title: 'Ideias Criativas',
    color: 'amber' as const,
    illustration: 'stars' as const,
    tasks: [
      {
        title: 'Explorar animações de hover nas 15 ilustrações SVG',
        priority: 'low' as const,
        dueDate: null,
      },
    ],
  },
];

export function assertSeedAllowed(env: Pick<ApiEnv, 'APP_ENV' | 'ALLOW_DB_SEED'>): void {
  if (env.APP_ENV === 'production') {
    throw new Error('Refusing to run db:seed when APP_ENV=production.');
  }
  if (env.ALLOW_DB_SEED !== 'true') {
    throw new Error('Refusing to run db:seed unless ALLOW_DB_SEED=true.');
  }
}

async function ensureDemoUser(db: AppDatabase, env: ApiEnv): Promise<string> {
  const existing = await db.select().from(user).where(eq(user.email, DEMO_USER.email)).limit(1);
  if (existing[0]) {
    return existing[0].id;
  }
  const auth = createAuth(db, env);
  const created = await auth.api.signUpEmail({
    body: {
      name: DEMO_USER.name,
      email: DEMO_USER.email,
      password: DEMO_USER.password,
    },
  });
  return created.user.id;
}

async function seedSingleList(
  listsUc: ReturnType<typeof makeListsUseCases>,
  tasksUc: ReturnType<typeof makeTasksUseCases>,
  userId: string,
  seedList: (typeof SEED_LISTS)[number],
): Promise<void> {
  const createdList = await listsUc.createList.execute({
    userId,
    title: seedList.title,
    color: seedList.color,
    illustration: seedList.illustration,
  });
  for (const seedTask of seedList.tasks) {
    await tasksUc.createTask.execute({
      userId,
      listId: createdList.id,
      title: seedTask.title,
      priority: seedTask.priority,
      dueDate: seedTask.dueDate,
    });
  }
}

export async function seedDatabase(
  db: AppDatabase,
  env: ApiEnv,
): Promise<{ userId: string; listsCount: number }> {
  assertSeedAllowed(env);
  const userId = await ensureDemoUser(db, env);
  const listsUc = makeListsUseCases(db);
  const tasksUc = makeTasksUseCases(db);

  const existingLists = await listsUc.listUserLists.execute(userId);
  if (existingLists.length > 0) {
    return { userId, listsCount: existingLists.length };
  }

  for (const seedList of SEED_LISTS) {
    await seedSingleList(listsUc, tasksUc, userId, seedList);
  }

  return { userId, listsCount: SEED_LISTS.length };
}

async function runCli(): Promise<void> {
  const env = parseApiEnv();
  const logger = pino({ level: env.LOG_LEVEL });
  const { db, pool } = createDatabase(env.DATABASE_URL);
  try {
    const result = await seedDatabase(db, env);
    logger.info(result, 'Database seeded idempotently');
  } finally {
    await pool.end();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  void runCli().catch((error: unknown) => {
    const logger = pino({ level: 'info' });
    logger.error({ err: error }, 'Database seed failed');
    process.exit(1);
  });
}
