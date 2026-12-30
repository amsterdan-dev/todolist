import { describe, expect, it } from 'vite-plus/test';

import { ListNotFoundError } from '../../../../shared/domain/errors/list-not-found.error';
import { UniqueId } from '../../../../shared/domain/value-objects/unique-id.vo';
import { InvalidTaskReorderError } from '../../domain/errors/invalid-task-reorder.error';
import { InvalidTaskStatusError } from '../../domain/errors/invalid-task-status.error';
import { TaskNotFoundError } from '../../domain/errors/task-not-found.error';
import type { TaskRecord, TaskStatusValue } from '../dtos/task.dto';
import type { ListOwnershipChecker } from '../interfaces/list-ownership-checker.interface';
import type {
  CreateTaskParams,
  FindTasksParams,
  TasksRepository,
  UpdateTaskParams,
} from '../interfaces/tasks-repository.interface';
import { CreateTaskUseCase } from './create-task.usecase';
import { DeleteTaskUseCase } from './delete-task.usecase';
import { ListTasksByListUseCase } from './list-tasks-by-list.usecase';
import { ReorderTasksUseCase } from './reorder-tasks.usecase';
import { ToggleTaskStatusUseCase } from './toggle-task-status.usecase';
import { UpdateTaskUseCase } from './update-task.usecase';

class FakeOwnershipChecker implements ListOwnershipChecker {
  private readonly owned = new Set<string>();

  allow(listId: string, userId: string): void {
    this.owned.add(`${userId}:${listId}`);
  }

  async isOwnedByUser(listId: string, userId: string): Promise<boolean> {
    return this.owned.has(`${userId}:${listId}`);
  }
}

class InMemoryTasksRepository implements TasksRepository {
  readonly items: TaskRecord[] = [];
  private readonly checker: FakeOwnershipChecker;
  forceNullStatusUpdate = false;

  constructor(checker: FakeOwnershipChecker) {
    this.checker = checker;
  }

  async findByListId(params: FindTasksParams): Promise<TaskRecord[]> {
    return this.items
      .filter((item) => item.listId === params.listId)
      .sort((first, second) => first.position - second.position);
  }

  async findIdsByListId(listId: string): Promise<string[]> {
    return this.items.filter((item) => item.listId === listId).map((item) => item.id);
  }

  async findByIdForUser(taskId: string, userId: string): Promise<TaskRecord | null> {
    const found = this.items.find((item) => item.id === taskId);
    if (!found) {
      return null;
    }
    const owned = await this.checker.isOwnedByUser(found.listId, userId);
    return owned ? found : null;
  }

  async createAtEnd(params: CreateTaskParams): Promise<TaskRecord> {
    const listItems = this.items.filter((item) => item.listId === params.listId);
    const now = new Date();
    const record: TaskRecord = {
      ...params,
      status: 'pending',
      completedAt: null,
      position: listItems.length,
      createdAt: now,
      updatedAt: now,
    };
    this.items.push(record);
    return record;
  }

