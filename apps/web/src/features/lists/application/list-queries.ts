import { queryOptions } from '@tanstack/react-query';
import type { ListId } from '@/shared/kernel';
import type { ListRepository } from '../domain/list-repository';

export const listQueryKeys = {
  all: ['lists'] as const,
  summaries: () => ['lists', 'summaries'] as const,
  detail: (listId: ListId) => ['lists', 'detail', listId] as const,
};

export function listSummariesQueryOptions(repo: ListRepository) {
  return queryOptions({
    queryKey: listQueryKeys.summaries(),
    queryFn: () => repo.listSummaries(),
  });
}

export function listDetailQueryOptions(repo: ListRepository, listId: ListId) {
  return queryOptions({
    queryKey: listQueryKeys.detail(listId),
    queryFn: () => repo.getSummaryById(listId),
  });
}
