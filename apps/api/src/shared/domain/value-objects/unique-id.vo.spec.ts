import { describe, expect, it } from 'vite-plus/test';

import { InvalidUniqueIdError } from '../errors/invalid-unique-id.error';
import { UniqueId } from './unique-id.vo';

describe('UniqueId', () => {
  it('generates a valid UUIDv7 using native Node crypto', () => {
    const id = UniqueId.create();
    expect(id.toString()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  it('reconstitutes, normalizes and compares UUID instances', () => {
    const raw = '0195A2B0-1234-7ABC-8DEF-0123456789AB';
    const first = UniqueId.fromString(`  ${raw}  `);
    const second = UniqueId.fromString(raw.toLowerCase());
    const different = UniqueId.fromString('0195a2b0-1234-7abc-8def-0123456789ac');
    expect(first.toString()).toBe(raw.toLowerCase());
    expect(first.equals(second)).toBe(true);
    expect(first.equals(different)).toBe(false);
  });

  it('throws InvalidUniqueIdError on invalid or unanchored values', () => {
    const valid = '0195a2b0-1234-7abc-8def-0123456789ab';
    expect(() => UniqueId.fromString('not-a-uuid')).toThrow(InvalidUniqueIdError);
    expect(() => UniqueId.fromString('')).toThrow(InvalidUniqueIdError);
    expect(() => UniqueId.fromString(`prefix-${valid}`)).toThrow(InvalidUniqueIdError);
    expect(() => UniqueId.fromString(`${valid}-suffix`)).toThrow(InvalidUniqueIdError);
  });
});
