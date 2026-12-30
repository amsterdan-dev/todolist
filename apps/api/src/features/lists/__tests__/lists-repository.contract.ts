import { describe, expect, it } from 'vite-plus/test';

import { UniqueId } from '../../../shared/domain/value-objects/unique-id.vo';
import type { ListsRepository } from '../app/interfaces/lists-repository.interface';

export interface ListsContractContext {
  repository: ListsRepository;
  seedUser: (userId: string) => Promise<void>;
  seedTask: (params: { listId: string; status: 'pending' | 'completed' }) => Promise<void>;
  cleanup?: () => Promise<void>;
}

export function runListsRepositoryContract(
  suiteName: string,
  createContext: () => Promise<ListsContractContext>,
): void {
  describe(`ListsRepository Contract (${suiteName})`, () => {
    it('creates lists sequentially, aggregates task counts via seedTask and isolates users', async () => {
      const ctx = await createContext();
      try {
        await ctx.seedUser('user-a');
        await ctx.seedUser('user-b');

        const first = await ctx.repository.createAtEnd({
          id: UniqueId.create().toString(),
          userId: 'user-a',
          title: 'First',
          color: 'blue',
          illustration: 'rocket',
        });
        const second = await ctx.repository.createAtEnd({
          id: UniqueId.create().toString(),
          userId: 'user-a',
          title: 'Second',
          color: 'emerald',
          illustration: 'botanical',
        });
        await ctx.repository.createAtEnd({
          id: UniqueId.create().toString(),
          userId: 'user-b',
          title: 'Other User',
          color: 'rose',
          illustration: 'wave',
        });

        expect(first.position).toBe(0);
        expect(second.position).toBe(1);
        expect(first.illustration).toBe('rocket');

        await ctx.seedTask({ listId: first.id, status: 'pending' });
        await ctx.seedTask({ listId: first.id, status: 'completed' });
        await ctx.seedTask({ listId: first.id, status: 'completed' });

        const summariesA = await ctx.repository.findSummariesByUserId('user-a');
        expect(summariesA.map((item) => item.id)).toEqual([first.id, second.id]);
        expect(summariesA[0]?.totalTasks).toBe(3);
        expect(summariesA[0]?.pendingTasks).toBe(1);
        expect(summariesA[0]?.completedTasks).toBe(2);
        expect(summariesA[1]?.totalTasks).toBe(0);

        const idsA = await ctx.repository.findIdsByUserId('user-a');
        expect(new Set(idsA)).toEqual(new Set([first.id, second.id]));
      } finally {
        await ctx.cleanup?.();
      }
    });

    it('updates, reorders and deletes with strict ownership enforcement', async () => {
      const ctx = await createContext();
      try {
        await ctx.seedUser('user-a');
        await ctx.seedUser('user-b');

        const first = await ctx.repository.createAtEnd({
          id: UniqueId.create().toString(),
          userId: 'user-a',
          title: 'Alpha',
          color: 'slate',
          illustration: 'sunburst',
        });
        const second = await ctx.repository.createAtEnd({
          id: UniqueId.create().toString(),
          userId: 'user-a',
          title: 'Beta',
          color: 'amber',
          illustration: 'stars',
        });

        const forbiddenUpdate = await ctx.repository.updateByIdAndUserId({
          userId: 'user-b',
          listId: first.id,
          title: 'Hijacked',
        });
        expect(forbiddenUpdate).toBeNull();

        const updated = await ctx.repository.updateByIdAndUserId({
          userId: 'user-a',
          listId: first.id,
          title: 'Alpha Updated',
          color: 'violet',
          illustration: 'palette',
        });
        expect(updated?.title).toBe('Alpha Updated');
        expect(updated?.color).toBe('violet');
        expect(updated?.illustration).toBe('palette');

        await ctx.repository.reorderByUserId('user-a', [second.id, first.id]);
        const reordered = await ctx.repository.findSummariesByUserId('user-a');
        expect(reordered.map((item) => item.id)).toEqual([second.id, first.id]);
        expect(reordered.map((item) => item.position)).toEqual([0, 1]);

        expect(await ctx.repository.deleteByIdAndUserId('user-b', first.id)).toBe(false);
        expect(await ctx.repository.deleteByIdAndUserId('user-a', first.id)).toBe(true);
        expect(await ctx.repository.deleteByIdAndUserId('user-a', first.id)).toBe(false);
      } finally {
        await ctx.cleanup?.();
      }
    });
  });
}
