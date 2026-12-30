import { ListNotFoundError } from '../../../../shared/domain/errors/list-not-found.error';
import { UniqueId } from '../../../../shared/domain/value-objects/unique-id.vo';
import type { CreateTaskCommand, TaskRecord } from '../dtos/task.dto';
import type { ListOwnershipChecker } from '../interfaces/list-ownership-checker.interface';
import type { TasksRepository } from '../interfaces/tasks-repository.interface';

function normalizeDescription(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? '';
  return trimmed.length > 0 ? trimmed : null;
}

export class CreateTaskUseCase {
  private readonly repository: TasksRepository;
  private readonly ownershipChecker: ListOwnershipChecker;

  constructor(repository: TasksRepository, ownershipChecker: ListOwnershipChecker) {
    this.repository = repository;
    this.ownershipChecker = ownershipChecker;
  }

  async execute(input: CreateTaskCommand): Promise<TaskRecord> {
    const owned = await this.ownershipChecker.isOwnedByUser(input.listId, input.userId);
    if (!owned) {
      throw new ListNotFoundError(input.listId);
    }
    return this.repository.createAtEnd({
      id: UniqueId.create().toString(),
      listId: input.listId,
      title: input.title.trim(),
      description: normalizeDescription(input.description),
      priority: input.priority ?? 'medium',
      dueDate: input.dueDate ?? null,
    });
  }
}
