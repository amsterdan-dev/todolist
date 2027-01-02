import { describe, expect, it } from 'vite-plus/test';
import { buildSanitizedResponse, buildUpstreamHeaders, resolveRequestId } from './proxy-headers';

describe('proxy-headers', () => {
  it('reuses trimmed valid incoming X-Request-Id and regenerates invalid or missing ones', () => {
    expect(resolveRequestId(new Headers({ 'x-request-id': '  req_123.abc-9  ' }))).toBe(
      'req_123.abc-9',
    );
    const generated = resolveRequestId(new Headers({ 'x-request-id': 'bad id with spaces!' }));
    expect(generated).toMatch(/^[0-9a-f-]{36}$/);
    expect(resolveRequestId(new Headers())).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('whitelists request headers and strips forbidden auth/forwarding/host headers', () => {
    const req = new Request('https://app.test/api/lists', {
      headers: {
        accept: 'application/json',
        'accept-language': 'pt-BR',
        'content-type': 'application/json',
        cookie: 'todolist_session=abc',
        authorization: 'Bearer attacker',
        'x-serverless-authorization': 'Bearer forged-iam',
        'proxy-authorization': 'Basic forged',
        'x-forwarded-for': '1.2.3.4',
        'x-client-ip': '9.9.9.9',
        'x-custom-secret': 'nope',
      },
    });

    const out = buildUpstreamHeaders(req, 'req-42', '203.0.113.5', 'real-iam-jwt');
    expect(out.get('accept')).toBe('application/json');
    expect(out.get('accept-language')).toBe('pt-BR');
    expect(out.get('content-type')).toBe('application/json');
    expect(out.get('cookie')).toBe('todolist_session=abc');
    expect(out.get('x-request-id')).toBe('req-42');
    expect(out.get('x-client-ip')).toBe('203.0.113.5');
    expect(out.get('authorization')).toBe('Bearer real-iam-jwt');
    expect(out.get('x-serverless-authorization')).toBeNull();
    expect(out.get('proxy-authorization')).toBeNull();
    expect(out.get('x-forwarded-for')).toBeNull();
    expect(out.get('x-custom-secret')).toBeNull();

    const minimal = buildUpstreamHeaders(
      new Request('https://app.test/api/lists'),
      'req-43',
      null,
      null,
    );
    expect(minimal.get('x-client-ip')).toBeNull();
    expect(minimal.get('authorization')).toBeNull();
  });

  it('whitelists response headers, preserves multiple Set-Cookie values, and drops bodies on 204/304', async () => {
    const upstreamHeaders = new Headers({
      'content-type': 'application/json',
      'x-request-id': 'upstream-req-1',
      'retry-after': '10',
      'x-internal-debug': 'leak',
      server: 'envoy',
    });
    upstreamHeaders.append('set-cookie', 'todolist_session=v1; Path=/; HttpOnly');
    upstreamHeaders.append('set-cookie', 'tz=UTC; Path=/');

    const okRes = buildSanitizedResponse(
      new Response(JSON.stringify({ ok: true }), { status: 200, headers: upstreamHeaders }),
      'fallback-id',
    );
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get('content-type')).toBe('application/json');
    expect(okRes.headers.get('x-request-id')).toBe('upstream-req-1');
    expect(okRes.headers.get('retry-after')).toBe('10');
    expect(okRes.headers.get('x-internal-debug')).toBeNull();
    expect(okRes.headers.get('server')).toBeNull();
    expect(okRes.headers.get('cache-control')).toBe('private, no-store');
    expect(okRes.headers.get('vary')).toBe('Cookie, Origin');
    expect(okRes.headers.getSetCookie()).toHaveLength(2);
    expect(await okRes.json()).toEqual({ ok: true });

    const stub204 = {
      status: 204,
      headers: new Headers(),
      body: new ReadableStream(),
    } as Response;
    const noContent = buildSanitizedResponse(stub204, 'fallback-204');
    expect(noContent.status).toBe(204);
    expect(noContent.body).toBeNull();
    expect(noContent.headers.get('x-request-id')).toBe('fallback-204');

    const stub304 = {
      status: 304,
      headers: new Headers(),
      body: new ReadableStream(),
    } as Response;
    const notModified = buildSanitizedResponse(stub304, 'fallback-304');
    expect(notModified.status).toBe(304);
    expect(notModified.body).toBeNull();
  });
});
