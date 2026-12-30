import { DomainError } from './domain.error';

export class ListNotFoundError extends DomainError {
  readonly code = 'LIST_NOT_FOUND';

  constructor(listId: string) {
    super(`List not found: "${listId}"`);
  }
}
