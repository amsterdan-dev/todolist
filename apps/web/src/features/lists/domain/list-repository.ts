import type { ListId } from '@/shared/kernel';
import type { CreateListPayload, ListSummary, TodoList, UpdateListPayload } from './todo-list';

export interface ListRepository {
  readonly listSummaries: () => Promise<readonly ListSummary[]>;
  readonly getSummaryById: (listId: ListId) => Promise<ListSummary>;
  readonly create: (payload: CreateListPayload) => Promise<TodoList>;
  readonly update: (payload: UpdateListPayload) => Promise<TodoList>;
  readonly reorder: (orderedListIds: readonly ListId[]) => Promise<void>;
  readonly remove: (listId: ListId) => Promise<void>;
}
