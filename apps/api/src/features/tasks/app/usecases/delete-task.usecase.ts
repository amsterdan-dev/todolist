import { UniqueId } from '../../../../shared/domain/value-objects/unique-id.vo';
import { UserId } from '../../../../shared/domain/value-objects/user-id.vo';
import { TaskNotFoundError } from '../../domain/errors/task-not-found.error';
import type { DeleteTaskCommand } from '../dtos/task.dto';
import type { TasksRepository } from '../interfaces/tasks-repository.interface';

export class DeleteTaskUseCase {
  private readonly repository: TasksRepository;

  constructor(repository: TasksRepository) {
    this.repository = repository;
  }

  async execute(input: DeleteTaskCommand): Promise<void> {
    const ownerId = UserId.fromString(input.userId).toString();
    const taskId = UniqueId.fromString(input.taskId).toString();
    const deleted = await this.repository.deleteForUser(taskId, ownerId);
    if (!deleted) {
      throw new TaskNotFoundError(taskId);
    }
  }
}
