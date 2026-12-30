import { describe, expect, it } from 'vite-plus/test';

import { formatGreeting } from './format-greeting';

describe('formatGreeting', () => {
  it('formats greeting with trimmed product name', () => {
    expect(formatGreeting('  TodoList  ')).toBe('Bem-vindo ao TodoList');
  });

  it('falls back when product name is blank', () => {
    expect(formatGreeting('   ')).toBe('Bem-vindo!');
  });
});
