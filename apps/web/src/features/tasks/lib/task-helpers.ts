import type { TaskOutput, TaskPriority, TaskStatus } from '@todolist/contracts';

export interface TaskFilters {
  status?: TaskStatus;
  priority?: TaskPriority;
}

export type DueDateState = 'overdue' | 'today' | 'upcoming';

export function hasActiveFilters(filters: TaskFilters): boolean {
  return Boolean(filters.status || filters.priority);
}

export function filterTasks(tasks: TaskOutput[], filters: TaskFilters): TaskOutput[] {
  return tasks.filter((task) => {
    if (filters.status && task.status !== filters.status) {
      return false;
    }
    if (filters.priority && task.priority !== filters.priority) {
      return false;
    }
    return true;
  });
}

export function getLocalTodayIso(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function classifyDueDate(
  dueDate: string,
  status: TaskStatus,
  todayIso = getLocalTodayIso(),
): DueDateState {
  if (dueDate === todayIso) {
    return 'today';
  }
  if (status === 'pending' && dueDate < todayIso) {
    return 'overdue';
  }
  return 'upcoming';
}

export function formatCivilDatePtBr(dueDate: string): string {
  const [year, month, day] = dueDate.split('-');
  if (!year || !month || !day) {
    return dueDate;
  }
  return `${day}/${month}/${year}`;
}

export function moveTaskByDelta(
  tasks: TaskOutput[],
  taskId: string,
  delta: -1 | 1,
): TaskOutput[] | null {
  const index = tasks.findIndex((item) => item.id === taskId);
  const targetIndex = index + delta;
  if (index === -1 || targetIndex < 0 || targetIndex >= tasks.length) {
    return null;
  }
  const next = [...tasks];
  const [moved] = next.splice(index, 1);
  if (!moved) {
    return null;
  }
  next.splice(targetIndex, 0, moved);
  return next;
}

export function hasTaskOrderChanged(previous: TaskOutput[], next: TaskOutput[]): boolean {
  if (previous.length !== next.length) {
    return true;
  }
  return previous.some((item, index) => item.id !== next[index]?.id);
}
