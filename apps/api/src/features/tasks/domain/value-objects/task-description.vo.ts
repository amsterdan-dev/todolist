import { InvalidTaskDescriptionError } from '../errors/invalid-task-description.error';

const MAX_TASK_DESCRIPTION_LENGTH = 1_000;

export class TaskDescription {
  private readonly value: string;

  private constructor(value: string) {
    this.value = value;
  }

  static createOptional(raw: string | null | undefined): TaskDescription | null {
    const normalized = raw?.trim() ?? '';
    if (normalized.length === 0) {
      return null;
    }
    if (normalized.length > MAX_TASK_DESCRIPTION_LENGTH) {
      throw new InvalidTaskDescriptionError(
        `description exceeds ${String(MAX_TASK_DESCRIPTION_LENGTH)} characters`,
      );
    }
    return new TaskDescription(normalized);
  }

  toString(): string {
    return this.value;
  }
}
