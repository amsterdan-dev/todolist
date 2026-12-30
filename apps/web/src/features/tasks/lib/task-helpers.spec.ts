import type { TaskOutput } from '@todolist/contracts';
import { describe, expect, it } from 'vite-plus/test';

import {
  classifyDueDate,
  filterTasks,
  formatCivilDatePtBr,
  hasActiveFilters,
  hasTaskOrderChanged,
  moveTaskByDelta,
} from './task-helpers';

function makeTask(overrides: Partial<TaskOutput> = {}): TaskOutput {
  return {
    id: overrides.id ?? 'task-1',
    listId: 'list-1',
    title: overrides.title ?? 'Tarefa',
    description: overrides.description ?? null,
    status: overrides.status ?? 'pending',
    priority: overrides.priority ?? 'medium',
    dueDate: overrides.dueDate ?? null,
    position: overrides.position ?? 0,
    completedAt: overrides.completedAt ?? null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

describe('task-helpers', () => {
  const sample = [
    makeTask({ id: 't1', status: 'pending', priority: 'high' }),
    makeTask({ id: 't2', status: 'completed', priority: 'low' }),
    makeTask({ id: 't3', status: 'pending', priority: 'medium' }),
  ];

  it('detects active filters and filters client-side by status and priority', () => {
    expect(hasActiveFilters({})).toBe(false);
    expect(hasActiveFilters({ status: 'pending' })).toBe(true);
    expect(hasActiveFilters({ priority: 'high' })).toBe(true);

    expect(filterTasks(sample, { status: 'pending' }).map((t) => t.id)).toEqual(['t1', 't3']);
    expect(filterTasks(sample, { status: 'pending', priority: 'high' }).map((t) => t.id)).toEqual([
      't1',
    ]);
  });

  it('classifies civil dueDate as overdue, today, or upcoming respecting completion status', () => {
    expect(classifyDueDate('2026-05-09', 'pending', '2026-05-10')).toBe('overdue');
    expect(classifyDueDate('2026-05-09', 'completed', '2026-05-10')).toBe('upcoming');
    expect(classifyDueDate('2026-05-10', 'pending', '2026-05-10')).toBe('today');
    expect(classifyDueDate('2026-05-15', 'pending', '2026-05-10')).toBe('upcoming');
    expect(formatCivilDatePtBr('2026-05-10')).toBe('10/05/2026');
  });

  it('moves tasks by delta and detects order changes', () => {
    const moved = moveTaskByDelta(sample, 't2', -1);
    expect(moved?.map((t) => t.id)).toEqual(['t2', 't1', 't3']);
    expect(moveTaskByDelta(sample, 't1', -1)).toBeNull();
    expect(hasTaskOrderChanged(sample, moved!)).toBe(true);
    expect(hasTaskOrderChanged(sample, [...sample])).toBe(false);
  });
});
