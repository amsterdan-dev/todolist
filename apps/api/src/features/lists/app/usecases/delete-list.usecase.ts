import { ListNotFoundError } from '../../../../shared/domain/errors/list-not-found.error';
import type { DeleteListCommand } from '../dtos/list.dto';
import type { ListsRepository } from '../interfaces/lists-repository.interface';

export class DeleteListUseCase {
  private readonly repository: ListsRepository;

  constructor(repository: ListsRepository) {
    this.repository = repository;
  }

  async execute(input: DeleteListCommand): Promise<void> {
    const deleted = await this.repository.deleteByIdAndUserId(input.userId, input.listId);
    if (!deleted) {
      throw new ListNotFoundError(input.listId);
    }
  }
}
