import type { ListSummaryDto } from '../dtos/list.dto';
import type { ListsRepository } from '../interfaces/lists-repository.interface';

export class ListUserListsUseCase {
  private readonly repository: ListsRepository;

  constructor(repository: ListsRepository) {
    this.repository = repository;
  }

  async execute(userId: string): Promise<ListSummaryDto[]> {
    return this.repository.findSummariesByUserId(userId);
  }
}
