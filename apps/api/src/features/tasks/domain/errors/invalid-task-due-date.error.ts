import { DomainError } from '../../../../shared/domain/errors/domain.error';

export class InvalidTaskDueDateError extends DomainError {
  readonly code = 'INVALID_TASK_DUE_DATE';

  constructor(value: string) {
    super(`Invalid task due date: "${value}"`);
  }
}
