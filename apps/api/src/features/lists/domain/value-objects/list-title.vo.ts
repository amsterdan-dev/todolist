import { InvalidListTitleError } from '../errors/invalid-list-title.error';

const MAX_LIST_TITLE_LENGTH = 80;

export class ListTitle {
  private readonly value: string;

  private constructor(value: string) {
    this.value = value;
  }

  static create(raw: string): ListTitle {
    const normalized = raw.trim();
    if (normalized.length === 0) {
      throw new InvalidListTitleError('title cannot be empty');
    }
    if (normalized.length > MAX_LIST_TITLE_LENGTH) {
      throw new InvalidListTitleError(`title exceeds ${String(MAX_LIST_TITLE_LENGTH)} characters`);
    }
    return new ListTitle(normalized);
  }

  toString(): string {
    return this.value;
  }
}
