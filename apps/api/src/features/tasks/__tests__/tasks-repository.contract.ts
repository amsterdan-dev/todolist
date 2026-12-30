import { describe, expect, it } from 'vite-plus/test';

import { ListNotFoundError } from '../../../shared/domain/errors/list-not-found.error';
import { UniqueId } from '../../../shared/domain/value-objects/unique-id.vo';
import type { ListOwnershipChecker } from '../app/interfaces/list-ownership-checker.interface';
import type { TasksRepository } from '../app/interfaces/tasks-repository.interface';

export interface TasksContractContext {
  repository: TasksRepository;
  ownershipChecker: ListOwnershipChecker;
  seedList: (params: { userId: string; listId: string }) => Promise<void>;
  cleanup?: () => Promise<void>;
}

export function runTasksRepositoryContract(
  suiteName: string,
  createContext: () => Promise<TasksContractContext>,
): void {
  describe(`TasksRepository Contract (${suiteName})`, () => {
    it('creates, filters, updates, toggles status, reorders and deletes with ownership isolation', async () => {
      const ctx = await createContext();
      try {
        const listId = UniqueId.create().toString();
        await ctx.seedList({ userId: 'owner-1', listId });

        expect(await ctx.ownershipChecker.isOwnedByUser(listId, 'owner-1')).toBe(true);
        expect(await ctx.ownershipChecker.isOwnedByUser(listId, 'other-user')).toBe(false);

        const first = await ctx.repository.createAtEnd({
          id: UniqueId.create().toString(),
          listId,
          title: 'First task',
          description: 'Details',
          priority: 'high',
          dueDate: '2026-12-31',
        });
        const second = await ctx.repository.createAtEnd({
          id: UniqueId.create().toString(),
          listId,
          title: 'Second task',
          description: null,
          priority: 'low',
          dueDate: null,
        });

        expect(first.position).toBe(0);
        expect(second.position).toBe(1);
        expect(first.dueDate).toBe('2026-12-31');

        const completedAt = new Date('2026-12-30T15:00:00.000Z');
        const toggled = await ctx.repository.updateStatusForUser(
          first.id,
          'completed',
          completedAt,
        );
        expect(toggled?.status).toBe('completed');

        const highCompleted = await ctx.repository.findByListId({
          listId,
          status: 'completed',
          priority: 'high',
        });
        expect(highCompleted.map((item) => item.id)).toEqual([first.id]);

        const forbiddenUpdate = await ctx.repository.updateForUser({
          userId: 'other-user',
          taskId: second.id,
          title: 'Hijacked',
        });
        expect(forbiddenUpdate).toBeNull();

        const updated = await ctx.repository.updateForUser({
          userId: 'owner-1',
          taskId: second.id,
          title: 'Second updated',
          description: 'Added desc',
          priority: 'medium',
          dueDate: '2027-01-15',
        });
        expect(updated?.title).toBe('Second updated');
        expect(updated?.dueDate).toBe('2027-01-15');

        await ctx.repository.reorderByListId(listId, [second.id, first.id]);
        const ordered = await ctx.repository.findByListId({ listId });
        expect(ordered.map((item) => item.id)).toEqual([second.id, first.id]);

        expect(await ctx.repository.deleteForUser(first.id, 'other-user')).toBe(false);
        expect(await ctx.repository.deleteForUser(first.id, 'owner-1')).toBe(true);
        expect(await ctx.repository.findByIdForUser(first.id, 'owner-1')).toBeNull();
      } finally {
        await ctx.cleanup?.();
      }
    });

    it('maps missing parent list foreign key to ListNotFoundError on createAtEnd', async () => {
      const ctx = await createContext();
      try {
        await expect(
          ctx.repository.createAtEnd({
            id: UniqueId.create().toString(),
            listId: UniqueId.create().toString(),
            title: 'Orphan',
            description: null,
            priority: 'medium',
            dueDate: null,
          }),
        ).rejects.toThrow(ListNotFoundError);
      } finally {
        await ctx.cleanup?.();
      }
    });
  });
}
