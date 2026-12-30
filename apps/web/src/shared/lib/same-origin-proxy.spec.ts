import { describe, expect, it, vi } from 'vite-plus/test';

import { forwardSameOriginRequest } from './same-origin-proxy';

const CONFIG = {
  apiInternalUrl: 'http://api:3001',
  appUrl: 'http://localhost:3000',
};

describe('forwardSameOriginRequest', () => {
  it('blocks disallowed paths and path traversal attempts (anti-SSRF)', async () => {
    const fetchSpy = vi.fn<typeof fetch>();
    const badPath = new Request('http://localhost:3000/internal/secret');
    const traversal = new Request('http://localhost:3000/rpc/%2e%2e/health');

    expect((await forwardSameOriginRequest(badPath, CONFIG, fetchSpy)).status).toBe(403);
    expect((await forwardSameOriginRequest(traversal, CONFIG, fetchSpy)).status).toBe(403);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('enforces CSRF Origin and Content-Type on non-safe /rpc/* mutations', async () => {
    const fetchSpy = vi.fn<typeof fetch>();
    const wrongOrigin = new Request('http://localhost:3000/rpc/lists/create', {
      method: 'POST',
      headers: { origin: 'https://evil.example', 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'X' }),
    });
    const badMime = new Request('http://localhost:3000/rpc/lists/create', {
      method: 'POST',
      headers: { origin: 'http://localhost:3000', 'content-type': 'text/plain' },
      body: 'hello',
    });
    const missingMimeWithBody = new Request('http://localhost:3000/rpc/lists/create', {
      method: 'POST',
      headers: { origin: 'http://localhost:3000' },
      body: 'raw',
    });

    expect((await forwardSameOriginRequest(wrongOrigin, CONFIG, fetchSpy)).status).toBe(403);
    expect((await forwardSameOriginRequest(badMime, CONFIG, fetchSpy)).status).toBe(403);
    expect((await forwardSameOriginRequest(missingMimeWithBody, CONFIG, fetchSpy)).status).toBe(
      403,
    );
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('overwrites spoofed x-forwarded-for, preserves redirect: manual and forwards multiple Set-Cookie headers', async () => {
    const upstreamHeaders = new Headers({ location: '/lists' });
    upstreamHeaders.append('set-cookie', 'a=1; Path=/; HttpOnly');
    upstreamHeaders.append('set-cookie', 'b=2; Path=/; HttpOnly');

    const fetchSpy = vi.fn<typeof fetch>(async () => {
      return new Response(null, { status: 302, headers: upstreamHeaders });
    });

    const request = new Request('http://localhost:3000/api/auth/callback/google?code=123', {
      method: 'GET',
      headers: {
        'x-real-ip': '203.0.113.10',
        'x-forwarded-for': '198.51.100.99, 10.0.0.1',
        'x-request-id': 'req-abc-123',
      },
    });

    const response = await forwardSameOriginRequest(request, CONFIG, fetchSpy);
    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe('/lists');
    expect(response.headers.get('x-request-id')).toBe('req-abc-123');
    expect(response.headers.getSetCookie()).toEqual([
      'a=1; Path=/; HttpOnly',
      'b=2; Path=/; HttpOnly',
    ]);

    const firstCall = fetchSpy.mock.calls[0];
    expect(firstCall?.[1]?.redirect).toBe('manual');
    const forwardedHeaders = new Headers(firstCall?.[1]?.headers);
    expect(forwardedHeaders.get('x-forwarded-for')).toBe('203.0.113.10');
    expect(forwardedHeaders.get('x-real-ip')).toBe('203.0.113.10');
    expect(forwardedHeaders.get('x-forwarded-host')).toBe('localhost:3000');
    expect(forwardedHeaders.get('x-forwarded-proto')).toBe('http');
  });

  it('allows valid application/json; charset=utf-8 and empty-body RPC calls', async () => {
    const fetchSpy = vi.fn<typeof fetch>(async () => Response.json({ ok: true }));
    const withCharset = new Request('http://localhost:3000/rpc/lists/create', {
      method: 'POST',
      headers: {
        origin: 'http://localhost:3000',
        'content-type': 'application/json; charset=utf-8',
      },
      body: JSON.stringify({ title: 'Valid' }),
    });
    const emptyBody = new Request('http://localhost:3000/rpc/lists/list', {
      method: 'POST',
      headers: { origin: 'http://localhost:3000' },
    });

    expect((await forwardSameOriginRequest(withCharset, CONFIG, fetchSpy)).status).toBe(200);
    expect((await forwardSameOriginRequest(emptyBody, CONFIG, fetchSpy)).status).toBe(200);
  });
});
