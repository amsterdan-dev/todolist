import { ListNotFoundError } from '../../../../shared/domain/errors/list-not-found.error';
import { UniqueId } from '../../../../shared/domain/value-objects/unique-id.vo';
import { UserId } from '../../../../shared/domain/value-objects/user-id.vo';
import { Task } from '../../domain/entities/task.entity';
import type { CreateTaskCommand, TaskRecord } from '../dtos/task.dto';
import type { ListOwnershipChecker } from '../interfaces/list-ownership-checker.interface';
import type { TasksRepository } from '../interfaces/tasks-repository.interface';

export class CreateTaskUseCase {
  private readonly repository: TasksRepository;
  private readonly ownershipChecker: ListOwnershipChecker;

  constructor(repository: TasksRepository, ownershipChecker: ListOwnershipChecker) {
    this.repository = repository;
    this.ownershipChecker = ownershipChecker;
  }

  async execute(input: CreateTaskCommand): Promise<TaskRecord> {
    const ownerId = UserId.fromString(input.userId).toString();
    const listId = UniqueId.fromString(input.listId).toString();
    const owned = await this.ownershipChecker.isOwnedByUser(listId, ownerId);
    if (!owned) {
      throw new ListNotFoundError(listId);
    }
    const task = Task.create({ ...input, listId });
    return this.repository.createAtEnd(task.toSnapshot());
  }
}
