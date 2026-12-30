import { UniqueId } from '../../../shared/domain/value-objects/unique-id.vo';
import type { TaskPriority, TaskStatus } from '../domain/entities/task-options';
import type { TaskSnapshot } from '../domain/entities/task-types';
import { Task } from '../domain/entities/task.entity';

export class TaskBuilder {
  private snapshot: TaskSnapshot;

  private constructor() {
    const now = new Date('2026-12-30T12:00:00.000Z');
    this.snapshot = {
      id: UniqueId.create().toString(),
      listId: UniqueId.create().toString(),
      title: 'Default Task',
      description: null,
      status: 'pending',
      priority: 'medium',
      dueDate: null,
      completedAt: null,
      position: 0,
      createdAt: now,
      updatedAt: now,
    };
  }

  static aTask(): TaskBuilder {
    return new TaskBuilder();
  }

  withListId(listId: string): this {
    this.snapshot.listId = listId;
    return this;
  }

  withTitle(title: string): this {
    this.snapshot.title = title;
    return this;
  }

  withDescription(description: string | null): this {
    this.snapshot.description = description;
    return this;
  }

  withPriority(priority: TaskPriority): this {
    this.snapshot.priority = priority;
    return this;
  }

  withDueDate(dueDate: string | null): this {
    this.snapshot.dueDate = dueDate;
    return this;
  }

  withStatus(status: TaskStatus, completedAt: Date | null = null): this {
    this.snapshot.status = status;
    this.snapshot.completedAt = status === 'completed' ? (completedAt ?? new Date()) : null;
    return this;
  }

  withPosition(position: number): this {
    this.snapshot.position = position;
    return this;
  }

  build(): Task {
    return Task.reconstitute({ ...this.snapshot });
  }

  buildSnapshot(): TaskSnapshot {
    return this.build().toSnapshot();
  }
}
