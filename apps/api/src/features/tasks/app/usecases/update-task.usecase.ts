import { UniqueId } from '../../../../shared/domain/value-objects/unique-id.vo';
import { UserId } from '../../../../shared/domain/value-objects/user-id.vo';
import { assertOptionalDueDate, assertTaskPriority } from '../../domain/entities/task-options';
import { TaskNotFoundError } from '../../domain/errors/task-not-found.error';
import { TaskDescription } from '../../domain/value-objects/task-description.vo';
import { TaskTitle } from '../../domain/value-objects/task-title.vo';
import type { TaskRecord, UpdateTaskCommand } from '../dtos/task.dto';
import type { TasksRepository } from '../interfaces/tasks-repository.interface';

function parseOptionalDescription(value: string | null | undefined): string | null | undefined {
  if (value === undefined) {
    return undefined;
  }
  const description = TaskDescription.createOptional(value);
  return description ? description.toString() : null;
}

export class UpdateTaskUseCase {
  private readonly repository: TasksRepository;

  constructor(repository: TasksRepository) {
    this.repository = repository;
  }

  async execute(input: UpdateTaskCommand): Promise<TaskRecord> {
    const updated = await this.repository.updateForUser({
      userId: UserId.fromString(input.userId).toString(),
      taskId: UniqueId.fromString(input.taskId).toString(),
      title: input.title !== undefined ? TaskTitle.create(input.title).toString() : undefined,
      description: parseOptionalDescription(input.description),
      priority: input.priority !== undefined ? assertTaskPriority(input.priority) : undefined,
      dueDate: input.dueDate !== undefined ? assertOptionalDueDate(input.dueDate) : undefined,
    });
    if (!updated) {
      throw new TaskNotFoundError(input.taskId);
    }
    return updated;
  }
}
