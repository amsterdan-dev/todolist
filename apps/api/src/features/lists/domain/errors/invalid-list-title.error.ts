import { DomainError } from '../../../../shared/domain/errors/domain.error';

export class InvalidListTitleError extends DomainError {
  readonly code = 'INVALID_LIST_TITLE';

  constructor(reason: string) {
    super(`Invalid list title: ${reason}`);
  }
}
