import { ListNotFoundError } from '../../../../shared/domain/errors/list-not-found.error';
import type { ListRecord, UpdateListCommand } from '../dtos/list.dto';
import type { ListsRepository } from '../interfaces/lists-repository.interface';

export class UpdateListUseCase {
  private readonly repository: ListsRepository;

  constructor(repository: ListsRepository) {
    this.repository = repository;
  }

  async execute(input: UpdateListCommand): Promise<ListRecord> {
    const updated = await this.repository.updateByIdAndUserId({
      userId: input.userId,
      listId: input.listId,
      title: input.title?.trim(),
      color: input.color,
      illustration: input.illustration,
    });
    if (!updated) {
      throw new ListNotFoundError(input.listId);
    }
    return updated;
  }
}
