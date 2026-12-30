import { TaskNotFoundError } from '../../domain/errors/task-not-found.error';
import type { DeleteTaskCommand } from '../dtos/task.dto';
import type { TasksRepository } from '../interfaces/tasks-repository.interface';

export class DeleteTaskUseCase {
  private readonly repository: TasksRepository;

  constructor(repository: TasksRepository) {
    this.repository = repository;
  }

  async execute(input: DeleteTaskCommand): Promise<void> {
    const deleted = await this.repository.deleteForUser(input.taskId, input.userId);
    if (!deleted) {
      throw new TaskNotFoundError(input.taskId);
    }
  }
}
