import { DomainError } from '../../../../shared/domain/errors/domain.error';

export class TaskNotFoundError extends DomainError {
  readonly code = 'TASK_NOT_FOUND';

  constructor(taskId: string) {
    super(`Task not found: "${taskId}"`);
  }
}
