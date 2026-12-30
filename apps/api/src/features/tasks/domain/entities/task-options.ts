import { InvalidTaskDueDateError } from '../errors/invalid-task-due-date.error';
import { InvalidTaskPriorityError } from '../errors/invalid-task-priority.error';
import { InvalidTaskStatusError } from '../errors/invalid-task-status.error';

export const ALLOWED_TASK_STATUSES = ['pending', 'completed'] as const;
export type TaskStatus = (typeof ALLOWED_TASK_STATUSES)[number];

export const ALLOWED_TASK_PRIORITIES = ['low', 'medium', 'high'] as const;
export type TaskPriority = (typeof ALLOWED_TASK_PRIORITIES)[number];

const STATUS_SET = new Set<string>(ALLOWED_TASK_STATUSES);
const PRIORITY_SET = new Set<string>(ALLOWED_TASK_PRIORITIES);
const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function isValidCalendarParts(year: number, month: number, day: number): boolean {
  const candidate = new Date(Date.UTC(year, month - 1, day));
  return (
    candidate.getUTCFullYear() === year &&
    candidate.getUTCMonth() === month - 1 &&
    candidate.getUTCDate() === day
  );
}

export function assertTaskPriority(raw: string): TaskPriority {
  if (!PRIORITY_SET.has(raw)) {
    throw new InvalidTaskPriorityError(raw);
  }
  return raw as TaskPriority;
}

export function assertTaskStatus(raw: string, completedAt: Date | null): TaskStatus {
  if (!STATUS_SET.has(raw)) {
    throw new InvalidTaskStatusError(`unknown status "${raw}"`);
  }
  if (raw === 'completed' && completedAt === null) {
    throw new InvalidTaskStatusError('completed task must have completedAt');
  }
  if (raw === 'pending' && completedAt !== null) {
    throw new InvalidTaskStatusError('pending task cannot have completedAt');
  }
  return raw as TaskStatus;
}

export function assertOptionalDueDate(raw: string | null | undefined): string | null {
  if (raw === null || raw === undefined) {
    return null;
  }
  const match = ISO_DATE_PATTERN.exec(raw);
  if (!match || !isValidCalendarParts(Number(match[1]), Number(match[2]), Number(match[3]))) {
    throw new InvalidTaskDueDateError(raw);
  }
  return raw;
}
