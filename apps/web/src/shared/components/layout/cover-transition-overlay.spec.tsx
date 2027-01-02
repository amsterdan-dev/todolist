import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import { axe } from 'vitest-axe';
import { renderWithProviders } from '@/test/render-with-providers';
import { CoverTransitionOverlay } from './cover-transition-overlay';

afterEach(() => {
  vi.useRealTimers();
});

describe('CoverTransitionOverlay', () => {
  it('renders nothing when active is null', () => {
    renderWithProviders(<CoverTransitionOverlay active={null} />);
    expect(screen.queryByTestId('cover-transition-overlay')).not.toBeInTheDocument();
  });

  it('portals fullscreen overlay directly into document.body and triggers onCovered after duration', async () => {
    vi.useFakeTimers();
    const onCovered = vi.fn();

    const { container } = renderWithProviders(
      <div data-testid="ancestor">
        <CoverTransitionOverlay
          active={{ illustration: 'rocket', color: 'blue', title: 'Sprint 4' }}
          mode="fullscreen"
          durationMs={200}
          onCovered={onCovered}
        />
      </div>,
    );

    const overlay = screen.getByTestId('cover-transition-overlay');
    expect(overlay).toHaveAttribute('data-mode', 'fullscreen');
    expect(overlay.className).toContain('fixed inset-0');
    expect(overlay.className).toContain('bg-blue-700');
    expect(overlay.parentElement).toBe(document.body);
    expect(container.querySelector('[data-testid="cover-transition-overlay"]')).toBeNull();
    expect(screen.getByText('Sprint 4')).toBeInTheDocument();

    expect(onCovered).not.toHaveBeenCalled();
    vi.advanceTimersByTime(200);
    expect(onCovered).toHaveBeenCalledTimes(1);

    vi.useRealTimers();
    expect(await axe(document.body)).toHaveNoViolations();
  });

  it('renders inline inside parent container in container mode (DemoAppFrame)', () => {
    vi.useFakeTimers();
    const onCovered = vi.fn();

    const { container } = renderWithProviders(
      <div className="relative overflow-hidden">
        <CoverTransitionOverlay
          active={{ illustration: 'garden', color: 'emerald', title: 'Casa' }}
          mode="container"
          durationMs={150}
          onCovered={onCovered}
        />
      </div>,
    );

    const overlay = screen.getByTestId('cover-transition-overlay');
    expect(overlay).toHaveAttribute('data-mode', 'container');
    expect(overlay.className).toContain('absolute inset-0');
    expect(overlay.className).toContain('bg-emerald-700');
    expect(container.contains(overlay)).toBe(true);

    vi.advanceTimersByTime(150);
    expect(onCovered).toHaveBeenCalledTimes(1);
  });
});
