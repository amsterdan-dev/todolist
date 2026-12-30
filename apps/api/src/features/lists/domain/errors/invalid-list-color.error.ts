import { DomainError } from '../../../../shared/domain/errors/domain.error';

export class InvalidListColorError extends DomainError {
  readonly code = 'INVALID_LIST_COLOR';

  constructor(value: string) {
    super(`Invalid list color: "${value}"`);
  }
}
