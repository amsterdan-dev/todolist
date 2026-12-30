import { describe, expect, it } from 'vite-plus/test';

import { InvalidPositionError } from '../errors/invalid-position.error';
import { InvalidUserIdError } from '../errors/invalid-user-id.error';
import { Position } from './position.vo';
import { UserId } from './user-id.vo';

describe('Shared Value Objects (UserId and Position)', () => {
  it('validates, normalizes and compares UserId values', () => {
    const first = UserId.fromString('  usr_abc123  ');
    const second = UserId.fromString('usr_abc123');
    const other = UserId.fromString('usr_other');
    expect(first.toString()).toBe('usr_abc123');
    expect(first.equals(second)).toBe(true);
    expect(first.equals(other)).toBe(false);
    expect(() => UserId.fromString('   ')).toThrow(InvalidUserIdError);
  });

  it('validates non-negative integer Position values', () => {
    const zero = Position.create(0);
    const five = Position.create(5);
    expect(zero.toNumber()).toBe(0);
    expect(zero.equals(Position.create(0))).toBe(true);
    expect(zero.equals(five)).toBe(false);
    expect(() => Position.create(-1)).toThrow(InvalidPositionError);
    expect(() => Position.create(1.5)).toThrow(InvalidPositionError);
    expect(() => Position.create(Number.NaN)).toThrow(InvalidPositionError);
  });
});
