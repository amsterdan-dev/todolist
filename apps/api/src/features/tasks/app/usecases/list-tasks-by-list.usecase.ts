import { ListNotFoundError } from '../../../../shared/domain/errors/list-not-found.error';
import { UniqueId } from '../../../../shared/domain/value-objects/unique-id.vo';
import { UserId } from '../../../../shared/domain/value-objects/user-id.vo';
import { assertTaskPriority } from '../../domain/entities/task-options';
import { InvalidTaskStatusError } from '../../domain/errors/invalid-task-status.error';
import type { ListTasksByListCommand, TaskRecord, TaskStatusValue } from '../dtos/task.dto';
import type { ListOwnershipChecker } from '../interfaces/list-ownership-checker.interface';
import type { TasksRepository } from '../interfaces/tasks-repository.interface';

function parseOptionalStatus(raw: string | undefined): TaskStatusValue | undefined {
  if (raw === undefined) {
    return undefined;
  }
  if (raw !== 'pending' && raw !== 'completed') {
    throw new InvalidTaskStatusError(`unknown status "${raw}"`);
  }
  return raw;
}

export class ListTasksByListUseCase {
  private readonly repository: TasksRepository;
  private readonly ownershipChecker: ListOwnershipChecker;

  constructor(repository: TasksRepository, ownershipChecker: ListOwnershipChecker) {
    this.repository = repository;
    this.ownershipChecker = ownershipChecker;
  }

  async execute(input: ListTasksByListCommand): Promise<TaskRecord[]> {
    const ownerId = UserId.fromString(input.userId).toString();
    const listId = UniqueId.fromString(input.listId).toString();
    const owned = await this.ownershipChecker.isOwnedByUser(listId, ownerId);
    if (!owned) {
      throw new ListNotFoundError(listId);
    }
    return this.repository.findByListId({
      listId,
      status: parseOptionalStatus(input.status),
      priority: input.priority !== undefined ? assertTaskPriority(input.priority) : undefined,
    });
  }
}
