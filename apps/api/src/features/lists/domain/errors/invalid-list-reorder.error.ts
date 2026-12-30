import { DomainError } from '../../../../shared/domain/errors/domain.error';

export class InvalidListReorderError extends DomainError {
  readonly code = 'INVALID_LIST_REORDER';

  constructor(reason: string) {
    super(`Invalid list reorder: ${reason}`);
  }
}
