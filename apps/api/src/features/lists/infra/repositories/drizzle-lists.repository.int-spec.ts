import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vite-plus/test';

import { UniqueId } from '../../../../shared/domain/value-objects/unique-id.vo';
import { tasks } from '../../../../shared/infra/db/schema/tasks.schema';
import {
  createTestDatabase,
  seedTestTask,
  seedTestUser,
} from '../../../../shared/infra/db/test-db.helper';
import { runListsRepositoryContract } from '../../__tests__/lists-repository.contract';
import { DrizzleListsRepository } from './drizzle-lists.repository';

runListsRepositoryContract('DrizzleListsRepository', async () => {
  const connection = await createTestDatabase();
  let taskPosition = 0;
  return {
    repository: new DrizzleListsRepository(connection.db),
    seedUser: (userId) => seedTestUser(connection, userId),
    seedTask: async ({ listId, status }) => {
      await seedTestTask(connection, {
        id: UniqueId.create().toString(),
        listId,
        status,
        position: taskPosition++,
      });
    },
    cleanup: () => connection.pool.end(),
  };
});

describe('DrizzleListsRepository PostgreSQL concurrency and cascade', () => {
  it('assigns unique dense positions under concurrent createAtEnd and reorder via advisory lock', async () => {
    const connection = await createTestDatabase();
    try {
      await seedTestUser(connection, 'concurrent-user');
      const repository = new DrizzleListsRepository(connection.db);

      const created = await Promise.all(
        Array.from({ length: 8 }, (_, index) =>
          repository.createAtEnd({
            id: UniqueId.create().toString(),
            userId: 'concurrent-user',
            title: `List ${String(index)}`,
            color: 'blue',
            illustration: 'stars',
          }),
        ),
      );

      const positions = created
        .map((item) => item.position)
        .sort((first, second) => first - second);
      expect(positions).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);

      const ids = created.map((item) => item.id);
      const reversed = [...ids].reverse();
      await Promise.all([
        repository.reorderByUserId('concurrent-user', ids),
        repository.reorderByUserId('concurrent-user', reversed),
      ]);

      const afterReorder = await repository.findSummariesByUserId('concurrent-user');
      expect(afterReorder.map((item) => item.position)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    } finally {
      await connection.pool.end();
    }
  });

  it('cascades task deletion when deleting parent list (ON DELETE CASCADE)', async () => {
    const connection = await createTestDatabase();
    try {
      await seedTestUser(connection, 'cascade-user');
      const repository = new DrizzleListsRepository(connection.db);
      const list = await repository.createAtEnd({
        id: UniqueId.create().toString(),
        userId: 'cascade-user',
        title: 'Cascade',
        color: 'rose',
        illustration: 'lightning',
      });
      await seedTestTask(connection, {
        id: UniqueId.create().toString(),
        listId: list.id,
        status: 'pending',
        position: 0,
      });

      expect(await repository.deleteByIdAndUserId('cascade-user', list.id)).toBe(true);
      const remaining = await connection.db.select().from(tasks).where(eq(tasks.listId, list.id));
      expect(remaining).toHaveLength(0);
    } finally {
      await connection.pool.end();
    }
  });
});
