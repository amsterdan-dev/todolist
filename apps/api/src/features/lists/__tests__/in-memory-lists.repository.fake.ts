import type { ListRecord, ListSummaryDto } from '../app/dtos/list.dto';
import type {
  CreateListParams,
  ListsRepository,
  UpdateListParams,
} from '../app/interfaces/lists-repository.interface';

export interface SeededTaskEntry {
  listId: string;
  status: 'pending' | 'completed';
}

export class InMemoryListsRepositoryFake implements ListsRepository {
  readonly items: ListRecord[] = [];
  readonly seededTasks: SeededTaskEntry[] = [];

  seedTask(entry: SeededTaskEntry): void {
    this.seededTasks.push(entry);
  }

  async findSummariesByUserId(userId: string): Promise<ListSummaryDto[]> {
    return this.items
      .filter((item) => item.userId === userId)
      .sort((first, second) => first.position - second.position)
      .map((item) => {
        const listTasks = this.seededTasks.filter((task) => task.listId === item.id);
        const completedTasks = listTasks.filter((task) => task.status === 'completed').length;
        return {
          ...item,
          totalTasks: listTasks.length,
          completedTasks,
          pendingTasks: listTasks.length - completedTasks,
        };
      });
  }

  async findIdsByUserId(userId: string): Promise<string[]> {
    return this.items.filter((item) => item.userId === userId).map((item) => item.id);
  }

  async createAtEnd(params: CreateListParams): Promise<ListRecord> {
    const userItems = this.items.filter((item) => item.userId === params.userId);
    const maxPos = userItems.reduce((acc, item) => Math.max(acc, item.position), -1);
    const now = new Date();
    const record: ListRecord = {
      ...params,
      position: maxPos + 1,
      createdAt: now,
      updatedAt: now,
    };
    this.items.push(record);
    return { ...record };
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
    return { ...found };
  }

  async reorderByUserId(userId: string, orderedListIds: string[]): Promise<void> {
    orderedListIds.forEach((id, index) => {
      const found = this.items.find((item) => item.id === id && item.userId === userId);
      if (found) {
        found.position = index;
        found.updatedAt = new Date();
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
