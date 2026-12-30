import { UserId } from '../../../../shared/domain/value-objects/user-id.vo';
import type { ListSummaryDto } from '../dtos/list.dto';
import type { ListsRepository } from '../interfaces/lists-repository.interface';

export class ListUserListsUseCase {
  private readonly repository: ListsRepository;

  constructor(repository: ListsRepository) {
    this.repository = repository;
  }

  async execute(userId: string): Promise<ListSummaryDto[]> {
    const ownerId = UserId.fromString(userId).toString();
    return this.repository.findSummariesByUserId(ownerId);
  }
}
