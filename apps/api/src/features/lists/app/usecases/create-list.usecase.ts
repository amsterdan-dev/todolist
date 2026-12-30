import { UniqueId } from '../../../../shared/domain/value-objects/unique-id.vo';
import type { CreateListCommand, ListRecord } from '../dtos/list.dto';
import type { ListsRepository } from '../interfaces/lists-repository.interface';

export class CreateListUseCase {
  private readonly repository: ListsRepository;

  constructor(repository: ListsRepository) {
    this.repository = repository;
  }

  async execute(input: CreateListCommand): Promise<ListRecord> {
    const id = UniqueId.create().toString();
    return this.repository.createAtEnd({
      id,
      userId: input.userId,
      title: input.title.trim(),
      color: input.color ?? 'slate',
      illustration: input.illustration ?? 'sunburst',
    });
  }
}
