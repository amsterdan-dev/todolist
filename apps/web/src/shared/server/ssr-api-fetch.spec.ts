import { describe, expect, it, vi } from 'vite-plus/test';
import {
  executeSsrApiFetch,
  getDefaultSsrApiFetchDeps,
  type SsrApiFetchDeps,
} from './ssr-api-fetch';

function makeDeps(overrides: Partial<SsrApiFetchDeps> = {}) {
  const getIdentityToken = vi.fn(async () => 'ssr-iam-jwt');
  const fetchFn = vi.fn<typeof fetch>();
  const deps: SsrApiFetchDeps = {
    apiBaseOrigin: 'http://api:8080',
    trustEdgeProxy: true,
    iamProvider: { getIdentityToken },
    fetchFn,
    ...overrides,
  };
  return { deps, getIdentityToken, fetchFn };
}

describe('executeSsrApiFetch', () => {
  it('fast-fails 401 without calling IAM or upstream when session cookie is missing on protected routes', async () => {
    const { deps, getIdentityToken } = makeDeps();
    const appendSetCookie = vi.fn();
    const res = await executeSsrApiFetch(
      '/api/lists',
      undefined,
      {
        request: new Request('https://app.example.com/lists'),
        appendSetCookie,
      },
      deps,
    );

    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({
      code: 'UNAUTHORIZED',
      detail: 'Authentication required.',
      requestId: 'ssr-unauthenticated',
    });
    expect(deps.fetchFn).not.toHaveBeenCalled();
    expect(getIdentityToken).not.toHaveBeenCalled();
    expect(appendSetCookie).not.toHaveBeenCalled();
  });

  it('forwards cookie, X-Client-IP, IAM Bearer token, timeout signal, and propagates Set-Cookie headers', async () => {
    const upstreamHeaders = new Headers({ 'content-type': 'application/json' });
    upstreamHeaders.append('set-cookie', 'todolist_session=refreshed; Path=/; HttpOnly');

    const fetchFn = vi.fn<typeof fetch>(async (url, init) => {
      const target = typeof url === 'string' ? url : url instanceof URL ? url.toString() : url.url;
      expect(target).toBe('http://api:8080/api/auth/me');
      expect(init?.method).toBe('GET');
      expect(init?.signal).toBeInstanceOf(AbortSignal);
      const headers = new Headers(init?.headers);
      expect(headers.get('cookie')).toBe('todolist_session=abc');
      expect(headers.get('x-client-ip')).toBe('203.0.113.55');
      expect(headers.get('authorization')).toBe('Bearer ssr-iam-jwt');
      return new Response(JSON.stringify({ id: 'u1' }), { status: 200, headers: upstreamHeaders });
    });

    const appendSetCookie = vi.fn();
    const res = await executeSsrApiFetch(
      new URL('https://app.example.com/api/auth/me'),
      undefined,
      {
        request: new Request('https://app.example.com/lists', {
          headers: {
            cookie: 'todolist_session=abc',
            'x-forwarded-for': '10.0.0.1, 203.0.113.55',
            'x-request-id': 'ssr-req-1',
          },
        }),
        appendSetCookie,
      },
      makeDeps({ fetchFn }).deps,
    );

    expect(res.status).toBe(200);
    expect(appendSetCookie).toHaveBeenCalledWith('todolist_session=refreshed; Path=/; HttpOnly');
  });

  it('allows public POST /api/auth/session with Request input and caches default deps', async () => {
    const fetchFn = vi.fn<typeof fetch>(async (_url, init) => {
      const headers = new Headers(init?.headers);
      expect(headers.get('x-client-ip')).toBeNull();
      expect(headers.get('authorization')).toBeNull();
      return new Response('{}', { status: 200 });
    });
    const reqInput = new Request('https://app.example.com/api/auth/session', { method: 'POST' });
    const res = await executeSsrApiFetch(
      reqInput,
      undefined,
      {
        request: new Request('https://app.example.com/sign-in'),
        appendSetCookie: vi.fn(),
      },
      makeDeps({
        trustEdgeProxy: false,
        iamProvider: { getIdentityToken: async () => null },
        fetchFn,
      }).deps,
    );
    expect(res.status).toBe(200);

    const d1 = getDefaultSsrApiFetchDeps();
    const d2 = getDefaultSsrApiFetchDeps();
    expect(d1).toBe(d2);
  });
});
