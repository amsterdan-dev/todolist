import { describe, expect, it } from 'vite-plus/test';
import { cn } from './cn';

describe('shared/lib/cn', () => {
  it('merges conditional and conflicting Tailwind classes', () => {
    const includeHidden = Boolean(0);
    expect(cn('px-2 py-1', includeHidden && 'hidden', 'px-4')).toBe('py-1 px-4');
  });
});
