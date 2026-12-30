import { describe, expect, it } from 'vite-plus/test';

import { buildReorderAnnouncement, hasOrderChanged, moveItemByDelta } from './reorder-helpers';

describe('reorder-helpers', () => {
  const sample = [
    { id: 'a', title: 'Alpha' },
    { id: 'b', title: 'Beta' },
    { id: 'c', title: 'Gamma' },
  ];

  it('moves an item up or down cleanly without mutating original array', () => {
    const movedUp = moveItemByDelta(sample, 'b', -1);
    expect(movedUp?.map((item) => item.id)).toEqual(['b', 'a', 'c']);
    expect(sample.map((item) => item.id)).toEqual(['a', 'b', 'c']);

    const movedDown = moveItemByDelta(sample, 'b', 1);
    expect(movedDown?.map((item) => item.id)).toEqual(['a', 'c', 'b']);
  });

  it('returns null when attempting to move out of bounds or unknown id', () => {
    expect(moveItemByDelta(sample, 'a', -1)).toBeNull();
    expect(moveItemByDelta(sample, 'c', 1)).toBeNull();
    expect(moveItemByDelta(sample, 'missing', 1)).toBeNull();
  });

  it('detects order changes accurately', () => {
    expect(hasOrderChanged(sample, [...sample])).toBe(false);
    expect(hasOrderChanged(sample, [sample[1]!, sample[0]!, sample[2]!])).toBe(true);
    expect(hasOrderChanged(sample, sample.slice(0, 2))).toBe(true);
  });

  it('formats accessible pt-BR announcement', () => {
    expect(buildReorderAnnouncement('Estudos', 0, 3)).toBe('Estudos movido para a posição 1 de 3.');
  });
});
