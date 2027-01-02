import { describe, expect, it, vi } from 'vite-plus/test';
import {
  getDefaultProxyDeps,
  handleSameOriginProxy,
  type SameOriginProxyDeps,
} from './same-origin-proxy';

function makeDeps(overrides: Partial<SameOriginProxyDeps> = {}) {
  const getIdentityToken = vi.fn(async () => 'iam-jwt');
  const fetchFn = vi.fn<typeof fetch>();
  const deps: SameOriginProxyDeps = {
    appOrigin: 'https://app.example.com',
    apiBaseOrigin: 'http://api:8080',
    trustEdgeProxy: true,
    iamProvider: { getIdentityToken },
    fetchFn,
    ...overrides,
  };
  return { deps, getIdentityToken, fetchFn };
}

describe('handleSameOriginProxy', () => {
  it('returns 405 for disallowed methods and 400/404 for invalid/unknown paths without waking upstream', async () => {
    const { deps, getIdentityToken } = makeDeps();
    const res405 = await handleSameOriginProxy(
      new Request('https://app.example.com/api/lists', { method: 'PATCH' }),
      deps,
    );
    expect(res405.status).toBe(405);
    expect(await res405.json()).toMatchObject({
      code: 'METHOD_NOT_ALLOWED',
      detail: 'HTTP method PATCH is not allowed.',
    });

    const res400 = await handleSameOriginProxy(
      new Request('https://app.example.com/api/..%2fhealth'),
      deps,
    );
    expect(res400.status).toBe(400);
    expect(await res400.json()).toMatchObject({
      code: 'INVALID_ID',
      detail: 'Invalid or unknown API path.',
    });

    const res404 = await handleSameOriginProxy(
      new Request('https://app.example.com/api/secret'),
      deps,
    );
    expect(res404.status).toBe(404);
    expect(await res404.json()).toMatchObject({
      code: 'NOT_FOUND',
      detail: 'Invalid or unknown API path.',
    });
    expect(deps.fetchFn).not.toHaveBeenCalled();
    expect(getIdentityToken).not.toHaveBeenCalled();
  });

  it('fast-fails 401 without cookie outside public auth routes and blocks CSRF 403 before calling IAM', async () => {
    const { deps, getIdentityToken } = makeDeps();
    const noCookie = await handleSameOriginProxy(
      new Request('https://app.example.com/api/lists'),
      deps,
    );
    expect(noCookie.status).toBe(401);
    expect(await noCookie.json()).toMatchObject({
      code: 'UNAUTHORIZED',
      detail: 'Authentication required.',
    });

    const badCsrf = await handleSameOriginProxy(
      new Request('https://app.example.com/api/auth/session', {
        method: 'POST',
        headers: { origin: 'https://evil.example', 'content-type': 'application/json' },
        body: JSON.stringify({ idToken: 'abc' }),
      }),
      deps,
    );
    expect(badCsrf.status).toBe(403);
    expect(await badCsrf.json()).toMatchObject({
      code: 'FORBIDDEN',
      detail: 'Invalid or missing Origin header.',
    });

    expect(deps.fetchFn).not.toHaveBeenCalled();
    expect(getIdentityToken).not.toHaveBeenCalled();
  });

  it('rejects oversized body with 413 and forwards exact body on POST and undefined body on GET', async () => {
    const fetchFn = vi.fn<typeof fetch>(async (url, init) => {
      const target = typeof url === 'string' ? url : url instanceof URL ? url.toString() : url.url;
      const headers = new Headers(init?.headers);
      expect(headers.get('authorization')).toBe('Bearer iam-jwt');
      expect(headers.get('x-client-ip')).toBe('203.0.113.9');
      expect(headers.get('x-serverless-authorization')).toBeNull();
      expect(init?.redirect).toBe('manual');
      if (init?.method === 'POST') {
        expect(target).toBe('http://api:8080/api/auth/session');
        expect(init.body).toBeInstanceOf(Uint8Array);
        expect(new TextDecoder().decode(init.body as Uint8Array)).toBe('{"idToken":"tok-1"}');
      } else {
        expect(target).toBe('http://api:8080/api/lists');
        expect(init?.body).toBeUndefined();
      }
      return new Response(JSON.stringify({ id: 'u1' }), {
        status: 200,
        headers: {
          'content-type': 'application/json',
          'set-cookie': 'todolist_session=signed; HttpOnly; Path=/',
          'x-secret-upstream': 'drop-me',
        },
      });
    });
    const { deps } = makeDeps({ fetchFn });

    const tooLarge = await handleSameOriginProxy(
      new Request('https://app.example.com/api/auth/session', {
        method: 'POST',
        headers: {
          origin: 'https://app.example.com',
          'content-type': 'application/json',
          'content-length': '70000',
        },
      }),
      deps,
    );
    expect(tooLarge.status).toBe(413);
    expect(fetchFn).not.toHaveBeenCalled();

    const okPost = await handleSameOriginProxy(
      new Request('https://app.example.com/api/auth/session', {
        method: 'POST',
        headers: {
          origin: 'https://app.example.com',
          'content-type': 'application/json',
          'x-forwarded-for': '10.0.0.1, 203.0.113.9',
          'x-serverless-authorization': 'Bearer forged',
        },
        body: JSON.stringify({ idToken: 'tok-1' }),
      }),
      deps,
    );
    expect(okPost.status).toBe(200);
    expect(okPost.headers.get('x-secret-upstream')).toBeNull();
    expect(okPost.headers.getSetCookie()).toEqual(['todolist_session=signed; HttpOnly; Path=/']);
    expect(await okPost.json()).toEqual({ id: 'u1' });

    const okGet = await handleSameOriginProxy(
      new Request('https://app.example.com/api/lists', {
        headers: {
          cookie: 'todolist_session=signed',
          'x-forwarded-for': '203.0.113.9',
        },
      }),
      deps,
    );
    expect(okGet.status).toBe(200);
  });

  it('synthesizes 502/503/504 and network errors into 503 UPSTREAM_UNAVAILABLE with Retry-After', async () => {
    for (const status of [502, 503, 504]) {
      const { deps } = makeDeps({
        fetchFn: vi.fn<typeof fetch>(async () => new Response('bad gw', { status })),
      });
      const res = await handleSameOriginProxy(
        new Request('https://app.example.com/api/lists', {
          headers: { cookie: 'todolist_session=valid' },
        }),
        deps,
      );
      expect(res.status).toBe(503);
      expect(res.headers.get('retry-after')).toBe('5');
      expect(await res.json()).toMatchObject({
        code: 'UPSTREAM_UNAVAILABLE',
        detail: 'Service is temporarily unavailable. Please try again.',
      });
    }

    const { deps: customRetryDeps } = makeDeps({
      fetchFn: vi.fn<typeof fetch>(
        async () => new Response('busy', { status: 503, headers: { 'retry-after': '12' } }),
      ),
    });
    const customRetryRes = await handleSameOriginProxy(
      new Request('https://app.example.com/api/lists', {
        headers: { cookie: 'todolist_session=valid' },
      }),
      customRetryDeps,
    );
    expect(customRetryRes.headers.get('retry-after')).toBe('12');

    const { deps: networkErrDeps } = makeDeps({
      fetchFn: vi.fn<typeof fetch>(async () => {
        throw new Error('ECONNREFUSED');
      }),
    });
    const netRes = await handleSameOriginProxy(
      new Request('https://app.example.com/api/lists', {
        headers: { cookie: 'todolist_session=valid' },
      }),
      networkErrDeps,
    );
    expect(netRes.status).toBe(503);
    expect(netRes.headers.get('retry-after')).toBe('5');
    expect(await netRes.json()).toMatchObject({
      code: 'UPSTREAM_UNAVAILABLE',
      detail: 'Service is temporarily unavailable. Please try again.',
    });
  });

  it('caches default proxy dependencies and falls back to globalThis.fetch when fetchFn is omitted', async () => {
    const first = getDefaultProxyDeps();
    const second = getDefaultProxyDeps();
    expect(first).toBe(second);
    expect(first.apiBaseOrigin).toBeTruthy();

    const spy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    const res = await handleSameOriginProxy(
      new Request('https://app.example.com/api/lists', {
        headers: { cookie: 'todolist_session=ok' },
      }),
      {
        appOrigin: 'https://app.example.com',
        apiBaseOrigin: 'http://api:8080',
        trustEdgeProxy: false,
        iamProvider: { getIdentityToken: async () => null },
      },
    );
    expect(res.status).toBe(200);
    spy.mockRestore();
  });
});
