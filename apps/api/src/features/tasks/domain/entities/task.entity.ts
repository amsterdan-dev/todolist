import { Position } from '../../../../shared/domain/value-objects/position.vo';
import { UniqueId } from '../../../../shared/domain/value-objects/unique-id.vo';
import { TaskDescription } from '../value-objects/task-description.vo';
import { TaskTitle } from '../value-objects/task-title.vo';
import { assertOptionalDueDate, assertTaskPriority, assertTaskStatus } from './task-options';
import type {
  CreateTaskProps,
  TaskSnapshot,
  TaskState,
  UpdateTaskDetailsProps,
} from './task-types';
import { buildInitialTaskSnapshot, serializeTaskState } from './task-types';

export class Task {
  private readonly state: TaskState;

  private constructor(state: TaskState) {
    this.state = state;
  }

  static create(props: CreateTaskProps): Task {
    const id = UniqueId.create().toString();
    return Task.reconstitute(buildInitialTaskSnapshot(id, props));
  }

  static reconstitute(snapshot: TaskSnapshot): Task {
    return new Task({
      id: UniqueId.fromString(snapshot.id),
      listId: UniqueId.fromString(snapshot.listId),
      title: TaskTitle.create(snapshot.title),
      description: TaskDescription.createOptional(snapshot.description),
      status: assertTaskStatus(snapshot.status, snapshot.completedAt),
      priority: assertTaskPriority(snapshot.priority),
      dueDate: assertOptionalDueDate(snapshot.dueDate),
      completedAt: snapshot.completedAt,
      position: Position.create(snapshot.position),
      createdAt: snapshot.createdAt,
      updatedAt: snapshot.updatedAt,
    });
  }

  complete(now: Date = new Date()): void {
    if (this.state.status === 'completed') {
      return;
    }
    this.state.status = 'completed';
    this.state.completedAt = now;
    this.state.updatedAt = now;
  }

  reopen(now: Date = new Date()): void {
    if (this.state.status === 'pending') {
      return;
    }
    this.state.status = 'pending';
    this.state.completedAt = null;
    this.state.updatedAt = now;
  }

  toggleStatus(now: Date = new Date()): void {
    if (this.state.status === 'pending') {
      this.complete(now);
      return;
    }
    this.reopen(now);
  }

  updateDetails(props: UpdateTaskDetailsProps): void {
    if (props.title !== undefined) {
      this.state.title = TaskTitle.create(props.title);
    }
    if (props.description !== undefined) {
      this.state.description = TaskDescription.createOptional(props.description);
    }
    if (props.priority !== undefined) {
      this.state.priority = assertTaskPriority(props.priority);
    }
    if (props.dueDate !== undefined) {
      this.state.dueDate = assertOptionalDueDate(props.dueDate);
    }
    this.state.updatedAt = props.now ?? new Date();
  }

  updatePosition(position: number, now: Date = new Date()): void {
    this.state.position = Position.create(position);
    this.state.updatedAt = now;
  }

  toSnapshot(): TaskSnapshot {
    return serializeTaskState(this.state);
  }
}
