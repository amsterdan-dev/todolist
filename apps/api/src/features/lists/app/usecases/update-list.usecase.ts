import { ListNotFoundError } from '../../../../shared/domain/errors/list-not-found.error';
import { UniqueId } from '../../../../shared/domain/value-objects/unique-id.vo';
import { UserId } from '../../../../shared/domain/value-objects/user-id.vo';
import { assertListColor, assertListIllustration } from '../../domain/entities/list-options';
import { ListTitle } from '../../domain/value-objects/list-title.vo';
import type { ListRecord, UpdateListCommand } from '../dtos/list.dto';
import type { ListsRepository } from '../interfaces/lists-repository.interface';

export class UpdateListUseCase {
  private readonly repository: ListsRepository;

  constructor(repository: ListsRepository) {
    this.repository = repository;
  }

  async execute(input: UpdateListCommand): Promise<ListRecord> {
    const updated = await this.repository.updateByIdAndUserId({
      userId: UserId.fromString(input.userId).toString(),
      listId: UniqueId.fromString(input.listId).toString(),
      title: input.title !== undefined ? ListTitle.create(input.title).toString() : undefined,
      color: input.color !== undefined ? assertListColor(input.color) : undefined,
      illustration:
        input.illustration !== undefined ? assertListIllustration(input.illustration) : undefined,
    });
    if (!updated) {
      throw new ListNotFoundError(input.listId);
    }
    return updated;
  }
}
