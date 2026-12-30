import { TaskNotFoundError } from '../../domain/errors/task-not-found.error';
import type { TaskRecord, UpdateTaskCommand } from '../dtos/task.dto';
import type { TasksRepository } from '../interfaces/tasks-repository.interface';

function normalizeOptionalDescription(value: string | null | undefined): string | null | undefined {
  if (value === undefined) {
    return undefined;
  }
  const trimmed = value?.trim() ?? '';
  return trimmed.length > 0 ? trimmed : null;
}

export class UpdateTaskUseCase {
  private readonly repository: TasksRepository;

  constructor(repository: TasksRepository) {
    this.repository = repository;
  }

  async execute(input: UpdateTaskCommand): Promise<TaskRecord> {
    const updated = await this.repository.updateForUser({
      userId: input.userId,
      taskId: input.taskId,
      title: input.title?.trim(),
      description: normalizeOptionalDescription(input.description),
      priority: input.priority,
      dueDate: input.dueDate,
    });
    if (!updated) {
      throw new TaskNotFoundError(input.taskId);
    }
    return updated;
  }
}
