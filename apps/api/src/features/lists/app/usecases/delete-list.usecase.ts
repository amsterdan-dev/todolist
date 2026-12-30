import { ListNotFoundError } from '../../../../shared/domain/errors/list-not-found.error';
import { UniqueId } from '../../../../shared/domain/value-objects/unique-id.vo';
import { UserId } from '../../../../shared/domain/value-objects/user-id.vo';
import type { DeleteListCommand } from '../dtos/list.dto';
import type { ListsRepository } from '../interfaces/lists-repository.interface';

export class DeleteListUseCase {
  private readonly repository: ListsRepository;

  constructor(repository: ListsRepository) {
    this.repository = repository;
  }

  async execute(input: DeleteListCommand): Promise<void> {
    const ownerId = UserId.fromString(input.userId).toString();
    const targetId = UniqueId.fromString(input.listId).toString();
    const deleted = await this.repository.deleteByIdAndUserId(ownerId, targetId);
    if (!deleted) {
      throw new ListNotFoundError(targetId);
    }
  }
}
