import { randomUUIDv7 } from 'node:crypto';

import { InvalidIdError } from '../errors/invalid-id.error';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class UniqueId {
  private readonly value: string;

  private constructor(value: string) {
    this.value = value;
  }

  static create(): UniqueId {
    return new UniqueId(randomUUIDv7());
  }

  static fromString(raw: string): UniqueId {
    const normalized = raw.trim();
    if (!UUID_REGEX.test(normalized)) {
      throw new InvalidIdError(raw);
    }
    return new UniqueId(normalized.toLowerCase());
  }

  toString(): string {
    return this.value;
  }

  equals(other: UniqueId): boolean {
    return this.value === other.value;
  }
}
