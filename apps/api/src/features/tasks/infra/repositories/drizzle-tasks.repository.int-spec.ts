import { describe, expect, it } from 'vite-plus/test';

import { UniqueId } from '../../../../shared/domain/value-objects/unique-id.vo';
import { createTestDatabase, seedTestList } from '../../../../shared/infra/db/test-db.helper';
import { runTasksRepositoryContract } from '../../__tests__/tasks-repository.contract';
import { DrizzleListOwnershipChecker } from './drizzle-list-ownership-checker.repository';
import { DrizzleTasksRepository } from './drizzle-tasks.repository';

runTasksRepositoryContract('DrizzleTasksRepository', async () => {
  const connection = await createTestDatabase();
  return {
    repository: new DrizzleTasksRepository(connection.db),
    ownershipChecker: new DrizzleListOwnershipChecker(connection.db),
    seedList: (params) => seedTestList(connection, params),
    cleanup: () => connection.pool.end(),
  };
});

describe('DrizzleTasksRepository PostgreSQL concurrency', () => {
  it('assigns unique dense positions under concurrent createAtEnd and reorder via advisory lock', async () => {
    const connection = await createTestDatabase();
    try {
      const listId = UniqueId.create().toString();
      await seedTestList(connection, { userId: 'task-conc-user', listId });
      const repository = new DrizzleTasksRepository(connection.db);

      const created = await Promise.all(
        Array.from({ length: 8 }, (_, index) =>
          repository.createAtEnd({
            id: UniqueId.create().toString(),
            listId,
            title: `Task ${String(index)}`,
            description: null,
            priority: 'medium',
            dueDate: null,
          }),
        ),
      );

      const positions = created
        .map((item) => item.position)
        .sort((first, second) => first - second);
      expect(positions).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);

      const ids = created.map((item) => item.id);
      await Promise.all([
        repository.reorderByListId(listId, ids),
        repository.reorderByListId(listId, [...ids].reverse()),
      ]);

      const afterReorder = await repository.findByListId({ listId });
      expect(afterReorder.map((item) => item.position)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    } finally {
      await connection.pool.end();
    }
  });
});
