import type { TaskOutput } from '@todolist/contracts';

import type { tasks } from '../../../../shared/infra/db/schema/tasks.schema';
import type { TaskPriorityValue, TaskRecord, TaskStatusValue } from '../../app/dtos/task.dto';
import type { UpdateTaskParams } from '../../app/interfaces/tasks-repository.interface';

export function toTaskRecord(row: typeof tasks.$inferSelect): TaskRecord {
  return {
    id: row.id,
    listId: row.listId,
    title: row.title,
    description: row.description,
    status: row.status as TaskStatusValue,
    priority: row.priority as TaskPriorityValue,
    dueDate: row.dueDate,
    completedAt: row.completedAt,
    position: row.position,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function buildTaskUpdatePayload(params: UpdateTaskParams) {
  const payload: Partial<typeof tasks.$inferInsert> = { updatedAt: new Date() };
  if (params.title !== undefined) {
    payload.title = params.title;
  }
  if (params.description !== undefined) {
    payload.description = params.description;
  }
  if (params.priority !== undefined) {
    payload.priority = params.priority;
  }
  if (params.dueDate !== undefined) {
    payload.dueDate = params.dueDate;
  }
  return payload;
}

export function toTaskOutput(record: TaskRecord): TaskOutput {
  return {
    id: record.id,
    listId: record.listId,
    title: record.title,
    description: record.description,
    status: record.status,
    priority: record.priority,
    dueDate: record.dueDate,
    completedAt: record.completedAt ? record.completedAt.toISOString() : null,
    position: record.position,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}
