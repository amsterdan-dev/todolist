import { DomainError } from '../../../../shared/domain/errors/domain.error';

export class InvalidTaskReorderError extends DomainError {
  readonly code = 'INVALID_TASK_REORDER';

  constructor(reason: string) {
    super(`Invalid task reorder: ${reason}`);
  }
}
