import { InvalidUserIdError } from '../errors/invalid-user-id.error';

export class UserId {
  private readonly value: string;

  private constructor(value: string) {
    this.value = value;
  }

  static fromString(raw: string): UserId {
    const normalized = raw.trim();
    if (normalized.length === 0) {
      throw new InvalidUserIdError(raw);
    }
    return new UserId(normalized);
  }

  toString(): string {
    return this.value;
  }

  equals(other: UserId): boolean {
    return this.value === other.value;
  }
}
