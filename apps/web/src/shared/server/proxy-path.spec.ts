import { describe, expect, it } from 'vite-plus/test';
import {
  buildProblemResponse,
  buildUpstreamUrl,
  extractRawPathname,
  hasSessionCookie,
  hasSuspiciousPathChars,
  isAllowedProxyPath,
  isPublicProxyRoute,
} from './proxy-path';

describe('proxy-path', () => {
  it('extracts raw pathname before query or hash without decoding', () => {
    expect(extractRawPathname('https://app.test/api/lists?status=open#top')).toBe('/api/lists');
    expect(extractRawPathname('/api/..%2fhealth?x=1')).toBe('/api/..%2fhealth');
    expect(extractRawPathname('/api/lists#frag')).toBe('/api/lists');
    expect(extractRawPathname('/api/lists')).toBe('/api/lists');
    expect(extractRawPathname('?only=query')).toBe('');
    expect(extractRawPathname('prefix/http://nested/path?x=1')).toBe('prefix/http://nested/path');
  });

  it('rejects suspicious traversal, double slashes, backslashes, encoded slashes/dots/nulls, and control chars', () => {
    for (const bad of [
      '/api/../health',
      '/api//lists',
      '/api/lists\\admin',
      '/api/%2e%2e/health',
      '/api/%2Fadmin',
      '/api/%5Cadmin',
      '/api/lists%00',
      '/api/lists\x01',
      '/api/lists\x1f',
      '/api/lists\x7f',
    ]) {
      expect(hasSuspiciousPathChars(bad)).toBe(true);
      expect(buildUpstreamUrl(`https://app.test${bad}`, 'http://api:8080')).toEqual({
        ok: false,
        status: 400,
      });
    }
    expect(hasSuspiciousPathChars('/api/lists/550e8400-e29b-41d4-a716-446655440000')).toBe(false);
  });

  it('enforces strict proxy route allowlist and preserves query strings on apiBaseOrigin', () => {
    const allowed = [
      '/api/auth/session',
      '/api/auth/sign-out',
      '/api/auth/me',
      '/api/lists',
      '/api/lists/reorder',
      '/api/lists/01900000-0000-7000-8000-000000000001',
      '/api/lists/01900000-0000-7000-8000-000000000001/tasks',
      '/api/lists/01900000-0000-7000-8000-000000000001/tasks/reorder',
      '/api/tasks/01900000-0000-7000-8000-000000000002',
      '/api/tasks/01900000-0000-7000-8000-000000000002/toggle',
    ];
    for (const p of allowed) {
      expect(isAllowedProxyPath(p)).toBe(true);
    }

    expect(isAllowedProxyPath('/api/admin')).toBe(false);
    expect(isAllowedProxyPath('/health')).toBe(false);
    expect(buildUpstreamUrl('https://app.test/api/unknown', 'http://api:8080')).toEqual({
      ok: false,
      status: 404,
    });

    const built = buildUpstreamUrl('https://app.test/api/lists?status=pending', 'http://api:8080');
    expect(built.ok).toBe(true);
    if (built.ok) {
      expect(built.targetUrl.toString()).toBe('http://api:8080/api/lists?status=pending');
    }
  });

  it('identifies public routes and detects non-empty todolist_session cookie', () => {
    expect(isPublicProxyRoute('POST', '/api/auth/session')).toBe(true);
    expect(isPublicProxyRoute('post', '/api/auth/sign-out')).toBe(true);
    expect(isPublicProxyRoute('GET', '/api/auth/session')).toBe(false);
    expect(isPublicProxyRoute('POST', '/api/lists')).toBe(false);

    expect(hasSessionCookie(null)).toBe(false);
    expect(hasSessionCookie('')).toBe(false);
    expect(hasSessionCookie('other=value; theme=dark')).toBe(false);
    expect(hasSessionCookie('=noname; malformed; todolist_session=   ')).toBe(false);
    expect(hasSessionCookie('other=1; todolist_session=  abc123  ; theme=dark')).toBe(true);
  });

  it('builds RFC 9457 application/problem+json responses with optional Retry-After', async () => {
    const res = buildProblemResponse({
      status: 503,
      code: 'UPSTREAM_UNAVAILABLE',
      detail: 'Unavailable',
      requestId: 'req-1',
      retryAfter: '5',
    });
    expect(res.status).toBe(503);
    expect(res.headers.get('content-type')).toBe('application/problem+json');
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(res.headers.get('vary')).toBe('Cookie, Origin');
    expect(res.headers.get('x-request-id')).toBe('req-1');
    expect(res.headers.get('retry-after')).toBe('5');
    expect(await res.json()).toEqual({
      type: 'about:blank',
      title: 'UPSTREAM_UNAVAILABLE',
      status: 503,
      detail: 'Unavailable',
      code: 'UPSTREAM_UNAVAILABLE',
      requestId: 'req-1',
    });

    const noRetry = buildProblemResponse({
      status: 401,
      code: 'UNAUTHORIZED',
      detail: 'No session',
      requestId: 'req-2',
    });
    expect(noRetry.headers.get('retry-after')).toBeNull();
  });
});