  async updateForUser(params: UpdateTaskParams): Promise<TaskRecord | null> {
    const found = await this.findByIdForUser(params.taskId, params.userId);
    if (!found) {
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
    return found;
  }

  async updateStatusForUser(
    taskId: string,
    status: TaskStatusValue,
    completedAt: Date | null,
  ): Promise<TaskRecord | null> {
    if (this.forceNullStatusUpdate) {
      return null;
    }
    const found = this.items.find((item) => item.id === taskId);
    if (!found) {
      return null;
    }
    found.status = status;
    found.completedAt = completedAt;
    found.updatedAt = new Date();
    return found;
  }

  async reorderByListId(listId: string, orderedTaskIds: string[]): Promise<void> {
    orderedTaskIds.forEach((id, index) => {
      const found = this.items.find((item) => item.id === id && item.listId === listId);
      if (found) {
        found.position = index;
      }
    });
  }

  async deleteForUser(taskId: string, userId: string): Promise<boolean> {
    const found = await this.findByIdForUser(taskId, userId);
    if (!found) {
      return false;
    }
    const index = this.items.indexOf(found);
    this.items.splice(index, 1);
    return true;
  }
}

describe('Tasks UseCases', () => {
  it('runs full task lifecycle with ownership checks and filters', async () => {
    const listId = UniqueId.create().toString();
    const checker = new FakeOwnershipChecker();
    checker.allow(listId, 'user-1');
    const repo = new InMemoryTasksRepository(checker);

    const createTask = new CreateTaskUseCase(repo, checker);
    const listTasks = new ListTasksByListUseCase(repo, checker);
    const updateTask = new UpdateTaskUseCase(repo);
    const toggleTask = new ToggleTaskStatusUseCase(repo);
    const reorderTasks = new ReorderTasksUseCase(repo, checker);
    const deleteTask = new DeleteTaskUseCase(repo);

    const first = await createTask.execute({
      userId: 'user-1',
      listId,
      title: '  Buy milk  ',
      description: '   ',
    });
    const second = await createTask.execute({
      userId: 'user-1',
      listId,
      title: 'Ship app',
      description: '  Deploy to Railway  ',
      priority: 'high',
      dueDate: '2026-12-31',
    });

    expect(first.description).toBeNull();
    expect(second.description).toBe('Deploy to Railway');

    const updated = await updateTask.execute({
      userId: 'user-1',
      taskId: first.id,
      title: 'Buy oat milk',
      description: '  2L  ',
      priority: 'low',
      dueDate: null,
    });
    expect(updated.description).toBe('2L');

    const noOpUpdate = await updateTask.execute({ userId: 'user-1', taskId: first.id });
    expect(noOpUpdate.description).toBe('2L');

    const clearedDesc = await updateTask.execute({
      userId: 'user-1',
      taskId: first.id,
      description: '   ',
    });
    expect(clearedDesc.description).toBeNull();

    const completed = await toggleTask.execute({ userId: 'user-1', taskId: first.id });
    expect(completed.status).toBe('completed');
    expect(completed.completedAt).toBeInstanceOf(Date);

    const reopened = await toggleTask.execute({ userId: 'user-1', taskId: first.id });
    expect(reopened.status).toBe('pending');
    expect(reopened.completedAt).toBeNull();

    await reorderTasks.execute({
      userId: 'user-1',
      listId,
      orderedTaskIds: [second.id, first.id],
    });
    const listed = await listTasks.execute({
      userId: 'user-1',
      listId,
      status: 'pending',
      priority: 'high',
    });
    expect(listed.map((item) => item.id)).toEqual([second.id, first.id]);

    await deleteTask.execute({ userId: 'user-1', taskId: first.id });
    expect(await listTasks.execute({ userId: 'user-1', listId })).toHaveLength(1);
  });

  it('rejects unauthorized access, invalid filter status and invalid reorders', async () => {
    const listId = UniqueId.create().toString();
    const otherTaskId = UniqueId.create().toString();
    const checker = new FakeOwnershipChecker();
    checker.allow(listId, 'user-1');
    const repo = new InMemoryTasksRepository(checker);

    const createTask = new CreateTaskUseCase(repo, checker);
    const listTasks = new ListTasksByListUseCase(repo, checker);
    const updateTask = new UpdateTaskUseCase(repo);
    const toggleTask = new ToggleTaskStatusUseCase(repo);
    const reorderTasks = new ReorderTasksUseCase(repo, checker);
    const deleteTask = new DeleteTaskUseCase(repo);

    await expect(
      createTask.execute({ userId: 'user-2', listId, title: 'Blocked' }),
    ).rejects.toThrow(ListNotFoundError);
    await expect(listTasks.execute({ userId: 'user-2', listId })).rejects.toThrow(
      ListNotFoundError,
    );
    await expect(
      listTasks.execute({ userId: 'user-1', listId, status: 'bad' as never }),
    ).rejects.toThrow(InvalidTaskStatusError);
    await expect(
      reorderTasks.execute({ userId: 'user-2', listId, orderedTaskIds: [] }),
    ).rejects.toThrow(ListNotFoundError);

    const created = await createTask.execute({ userId: 'user-1', listId, title: 'One' });

    await expect(
      updateTask.execute({ userId: 'user-2', taskId: created.id, title: 'Nope' }),
    ).rejects.toThrow(TaskNotFoundError);
    await expect(toggleTask.execute({ userId: 'user-2', taskId: created.id })).rejects.toThrow(
      TaskNotFoundError,
    );
    await expect(deleteTask.execute({ userId: 'user-2', taskId: created.id })).rejects.toThrow(
      TaskNotFoundError,
    );

    repo.forceNullStatusUpdate = true;
    await expect(toggleTask.execute({ userId: 'user-1', taskId: created.id })).rejects.toThrow(
      TaskNotFoundError,
    );
    repo.forceNullStatusUpdate = false;

    await expect(
      reorderTasks.execute({ userId: 'user-1', listId, orderedTaskIds: [] }),
    ).rejects.toThrow(InvalidTaskReorderError);
    await expect(
      reorderTasks.execute({ userId: 'user-1', listId, orderedTaskIds: [created.id, created.id] }),
    ).rejects.toThrow(InvalidTaskReorderError);
    await expect(
      reorderTasks.execute({ userId: 'user-1', listId, orderedTaskIds: [otherTaskId] }),
    ).rejects.toThrow(InvalidTaskReorderError);
  });
});
