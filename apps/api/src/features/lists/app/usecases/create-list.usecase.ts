import { List } from '../../domain/entities/list.entity';
import type { CreateListCommand, ListRecord } from '../dtos/list.dto';
import type { ListsRepository } from '../interfaces/lists-repository.interface';

export class CreateListUseCase {
  private readonly repository: ListsRepository;

  constructor(repository: ListsRepository) {
    this.repository = repository;
  }

  async execute(input: CreateListCommand): Promise<ListRecord> {
    const snapshot = List.create(input).toSnapshot();
    return this.repository.createAtEnd(snapshot);
  }
}
