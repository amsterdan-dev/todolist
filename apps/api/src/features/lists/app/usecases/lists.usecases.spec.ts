import { describe, expect, it } from 'vite-plus/test';

import { ListNotFoundError } from '../../../../shared/domain/errors/list-not-found.error';
import { UniqueId } from '../../../../shared/domain/value-objects/unique-id.vo';
import { InvalidListReorderError } from '../../domain/errors/invalid-list-reorder.error';
import type { ListRecord, ListSummaryDto } from '../dtos/list.dto';
import type {
  CreateListParams,
  ListsRepository,
  UpdateListParams,
} from '../interfaces/lists-repository.interface';
import { CreateListUseCase } from './create-list.usecase';
import { DeleteListUseCase } from './delete-list.usecase';
import { ListUserListsUseCase } from './list-user-lists.usecase';
import { ReorderListsUseCase } from './reorder-lists.usecase';
import { UpdateListUseCase } from './update-list.usecase';

class InMemoryListsRepository implements ListsRepository {
  readonly items: ListRecord[] = [];

  async findSummariesByUserId(userId: string): Promise<ListSummaryDto[]> {
    return this.items
      .filter((item) => item.userId === userId)
      .sort((first, second) => first.position - second.position)
      .map((item) => ({ ...item, totalTasks: 0, pendingTasks: 0, completedTasks: 0 }));
  }

  async findIdsByUserId(userId: string): Promise<string[]> {
    return this.items.filter((item) => item.userId === userId).map((item) => item.id);
  }

  async createAtEnd(params: CreateListParams): Promise<ListRecord> {
    const userItems = this.items.filter((item) => item.userId === params.userId);
    const now = new Date();
    const record: ListRecord = {
      ...params,
      position: userItems.length,
      createdAt: now,
      updatedAt: now,
    };
    this.items.push(record);
    return record;
  }

  async updateByIdAndUserId(params: UpdateListParams): Promise<ListRecord | null> {
    const found = this.items.find(
      (item) => item.id === params.listId && item.userId === params.userId,
    );
    if (!found) {
      return null;
    }
    if (params.title !== undefined) {
      found.title = params.title;
    }
    if (params.color !== undefined) {
      found.color = params.color;
    }
    if (params.illustration !== undefined) {
      found.illustration = params.illustration;
    }
    found.updatedAt = new Date();
    return found;
  }

  async reorderByUserId(userId: string, orderedListIds: string[]): Promise<void> {
    orderedListIds.forEach((id, index) => {
      const found = this.items.find((item) => item.id === id && item.userId === userId);
      if (found) {
        found.position = index;
      }
    });
  }

  async deleteByIdAndUserId(userId: string, listId: string): Promise<boolean> {
    const index = this.items.findIndex((item) => item.id === listId && item.userId === userId);
    if (index === -1) {
      return false;
    }
    this.items.splice(index, 1);
    return true;
  }
}

describe('Lists UseCases', () => {
  it('creates, lists, updates, reorders and deletes user lists', async () => {
    const repo = new InMemoryListsRepository();
    const createList = new CreateListUseCase(repo);
    const listUserLists = new ListUserListsUseCase(repo);
    const updateList = new UpdateListUseCase(repo);
    const reorderLists = new ReorderListsUseCase(repo);
    const deleteList = new DeleteListUseCase(repo);

    const first = await createList.execute({ userId: 'user-1', title: '  Inbox  ' });
    const second = await createList.execute({
      userId: 'user-1',
      title: 'Work',
      color: 'violet',
      illustration: 'rocket',
    });

    expect(first.title).toBe('Inbox');
    expect(first.color).toBe('slate');
    expect(first.illustration).toBe('sunburst');
    expect(second.position).toBe(1);

    const updated = await updateList.execute({
      userId: 'user-1',
      listId: first.id,
      title: 'Personal',
      color: 'emerald',
      illustration: 'botanical',
    });
    expect(updated.title).toBe('Personal');
    expect(updated.illustration).toBe('botanical');

    const partialUpdate = await updateList.execute({
      userId: 'user-1',
      listId: first.id,
    });
    expect(partialUpdate.title).toBe('Personal');

    await reorderLists.execute({ userId: 'user-1', orderedListIds: [second.id, first.id] });
    const summaries = await listUserLists.execute('user-1');
    expect(summaries.map((item) => item.id)).toEqual([second.id, first.id]);

    await deleteList.execute({ userId: 'user-1', listId: first.id });
    expect(await listUserLists.execute('user-1')).toHaveLength(1);
  });

  it('throws domain errors for unknown lists and invalid reorders', async () => {
    const repo = new InMemoryListsRepository();
    const createList = new CreateListUseCase(repo);
    const updateList = new UpdateListUseCase(repo);
    const reorderLists = new ReorderListsUseCase(repo);
    const deleteList = new DeleteListUseCase(repo);

    const created = await createList.execute({ userId: 'user-1', title: 'Only' });
    const otherId = UniqueId.create().toString();

    await expect(
      updateList.execute({ userId: 'user-2', listId: created.id, title: 'Hijack' }),
    ).rejects.toThrow(ListNotFoundError);
    await expect(deleteList.execute({ userId: 'user-2', listId: created.id })).rejects.toThrow(
      ListNotFoundError,
    );
    await expect(reorderLists.execute({ userId: 'user-1', orderedListIds: [] })).rejects.toThrow(
      InvalidListReorderError,
    );
    await expect(
      reorderLists.execute({ userId: 'user-1', orderedListIds: [created.id, created.id] }),
    ).rejects.toThrow(InvalidListReorderError);
    await expect(
      reorderLists.execute({ userId: 'user-1', orderedListIds: [otherId] }),
    ).rejects.toThrow(InvalidListReorderError);
  });
});
