import { describe, expect, it } from 'vite-plus/test';
import { countCodePoints, trimNormalized } from './text';

describe('shared/kernel/text', () => {
  it('trims leading and trailing whitespace', () => {
    expect(trimNormalized('  hello world  ')).toBe('hello world');
    expect(trimNormalized('   ')).toBe('');
  });

  it('counts Unicode code points identically to Go utf8.RuneCountInString', () => {
    expect(countCodePoints('')).toBe(0);
    expect(countCodePoints('abc')).toBe(3);
    expect(countCodePoints('😀')).toBe(1);
    expect(countCodePoints('a😀b')).toBe(3);
  });
});
