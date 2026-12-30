import { DomainError } from './domain.error';

export class InvalidIdError extends DomainError {
  readonly code = 'INVALID_ID';

  constructor(value: string) {
    super(`Invalid unique id: "${value}"`);
  }
}
