import { ListNotFoundError } from '../../../../shared/domain/errors/list-not-found.error';
import { UniqueId } from '../../../../shared/domain/value-objects/unique-id.vo';
import { UserId } from '../../../../shared/domain/value-objects/user-id.vo';
import { InvalidTaskReorderError } from '../../domain/errors/invalid-task-reorder.error';
import type { ReorderTasksCommand } from '../dtos/task.dto';
import type { ListOwnershipChecker } from '../interfaces/list-ownership-checker.interface';
import type { TasksRepository } from '../interfaces/tasks-repository.interface';

const MAX_REORDER_TASKS = 500;

function normalizeOrderedIds(orderedIds: string[]): string[] {
  if (orderedIds.length === 0 || orderedIds.length > MAX_REORDER_TASKS) {
    throw new InvalidTaskReorderError('invalid task count');
  }
  return orderedIds.map((id) => UniqueId.fromString(id).toString());
}

function ensureExactBijection(existingIds: string[], orderedIds: string[]): void {
  const uniqueOrdered = new Set(orderedIds);
  if (uniqueOrdered.size !== orderedIds.length) {
    throw new InvalidTaskReorderError('duplicate task ids');
  }
  const existingSet = new Set(existingIds);
  const allMatch = orderedIds.every((id) => existingSet.has(id));
  if (existingSet.size !== uniqueOrdered.size || !allMatch) {
    throw new InvalidTaskReorderError('task ids do not match list tasks');
  }
}

export class ReorderTasksUseCase {
  private readonly repository: TasksRepository;
  private readonly ownershipChecker: ListOwnershipChecker;

  constructor(repository: TasksRepository, ownershipChecker: ListOwnershipChecker) {
    this.repository = repository;
    this.ownershipChecker = ownershipChecker;
  }

  async execute(input: ReorderTasksCommand): Promise<void> {
    const ownerId = UserId.fromString(input.userId).toString();
    const listId = UniqueId.fromString(input.listId).toString();
    const owned = await this.ownershipChecker.isOwnedByUser(listId, ownerId);
    if (!owned) {
      throw new ListNotFoundError(listId);
    }
    const normalizedIds = normalizeOrderedIds(input.orderedTaskIds);
    const existingIds = await this.repository.findIdsByListId(listId);
    ensureExactBijection(existingIds, normalizedIds);
    await this.repository.reorderByListId(listId, normalizedIds);
  }
}
