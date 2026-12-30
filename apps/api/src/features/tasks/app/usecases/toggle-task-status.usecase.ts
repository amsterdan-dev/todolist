import { TaskNotFoundError } from '../../domain/errors/task-not-found.error';
import type { TaskRecord, TaskStatusValue, ToggleTaskStatusCommand } from '../dtos/task.dto';
import type { TasksRepository } from '../interfaces/tasks-repository.interface';

function computeNextState(status: TaskStatusValue): {
  status: TaskStatusValue;
  completedAt: Date | null;
} {
  const nextStatus: TaskStatusValue = status === 'pending' ? 'completed' : 'pending';
  return { status: nextStatus, completedAt: nextStatus === 'completed' ? new Date() : null };
}

export class ToggleTaskStatusUseCase {
  private readonly repository: TasksRepository;

  constructor(repository: TasksRepository) {
    this.repository = repository;
  }

  async execute(input: ToggleTaskStatusCommand): Promise<TaskRecord> {
    const existing = await this.repository.findByIdForUser(input.taskId, input.userId);
    if (!existing) {
      throw new TaskNotFoundError(input.taskId);
    }
    return this.persistToggledStatus(existing);
  }

  private async persistToggledStatus(existing: TaskRecord): Promise<TaskRecord> {
    const next = computeNextState(existing.status);
    const updated = await this.repository.updateStatusForUser(
      existing.id,
      next.status,
      next.completedAt,
    );
    if (!updated) {
      throw new TaskNotFoundError(existing.id);
    }
    return updated;
  }
}
