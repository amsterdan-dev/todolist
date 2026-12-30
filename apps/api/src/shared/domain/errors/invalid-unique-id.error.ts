import { DomainError } from './domain.error';

export class InvalidUniqueIdError extends DomainError {
  readonly code = 'INVALID_UNIQUE_ID';

  constructor(value: string) {
    super(`Invalid unique id: "${value}"`);
  }
}
