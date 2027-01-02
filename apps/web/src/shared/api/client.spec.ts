import { describe, expect, it, vi } from 'vite-plus/test';

const { appendResponseHeaderMock } = vi.hoisted(() => ({
  appendResponseHeaderMock: vi.fn(),
}));

vi.mock('@tanstack/react-start/server', () => ({
  getRequest: vi.fn(
    () =>
      new Request('https://app.example.com/lists', {
        headers: { cookie: 'todolist_session=ssr-cookie' },
      }),
  ),
  appendResponseHeader: (name: string, value: string) => appendResponseHeaderMock(name, value),
}));

import { ApiProblemError } from './api-error-mapper';
import {
  apiClient,
  createBrowserFetch,
  createStatelessApiClient,
  isomorphicApiFetch,
  resolveApiBaseUrl,
  runBrowserApiFetch,
  unwrapApiResult,
} from './client';

describe('stateless api client', () => {
  it('resolves baseUrl cleanly for browser vs SSR and enforces credentials: same-origin', async () => {
    expect(resolveApiBaseUrl(false)).toBe('');
    expect(resolveApiBaseUrl(true)).toBe('http://internal.local');

    const baseFetch = vi.fn<typeof fetch>(async () => new Response('{}', { status: 200 }));
    const browserFetch = createBrowserFetch(baseFetch);
    await browserFetch('/api/lists', { method: 'GET' });
    expect(baseFetch).toHaveBeenCalledWith('/api/lists', {
      method: 'GET',
      credentials: 'same-origin',
    });

    const spy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response('{}', { status: 200 }));
    await runBrowserApiFetch({ input: '/api/lists' });
    expect(spy).toHaveBeenCalledWith('/api/lists', { credentials: 'same-origin' });
    spy.mockRestore();
  });

  it('createStatelessApiClient forwards requests via injected custom fetch and default apiClient', async () => {
    const customFetch = vi.fn<typeof fetch>(
      async () =>
        new Response(JSON.stringify({ status: 'ok' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
    );
    const client = createStatelessApiClient(customFetch);
    const res = await client.get({ url: '/health' });
    expect(res.data).toEqual({ status: 'ok' });

    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ id: 'u1' }), {
        status: 200,
        headers: {
          'content-type': 'application/json',
          'set-cookie': 'todolist_session=updated; Path=/',
        },
      }),
    );
    const ssrRes = await apiClient.get({ url: '/api/auth/me' });
    expect(ssrRes.data).toEqual({ id: 'u1' });
    expect(appendResponseHeaderMock).toHaveBeenCalledWith(
      'set-cookie',
      'todolist_session=updated; Path=/',
    );
    spy.mockRestore();
  });

  it('unwrapApiResult returns data on success and throws ApiProblemError on errors or non-ok status', () => {
    expect(
      unwrapApiResult({
        data: { id: '1' },
        response: new Response('{}', { status: 200 }),
      }),
    ).toEqual({ id: '1' });

    expect(() =>
      unwrapApiResult({
        error: { status: 401, code: 'UNAUTHORIZED', detail: 'Expired' },
        response: new Response('{}', { status: 401 }),
      }),
    ).toThrow(ApiProblemError);

    try {
      unwrapApiResult({
        response: new Response('', { status: 503, headers: { 'retry-after': '5' } }),
      });
      expect.unreachable('expected unwrapApiResult to throw');
    } catch (err) {
      expect(err).toBeInstanceOf(ApiProblemError);
      expect((err as ApiProblemError).code).toBe('UPSTREAM_UNAVAILABLE');
      expect((err as ApiProblemError).retryAfterSeconds).toBe(5);
    }

    expect(() => unwrapApiResult({ error: { code: 'FORBIDDEN' } })).toThrow(ApiProblemError);
  });

  it('isomorphicApiFetch executes server branch in Node environment', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ status: 'ok' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );
    const res = await isomorphicApiFetch({ input: '/api/auth/me' });
    expect(res.status).toBe(200);
    fetchSpy.mockRestore();
  });
});
