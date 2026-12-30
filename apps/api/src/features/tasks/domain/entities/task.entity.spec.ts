import { describe, expect, it } from 'vite-plus/test';

import { InvalidIdError } from '../../../../shared/domain/errors/invalid-id.error';
import { InvalidPositionError } from '../../../../shared/domain/errors/invalid-position.error';
import { UniqueId } from '../../../../shared/domain/value-objects/unique-id.vo';
import { TaskBuilder } from '../../__tests__/task.builder';
import { InvalidTaskDescriptionError } from '../errors/invalid-task-description.error';
import { InvalidTaskDueDateError } from '../errors/invalid-task-due-date.error';
import { InvalidTaskPriorityError } from '../errors/invalid-task-priority.error';
import { InvalidTaskStatusError } from '../errors/invalid-task-status.error';
import { InvalidTaskTitleError } from '../errors/invalid-task-title.error';
import { Task } from './task.entity';

describe('Task entity', () => {
  it('creates pending tasks, handles idempotent complete/reopen and updates details', () => {
    const t0 = new Date('2026-12-30T10:00:00.000Z');
    const t1 = new Date('2026-12-30T11:00:00.000Z');
    const t2 = new Date('2026-12-30T12:00:00.000Z');
    const listId = UniqueId.create().toString();

    const task = Task.create({
      listId,
      title: '  Write tests  ',
      description: '   ',
      priority: 'high',
      dueDate: '2026-12-31',
      now: t0,
    });

    expect(task.toSnapshot().description).toBeNull();
    expect(task.toSnapshot().status).toBe('pending');

    task.reopen(t1);
    expect(task.toSnapshot().updatedAt).toEqual(t0);

    task.complete(t1);
    expect(task.toSnapshot().status).toBe('completed');
    expect(task.toSnapshot().completedAt).toEqual(t1);

    task.complete(t2);
    expect(task.toSnapshot().completedAt).toEqual(t1);

    task.toggleStatus(t2);
    expect(task.toSnapshot().status).toBe('pending');
    expect(task.toSnapshot().completedAt).toBeNull();

    task.toggleStatus(t2);
    expect(task.toSnapshot().status).toBe('completed');

    task.updateDetails({
      title: 'Ship release',
      description: '  All checks green  ',
      priority: 'low',
      dueDate: '2024-02-29',
      now: t2,
    });
    task.updatePosition(4, t2);
    const next = task.toSnapshot();
    expect(next.title).toBe('Ship release');
    expect(next.description).toBe('All checks green');
    expect(next.priority).toBe('low');
    expect(next.dueDate).toBe('2024-02-29');
    expect(next.position).toBe(4);
  });

  it('validates reconstitute consistency and rejects invalid invariants', () => {
    const valid = TaskBuilder.aTask()
      .withTitle('Read docs')
      .withDescription('Notes')
      .withPriority('medium')
      .withDueDate('2026-12-30')
      .withStatus('completed', new Date('2026-12-30T13:00:00.000Z'))
      .withPosition(1)
      .buildSnapshot();

    expect(Task.reconstitute(valid).toSnapshot()).toEqual(valid);

    expect(() => Task.reconstitute({ ...valid, status: 'completed', completedAt: null })).toThrow(
      InvalidTaskStatusError,
    );
    expect(() =>
      Task.reconstitute({ ...valid, status: 'pending', completedAt: new Date() }),
    ).toThrow(InvalidTaskStatusError);
    expect(() =>
      Task.reconstitute({ ...valid, status: 'archived' as never, completedAt: null }),
    ).toThrow(InvalidTaskStatusError);

    const listId = UniqueId.create().toString();
    expect(() => Task.create({ listId: 'bad', title: 'Ok' })).toThrow(InvalidIdError);
    expect(() => Task.create({ listId, title: '  ' })).toThrow(InvalidTaskTitleError);
    expect(() => Task.create({ listId, title: 'x'.repeat(161) })).toThrow(InvalidTaskTitleError);
    expect(() => Task.create({ listId, title: 'Ok', description: 'd'.repeat(1001) })).toThrow(
      InvalidTaskDescriptionError,
    );
    expect(() => Task.create({ listId, title: 'Ok', priority: 'urgent' })).toThrow(
      InvalidTaskPriorityError,
    );
    expect(() => Task.create({ listId, title: 'Ok', dueDate: '2026-02-30' })).toThrow(
      InvalidTaskDueDateError,
    );
    expect(() => Task.create({ listId, title: 'Ok', dueDate: '30-12-2026' })).toThrow(
      InvalidTaskDueDateError,
    );
    expect(() => Task.create({ listId, title: 'Ok', position: -1 })).toThrow(InvalidPositionError);
  });
});
