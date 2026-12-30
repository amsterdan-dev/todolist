import type { Position } from '../../../../shared/domain/value-objects/position.vo';
import type { UniqueId } from '../../../../shared/domain/value-objects/unique-id.vo';
import type { TaskDescription } from '../value-objects/task-description.vo';
import type { TaskTitle } from '../value-objects/task-title.vo';
import type { TaskPriority, TaskStatus } from './task-options';
import { assertTaskPriority } from './task-options';

export interface TaskSnapshot {
  id: string;
  listId: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  completedAt: Date | null;
  position: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateTaskProps {
  listId: string;
  title: string;
  description?: string | null;
  priority?: string;
  dueDate?: string | null;
  position?: number;
  now?: Date;
}

export interface UpdateTaskDetailsProps {
  title?: string;
  description?: string | null;
  priority?: string;
  dueDate?: string | null;
  now?: Date;
}

export interface TaskState {
  id: UniqueId;
  listId: UniqueId;
  title: TaskTitle;
  description: TaskDescription | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  completedAt: Date | null;
  position: Position;
  createdAt: Date;
  updatedAt: Date;
}

const INITIAL_STATUS_FIELDS = { status: 'pending' as const, completedAt: null };

export function buildInitialTaskSnapshot(id: string, props: CreateTaskProps): TaskSnapshot {
  const now = props.now ?? new Date();
  return {
    ...INITIAL_STATUS_FIELDS,
    id,
    listId: props.listId,
    title: props.title,
    description: props.description ?? null,
    priority: assertTaskPriority(props.priority ?? 'medium'),
    dueDate: props.dueDate ?? null,
    position: props.position ?? 0,
    createdAt: now,
    updatedAt: now,
  };
}

export function serializeTaskState(state: TaskState): TaskSnapshot {
  return {
    id: state.id.toString(),
    listId: state.listId.toString(),
    title: state.title.toString(),
    description: state.description ? state.description.toString() : null,
    status: state.status,
    priority: state.priority,
    dueDate: state.dueDate,
    completedAt: state.completedAt,
    position: state.position.toNumber(),
    createdAt: state.createdAt,
    updatedAt: state.updatedAt,
  };
}
