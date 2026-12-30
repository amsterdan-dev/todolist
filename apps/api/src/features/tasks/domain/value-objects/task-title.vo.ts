import { InvalidTaskTitleError } from '../errors/invalid-task-title.error';

const MAX_TASK_TITLE_LENGTH = 160;

export class TaskTitle {
  private readonly value: string;

  private constructor(value: string) {
    this.value = value;
  }

  static create(raw: string): TaskTitle {
    const normalized = raw.trim();
    if (normalized.length === 0) {
      throw new InvalidTaskTitleError('title cannot be empty');
    }
    if (normalized.length > MAX_TASK_TITLE_LENGTH) {
      throw new InvalidTaskTitleError(`title exceeds ${String(MAX_TASK_TITLE_LENGTH)} characters`);
    }
    return new TaskTitle(normalized);
  }

  toString(): string {
    return this.value;
  }
}
