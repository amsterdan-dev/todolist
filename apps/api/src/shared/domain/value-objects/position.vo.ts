import { InvalidPositionError } from '../errors/invalid-position.error';

export class Position {
  private readonly value: number;

  private constructor(value: number) {
    this.value = value;
  }

  static create(raw: number): Position {
    if (!Number.isInteger(raw) || raw < 0) {
      throw new InvalidPositionError(raw);
    }
    return new Position(raw);
  }

  toNumber(): number {
    return this.value;
  }

  equals(other: Position): boolean {
    return this.value === other.value;
  }
}
