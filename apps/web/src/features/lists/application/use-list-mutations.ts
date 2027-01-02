import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ListId } from '@/shared/kernel';
import type { CreateListPayload, UpdateListPayload } from '../domain/todo-list';
import { listQueryKeys, listSummariesQueryOptions } from './list-queries';
import { useListRepository } from './list-repository-context';

export function useListSummaries() {
  const repo = useListRepository();
  return useQuery(listSummariesQueryOptions(repo));
}

export function useCreateList() {
  const repo = useListRepository();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateListPayload) => repo.create(payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: listQueryKeys.all }),
  });
}

export function useUpdateList() {
  const repo = useListRepository();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateListPayload) => repo.update(payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: listQueryKeys.all }),
  });
}

export function useReorderLists() {
  const repo = useListRepository();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (orderedIds: readonly ListId[]) => repo.reorder(orderedIds),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: listQueryKeys.all }),
  });
}

export function useDeleteList() {
  const repo = useListRepository();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (listId: ListId) => repo.remove(listId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: listQueryKeys.all }),
  });
}
