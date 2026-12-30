import { DomainError } from '../../../../shared/domain/errors/domain.error';

export class InvalidListIllustrationError extends DomainError {
  readonly code = 'INVALID_LIST_ILLUSTRATION';

  constructor(value: string) {
    super(`Invalid list illustration: "${value}"`);
  }
}
