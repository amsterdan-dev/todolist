import { UniqueId } from '../../../../shared/domain/value-objects/unique-id.vo';
import { UserId } from '../../../../shared/domain/value-objects/user-id.vo';
import { InvalidListReorderError } from '../../domain/errors/invalid-list-reorder.error';
import type { ReorderListsCommand } from '../dtos/list.dto';
import type { ListsRepository } from '../interfaces/lists-repository.interface';

const MAX_REORDER_LISTS = 200;

function normalizeOrderedIds(orderedIds: string[]): string[] {
  if (orderedIds.length === 0 || orderedIds.length > MAX_REORDER_LISTS) {
    throw new InvalidListReorderError('invalid list count');
  }
  return orderedIds.map((id) => UniqueId.fromString(id).toString());
}

function ensureExactBijection(existingIds: string[], orderedIds: string[]): void {
  const uniqueOrdered = new Set(orderedIds);
  if (uniqueOrdered.size !== orderedIds.length) {
    throw new InvalidListReorderError('duplicate list ids');
  }
  const existingSet = new Set(existingIds);
  const allMatch = orderedIds.every((id) => existingSet.has(id));
  if (existingSet.size !== uniqueOrdered.size || !allMatch) {
    throw new InvalidListReorderError('list ids do not match user lists');
  }
}

export class ReorderListsUseCase {
  private readonly repository: ListsRepository;

  constructor(repository: ListsRepository) {
    this.repository = repository;
  }

  async execute(input: ReorderListsCommand): Promise<void> {
    const ownerId = UserId.fromString(input.userId).toString();
    const normalizedIds = normalizeOrderedIds(input.orderedListIds);
    const existingIds = await this.repository.findIdsByUserId(ownerId);
    ensureExactBijection(existingIds, normalizedIds);
    await this.repository.reorderByUserId(ownerId, normalizedIds);
  }
}
