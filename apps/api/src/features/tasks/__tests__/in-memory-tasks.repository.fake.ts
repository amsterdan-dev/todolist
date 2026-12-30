import { ListNotFoundError } from '../../../shared/domain/errors/list-not-found.error';
import type { TaskRecord, TaskStatusValue } from '../app/dtos/task.dto';
import type { ListOwnershipChecker } from '../app/interfaces/list-ownership-checker.interface';
import type {
  CreateTaskParams,
  FindTasksParams,
  TasksRepository,
  UpdateTaskParams,
} from '../app/interfaces/tasks-repository.interface';

export class InMemoryTasksRepositoryFake implements TasksRepository, ListOwnershipChecker {
  readonly items: TaskRecord[] = [];
  private readonly listOwners = new Map<string, string>();

  registerList(listId: string, userId: string): void {
    this.listOwners.set(listId, userId);
  }

  unregisterList(listId: string): void {
    this.listOwners.delete(listId);
  }

  async isOwnedByUser(listId: string, userId: string): Promise<boolean> {
    return this.listOwners.get(listId) === userId;
  }

  async findByListId(params: FindTasksParams): Promise<TaskRecord[]> {
    return this.items
      .filter((item) => item.listId === params.listId)
      .filter((item) => (params.status ? item.status === params.status : true))
      .filter((item) => (params.priority ? item.priority === params.priority : true))
      .sort((first, second) => first.position - second.position)
      .map((item) => ({ ...item }));
  }

  async findIdsByListId(listId: string): Promise<string[]> {
    return this.items.filter((item) => item.listId === listId).map((item) => item.id);
  }

  async findByIdForUser(taskId: string, userId: string): Promise<TaskRecord | null> {
    const found = this.items.find((item) => item.id === taskId);
    if (!found || this.listOwners.get(found.listId) !== userId) {
      return null;
    }
    return { ...found };
  }

  async createAtEnd(params: CreateTaskParams): Promise<TaskRecord> {
    if (!this.listOwners.has(params.listId)) {
      throw new ListNotFoundError(params.listId);
    }
    const listItems = this.items.filter((item) => item.listId === params.listId);
    const maxPos = listItems.reduce((acc, item) => Math.max(acc, item.position), -1);
    const now = new Date();
    const record: TaskRecord = {
      ...params,
      status: 'pending',
      completedAt: null,
      position: maxPos + 1,
      createdAt: now,
      updatedAt: now,
    };
    this.items.push(record);
    return { ...record };
  }

  async updateForUser(params: UpdateTaskParams): Promise<TaskRecord | null> {
    const found = this.items.find((item) => item.id === params.taskId);
    if (!found || this.listOwners.get(found.listId) !== params.userId) {
      return null;
    }
    if (params.title !== undefined) {
      found.title = params.title;
    }
    if (params.description !== undefined) {
      found.description = params.description;
    }
    if (params.priority !== undefined) {
      found.priority = params.priority;
    }
    if (params.dueDate !== undefined) {
      found.dueDate = params.dueDate;
    }
    found.updatedAt = new Date();
    return { ...found };
  }

  async updateStatusForUser(
    taskId: string,
    status: TaskStatusValue,
    completedAt: Date | null,
  ): Promise<TaskRecord | null> {
    const found = this.items.find((item) => item.id === taskId);
    if (!found) {
      return null;
    }
    found.status = status;
    found.completedAt = completedAt;
    found.updatedAt = new Date();
    return { ...found };
  }

  async reorderByListId(listId: string, orderedTaskIds: string[]): Promise<void> {
    orderedTaskIds.forEach((id, index) => {
      const found = this.items.find((item) => item.id === id && item.listId === listId);
      if (found) {
        found.position = index;
        found.updatedAt = new Date();
      }
    });
  }

  async deleteForUser(taskId: string, userId: string): Promise<boolean> {
    const index = this.items.findIndex(
      (item) => item.id === taskId && this.listOwners.get(item.listId) === userId,
    );
    if (index === -1) {
      return false;
    }
    this.items.splice(index, 1);
    return true;
  }
}
