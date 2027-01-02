import { describe, expect, it, vi } from 'vite-plus/test';
import { createStatelessApiClient } from '@/shared/api';
import { parseListId } from '@/shared/kernel';
import { createHttpListRepository } from './http-list-repository';

const LIST_UUID = '01900000-0000-7000-8000-000000000001';
const LIST_ID = parseListId(LIST_UUID)!;

const sampleListDto = {
  id: LIST_UUID,
  title: 'Trabalho',
  color: 'blue',
  illustration: 'rocket',
  position: 0,
  createdAt: '2027-01-02T10:00:00Z',
  updatedAt: '2027-01-02T10:00:00Z',
};

function makeClientWith(handler: (url: string, method: string) => Promise<Response>) {
  const fetchFn = vi.fn<typeof fetch>((input, init) => {
    const url =
      typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const method = (
      init?.method ?? (input instanceof Request ? input.method : 'GET')
    ).toUpperCase();
    return handler(url, method);
  });
  return createStatelessApiClient(fetchFn);
}

describe('createHttpListRepository', () => {
  it('supports listSummaries, getSummaryById, create, update, reorder, and remove', async () => {
    const client = makeClientWith(async (url, method) => {
      if (url.endsWith('/api/lists') && method === 'GET') {
        return new Response(
          JSON.stringify([{ ...sampleListDto, totalTasks: 3, completedTasks: 1 }]),
          {
            status: 200,
            headers: { 'content-type': 'application/json' },
          },
        );
      }
      if (url.endsWith(`/api/lists/${LIST_UUID}`) && method === 'GET') {
        return new Response(
          JSON.stringify({ ...sampleListDto, totalTasks: 3, completedTasks: 1 }),
          {
            status: 200,
            headers: { 'content-type': 'application/json' },
          },
        );
      }
      if (url.endsWith('/api/lists') && method === 'POST') {
        return new Response(
          JSON.stringify({ ...sampleListDto, color: 'unknown', illustration: 'unknown' }),
          {
            status: 201,
            headers: { 'content-type': 'application/json' },
          },
        );
      }
      if (url.endsWith(`/api/lists/${LIST_UUID}`) && method === 'PUT') {
        return new Response(JSON.stringify({ ...sampleListDto, title: 'Editada' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      return new Response(null, { status: 204 });
    });

    const repo = createHttpListRepository(client);
    const summaries = await repo.listSummaries();
    expect(summaries).toHaveLength(1);
    expect(summaries[0]).toMatchObject({ id: LIST_ID, totalTasks: 3, completedTasks: 1 });

    expect(await repo.getSummaryById(LIST_ID)).toMatchObject({ title: 'Trabalho', totalTasks: 3 });

    const created = await repo.create({ title: 'Trabalho', color: 'blue', illustration: 'rocket' });
    expect(created.color).toBe('slate');
    expect(created.illustration).toBe('sunburst');

    expect(await repo.create({ title: 'Default' })).toBeDefined();

    const updated = await repo.update({
      listId: LIST_ID,
      title: 'Editada',
      color: 'rose',
      illustration: 'stars',
    });
    expect(updated.title).toBe('Editada');

    await expect(repo.reorder([LIST_ID])).resolves.toBeUndefined();
    await expect(repo.remove(LIST_ID)).resolves.toBeUndefined();
  });

  it('maps HTTP errors and network failures cleanly to DomainError', async () => {
    const statuses: Array<[number, string, string]> = [
      [400, 'LIST_LIMIT_REACHED', 'invalid_input'],
      [401, 'UNAUTHORIZED', 'unauthenticated'],
      [403, 'FORBIDDEN', 'forbidden'],
      [404, 'LIST_NOT_FOUND', 'not_found'],
      [503, 'UPSTREAM_UNAVAILABLE', 'unavailable'],
      [500, 'INTERNAL_SERVER_ERROR', 'unexpected'],
    ];
    for (const [status, code, kind] of statuses) {
      const client = makeClientWith(
        async () =>
          new Response(JSON.stringify({ status, code, detail: 'msg' }), {
            status,
            headers: { 'content-type': 'application/problem+json' },
          }),
      );
      await expect(createHttpListRepository(client).listSummaries()).rejects.toMatchObject({
        __domainError: true,
        kind,
        code,
      });
    }

    const netClient = makeClientWith(async () => {
      throw new Error('ECONNRESET');
    });
    await expect(createHttpListRepository(netClient).remove(LIST_ID)).rejects.toMatchObject({
      kind: 'unavailable',
      code: 'UPSTREAM_UNAVAILABLE',
    });

    const invalidIdClient = makeClientWith(
      async () =>
        new Response(JSON.stringify({ ...sampleListDto, id: 'not-uuid' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
    );
    await expect(
      createHttpListRepository(invalidIdClient).getSummaryById(LIST_ID),
    ).rejects.toMatchObject({
      code: 'INVALID_ID',
    });
  });
});
