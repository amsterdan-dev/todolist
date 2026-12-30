import { DomainError } from './domain.error';

export class InvalidPositionError extends DomainError {
  readonly code = 'INVALID_POSITION';

  constructor(value: number) {
    super(`Invalid position: ${String(value)}`);
  }
}
