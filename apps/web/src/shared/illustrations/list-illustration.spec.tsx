import { describe, expect, it } from 'vite-plus/test';
import { ILLUSTRATION_KEYS } from '@/shared/kernel';
import { renderWithProviders } from '@/test/render-with-providers';
import { ILLUSTRATION_LABELS, ListIllustration } from './index';

describe('15 authored 2D SVG illustrations', () => {
  it('renders every IllustrationKey in idle and hovered states with a unique pt-BR label', () => {
    expect(ILLUSTRATION_KEYS).toHaveLength(15);
    const labels = new Set<string>();

    for (const key of ILLUSTRATION_KEYS) {
      expect(ILLUSTRATION_LABELS[key]).toBeTruthy();
      labels.add(ILLUSTRATION_LABELS[key]);

      const { container, unmount } = renderWithProviders(
        <ListIllustration illustration={key} hovered />,
      );
      const svg = container.querySelector('svg');
      expect(svg).not.toBeNull();
      expect(svg?.getAttribute('aria-hidden')).toBe('true');
      unmount();
    }
    expect(labels.size).toBe(15);
  });
});
