import { describe, expect, it } from 'vite-plus/test';
import { parseListId, type ListId } from '@/shared/kernel';
import {
  buildListReorderPlan,
  ensureWithinListLimit,
  MAX_LIST_TITLE_CODE_POINTS,
  MAX_LISTS_PER_USER,
  validateListTitle,
} from './list-policy';

function makeId(n: number): ListId {
  return parseListId(`01900000-0000-7000-8000-${String(n).padStart(12, '0')}`)!;
}

describe('list-policy', () => {
  it('validates list titles (1..80 Unicode code points) and 200-list limit', () => {
    expect(validateListTitle('  Compras  ')).toBe('Compras');
    expect(validateListTitle('🚀'.repeat(MAX_LIST_TITLE_CODE_POINTS))).toBe(
      '🚀'.repeat(MAX_LIST_TITLE_CODE_POINTS),
    );
    expect(validateListTitle('')).toBeNull();
    expect(validateListTitle('   ')).toBeNull();
    expect(validateListTitle('a'.repeat(MAX_LIST_TITLE_CODE_POINTS + 1))).toBeNull();

    expect(ensureWithinListLimit(MAX_LISTS_PER_USER - 1)).toBeNull();
    expect(ensureWithinListLimit(MAX_LISTS_PER_USER)).toEqual({
      __domainError: true,
      kind: 'invalid_input',
      code: 'LIST_LIMIT_REACHED',
    });
  });

  it('builds exact bijection reorder plans and rejects empty, >200, missing, duplicate, or foreign IDs', () => {
    const a = makeId(1);
    const b = makeId(2);
    const c = makeId(3);
    const foreign = makeId(99);

    expect(buildListReorderPlan([a, b, c], [c, a, b])).toEqual([c, a, b]);
    expect(buildListReorderPlan([], [])).toBeNull();
    expect(buildListReorderPlan([a, b], [a])).toBeNull();
    expect(buildListReorderPlan([a, b], [a, foreign])).toBeNull();
    expect(buildListReorderPlan([a, b], [a, a])).toBeNull();

    const ids200 = Array.from({ length: MAX_LISTS_PER_USER }, (_, i) => makeId(i + 1));
    expect(buildListReorderPlan(ids200, ids200)).toHaveLength(MAX_LISTS_PER_USER);
    const ids201 = [...ids200, makeId(201)];
    expect(buildListReorderPlan(ids201, ids201)).toBeNull();
  });
});
