import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vite-plus/test';
import { axe } from 'vitest-axe';
import { ThemeToggle } from './theme-toggle';

describe('ThemeToggle', () => {
  it('toggles dark class on documentElement, writes theme cookie, and passes axe', async () => {
    const user = userEvent.setup();
    document.documentElement.classList.remove('dark');

    const { container } = render(<ThemeToggle initialPreference="light" />);
    expect(await axe(container)).toHaveNoViolations();

    const btn = screen.getByRole('button', { name: 'Ativar tema escuro' });
    await user.click(btn);

    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.cookie).toContain('theme=dark');
    expect(screen.getByRole('button', { name: 'Ativar tema claro' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Ativar tema claro' }));
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(document.cookie).toContain('theme=light');
  });
});
