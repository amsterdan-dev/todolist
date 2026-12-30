import { UniqueId } from '../../../../shared/domain/value-objects/unique-id.vo';
import { UserId } from '../../../../shared/domain/value-objects/user-id.vo';
import { Task } from '../../domain/entities/task.entity';
import { TaskNotFoundError } from '../../domain/errors/task-not-found.error';
import type { TaskRecord, ToggleTaskStatusCommand } from '../dtos/task.dto';
import type { TasksRepository } from '../interfaces/tasks-repository.interface';

export class ToggleTaskStatusUseCase {
  private readonly repository: TasksRepository;

  constructor(repository: TasksRepository) {
    this.repository = repository;
  }

  async execute(input: ToggleTaskStatusCommand): Promise<TaskRecord> {
    const ownerId = UserId.fromString(input.userId).toString();
    const taskId = UniqueId.fromString(input.taskId).toString();
    const existing = await this.repository.findByIdForUser(taskId, ownerId);
    if (!existing) {
      throw new TaskNotFoundError(taskId);
    }
    return this.persistToggle(existing);
  }

  private async persistToggle(existing: TaskRecord): Promise<TaskRecord> {
    const task = Task.reconstitute(existing);
    task.toggleStatus();
    const next = task.toSnapshot();
    const updated = await this.repository.updateStatusForUser(
      next.id,
      next.status,
      next.completedAt,
    );
    if (!updated) {
      throw new TaskNotFoundError(next.id);
    }
    return updated;
  }
}
