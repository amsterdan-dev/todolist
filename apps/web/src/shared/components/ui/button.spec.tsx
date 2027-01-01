import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vite-plus/test';
import { axe } from 'vitest-axe';
import { renderWithProviders } from '@/test/render-with-providers';
import { Button } from './button';

describe('shared/components/ui/Button (Base UI)', () => {
  it('renders accessible Base UI button and handles click interactions', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();

    const { container } = renderWithProviders(<Button onClick={onClick}>Entrar</Button>);

    const btn = screen.getByRole('button', { name: 'Entrar' });
    expect(btn).toBeInTheDocument();
    await user.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });
});
