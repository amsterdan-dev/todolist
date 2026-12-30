import { ListNotFoundError } from '../../../../shared/domain/errors/list-not-found.error';
import { InvalidTaskReorderError } from '../../domain/errors/invalid-task-reorder.error';
import type { ReorderTasksCommand } from '../dtos/task.dto';
import type { ListOwnershipChecker } from '../interfaces/list-ownership-checker.interface';
import type { TasksRepository } from '../interfaces/tasks-repository.interface';

function ensureExactBijection(existingIds: string[], orderedIds: string[]): void {
  const uniqueOrdered = new Set(orderedIds);
  if (uniqueOrdered.size !== orderedIds.length) {
    throw new InvalidTaskReorderError('duplicate task ids');
  }
  const existingSet = new Set(existingIds);
  const sameSize = existingSet.size === uniqueOrdered.size;
  const allMatch = orderedIds.every((id) => existingSet.has(id));
  if (!sameSize || !allMatch) {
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
    const owned = await this.ownershipChecker.isOwnedByUser(input.listId, input.userId);
    if (!owned) {
      throw new ListNotFoundError(input.listId);
    }
    const existingIds = await this.repository.findIdsByListId(input.listId);
    ensureExactBijection(existingIds, input.orderedTaskIds);
    await this.repository.reorderByListId(input.listId, input.orderedTaskIds);
  }
}
