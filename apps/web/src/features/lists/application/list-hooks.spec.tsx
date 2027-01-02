import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vite-plus/test';
import { parseListId } from '@/shared/kernel';
import { createTestQueryClient } from '@/test/render-with-providers';
import type { ListRepository } from '../domain/list-repository';
import type { ListSummary } from '../domain/todo-list';
import { listDetailQueryOptions, listQueryKeys } from './list-queries';
import { ListRepositoryProvider, useListRepository } from './list-repository-context';
import {
  useCreateList,
  useDeleteList,
  useListSummaries,
  useReorderLists,
  useUpdateList,
} from './use-list-mutations';

const ID_1 = parseListId('01900000-0000-7000-8000-000000000001')!;
const sampleSummary: ListSummary = {
  id: ID_1,
  title: 'Trabalho',
  color: 'blue',
  illustration: 'rocket',
  position: 0,
  createdAt: '2027-01-02T10:00:00Z',
  updatedAt: '2027-01-02T10:00:00Z',
  totalTasks: 4,
  completedTasks: 2,
};

function makeFakeRepo(): ListRepository {
  return {
    listSummaries: vi.fn(async () => [sampleSummary]),
    getSummaryById: vi.fn(async () => sampleSummary),
    create: vi.fn(async () => sampleSummary),
    update: vi.fn(async () => sampleSummary),
    reorder: vi.fn(async () => {}),
    remove: vi.fn(async () => {}),
  };
}

describe('lists application hooks', () => {
  it('throws when useListRepository is called outside ListRepositoryProvider', () => {
    expect(() => renderHook(() => useListRepository())).toThrow(
      'useListRepository must be used inside ListRepositoryProvider',
    );
  });

  it('executes queries and mutations against ListRepository port and invalidates lists cache', async () => {
    const repo = makeFakeRepo();
    const queryClient = createTestQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>
        <ListRepositoryProvider repository={repo}>{children}</ListRepositoryProvider>
      </QueryClientProvider>
    );

    const detail = await queryClient.fetchQuery(listDetailQueryOptions(repo, ID_1));
    expect(detail).toEqual(sampleSummary);

    const { result } = renderHook(
      () => ({
        summaries: useListSummaries(),
        create: useCreateList(),
        update: useUpdateList(),
        reorder: useReorderLists(),
        remove: useDeleteList(),
      }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.summaries.data).toEqual([sampleSummary]));

    await act(async () => {
      await result.current.create.mutateAsync({ title: 'Nova' });
      await result.current.update.mutateAsync({
        listId: ID_1,
        title: 'Editada',
        color: 'rose',
        illustration: 'stars',
      });
      await result.current.reorder.mutateAsync([ID_1]);
      await result.current.remove.mutateAsync(ID_1);
    });

    expect(repo.create).toHaveBeenCalledTimes(1);
    expect(repo.update).toHaveBeenCalledTimes(1);
    expect(repo.reorder).toHaveBeenCalledWith([ID_1]);
    expect(repo.remove).toHaveBeenCalledWith(ID_1);
    expect(invalidateSpy).toHaveBeenCalledTimes(4);
    for (const call of invalidateSpy.mock.calls) {
      expect(call[0]).toEqual({ queryKey: listQueryKeys.all });
    }
  });
});
