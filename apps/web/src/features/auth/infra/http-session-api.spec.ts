import { describe, expect, it, vi } from 'vite-plus/test';
import { createStatelessApiClient } from '@/shared/api';
import { createHttpSessionApi } from './http-session-api';

function makeClientWith(handler: (url: string, init?: RequestInit) => Promise<Response>) {
  const fetchFn = vi.fn<typeof fetch>((input, init) => {
    const url =
      typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    return handler(url, init);
  });
  return createStatelessApiClient(fetchFn);
}

describe('createHttpSessionApi', () => {
  it('calls session, me, and sign-out endpoints and maps user DTO to domain model', async () => {
    const client = makeClientWith(async (url) => {
      if (url.endsWith('/api/auth/sign-out')) {
        return new Response(null, { status: 204 });
      }
      return new Response(
        JSON.stringify({ id: 'uid-99', name: 'Grace', email: 'grace@example.com' }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    });
    const api = createHttpSessionApi(client);

    expect(await api.createSession('tok-1', 'Grace')).toEqual({
      id: 'uid-99',
      name: 'Grace',
      email: 'grace@example.com',
    });
    expect(await api.createSession('tok-2')).toMatchObject({ id: 'uid-99' });
    expect(await api.getCurrentUser()).toMatchObject({ email: 'grace@example.com' });
    await expect(api.signOut()).resolves.toBeUndefined();
  });

  it('translates HTTP problem statuses, invalid user IDs, and network errors into DomainError', async () => {
    const statuses: Array<[number, string, string]> = [
      [400, 'INVALID_EMAIL', 'invalid_input'],
      [422, 'VALIDATION_FAILED', 'invalid_input'],
      [401, 'UNAUTHORIZED', 'unauthenticated'],
      [403, 'EMAIL_NOT_VERIFIED', 'forbidden'],
      [404, 'LIST_NOT_FOUND', 'not_found'],
      [429, 'TOO_MANY_REQUESTS', 'unavailable'],
      [503, 'UPSTREAM_UNAVAILABLE', 'unavailable'],
      [500, 'INTERNAL_SERVER_ERROR', 'unexpected'],
    ];
    for (const [status, code, kind] of statuses) {
      const client = makeClientWith(
        async () =>
          new Response(JSON.stringify({ status, code, detail: 'err' }), {
            status,
            headers: { 'content-type': 'application/problem+json', 'retry-after': '5' },
          }),
      );
      await expect(createHttpSessionApi(client).getCurrentUser()).rejects.toMatchObject({
        __domainError: true,
        kind,
        code,
        retryAfterSeconds: 5,
      });
    }

    const badUserClient = makeClientWith(
      async () =>
        new Response(JSON.stringify({ id: '   ', name: 'Bad', email: 'a@b.com' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
    );
    await expect(createHttpSessionApi(badUserClient).getCurrentUser()).rejects.toMatchObject({
      code: 'INVALID_USER_ID',
    });

    const netClient = makeClientWith(async () => {
      throw new Error('offline');
    });
    await expect(createHttpSessionApi(netClient).signOut()).rejects.toMatchObject({
      kind: 'unavailable',
      code: 'UPSTREAM_UNAVAILABLE',
    });
  });
});
