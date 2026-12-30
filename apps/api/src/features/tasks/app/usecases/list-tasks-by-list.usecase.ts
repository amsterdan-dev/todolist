import { ListNotFoundError } from '../../../../shared/domain/errors/list-not-found.error';
import type { ListTasksByListCommand, TaskRecord } from '../dtos/task.dto';
import type { ListOwnershipChecker } from '../interfaces/list-ownership-checker.interface';
import type { TasksRepository } from '../interfaces/tasks-repository.interface';

export class ListTasksByListUseCase {
  private readonly repository: TasksRepository;
  private readonly ownershipChecker: ListOwnershipChecker;

  constructor(repository: TasksRepository, ownershipChecker: ListOwnershipChecker) {
    this.repository = repository;
    this.ownershipChecker = ownershipChecker;
  }

  async execute(input: ListTasksByListCommand): Promise<TaskRecord[]> {
    const owned = await this.ownershipChecker.isOwnedByUser(input.listId, input.userId);
    if (!owned) {
      throw new ListNotFoundError(input.listId);
    }
    return this.repository.findByListId({
      listId: input.listId,
      status: input.status,
      priority: input.priority,
    });
  }
}
