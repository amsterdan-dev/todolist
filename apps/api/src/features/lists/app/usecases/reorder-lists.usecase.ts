import { InvalidListReorderError } from '../../domain/errors/invalid-list-reorder.error';
import type { ReorderListsCommand } from '../dtos/list.dto';
import type { ListsRepository } from '../interfaces/lists-repository.interface';

function ensureExactBijection(existingIds: string[], orderedIds: string[]): void {
  const uniqueOrdered = new Set(orderedIds);
  if (uniqueOrdered.size !== orderedIds.length) {
    throw new InvalidListReorderError('duplicate list ids');
  }
  const existingSet = new Set(existingIds);
  const sameSize = existingSet.size === uniqueOrdered.size;
  const allMatch = orderedIds.every((id) => existingSet.has(id));
  if (!sameSize || !allMatch) {
    throw new InvalidListReorderError('list ids do not match user lists');
  }
}

export class ReorderListsUseCase {
  private readonly repository: ListsRepository;

  constructor(repository: ListsRepository) {
    this.repository = repository;
  }

  async execute(input: ReorderListsCommand): Promise<void> {
    const existingIds = await this.repository.findIdsByUserId(input.userId);
    ensureExactBijection(existingIds, input.orderedListIds);
    await this.repository.reorderByUserId(input.userId, input.orderedListIds);
  }
}
