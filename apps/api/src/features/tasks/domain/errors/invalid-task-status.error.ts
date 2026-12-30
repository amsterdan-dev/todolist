import { DomainError } from '../../../../shared/domain/errors/domain.error';

export class InvalidTaskStatusError extends DomainError {
  readonly code = 'INVALID_TASK_STATUS';

  constructor(reason: string) {
    super(`Invalid task status: ${reason}`);
  }
}
