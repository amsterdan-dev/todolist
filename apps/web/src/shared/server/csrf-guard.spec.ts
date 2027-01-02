import { describe, expect, it } from 'vite-plus/test';
import { isMutatingMethod, isZeroByteRoute, validateProxyCsrf } from './csrf-guard';

describe('csrf-guard', () => {
  const origin = 'https://app.example.com';

  it('classifies mutating methods and zero-byte routes accurately', () => {
    expect(isMutatingMethod('GET')).toBe(false);
    expect(isMutatingMethod('POST')).toBe(true);
    expect(isMutatingMethod('put')).toBe(true);
    expect(isMutatingMethod('DELETE')).toBe(true);

    expect(isZeroByteRoute('DELETE', '/api/lists/123')).toBe(true);
    expect(isZeroByteRoute('POST', '/api/auth/sign-out')).toBe(true);
    expect(isZeroByteRoute('POST', '/api/tasks/abc-1/toggle')).toBe(true);
    expect(isZeroByteRoute('POST', '/api/lists')).toBe(false);
    expect(isZeroByteRoute('PUT', '/api/lists/123')).toBe(false);
    expect(isZeroByteRoute('GET', '/api/auth/sign-out')).toBe(false);
  });

  it('skips CSRF checks for GET requests', () => {
    expect(validateProxyCsrf('GET', '/api/lists', new Headers(), origin)).toEqual({ ok: true });
  });

  it('rejects missing, null, mismatched Origin, or cross-site Sec-Fetch-Site with explicit reasons', () => {
    expect(validateProxyCsrf('POST', '/api/lists', new Headers(), origin)).toEqual({
      ok: false,
      reason: 'Invalid or missing Origin header.',
    });
    expect(
      validateProxyCsrf('POST', '/api/lists', new Headers({ origin: 'null' }), 'null'),
    ).toEqual({
      ok: false,
      reason: 'Invalid or missing Origin header.',
    });
    expect(
      validateProxyCsrf('POST', '/api/lists', new Headers({ origin: 'https://evil.test' }), origin),
    ).toEqual({
      ok: false,
      reason: 'Invalid or missing Origin header.',
    });
    expect(
      validateProxyCsrf(
        'POST',
        '/api/lists',
        new Headers({
          origin,
          'sec-fetch-site': 'cross-site',
          'content-type': 'application/json',
        }),
        origin,
      ),
    ).toEqual({
      ok: false,
      reason: 'Cross-site requests are not allowed.',
    });
  });

  it('enforces strict application/json on body routes and blocks simple form types on zero-byte routes', () => {
    expect(
      validateProxyCsrf(
        'POST',
        '/api/lists',
        new Headers({
          origin: `  ${origin}  `,
          'sec-fetch-site': ' SAME-ORIGIN ',
          'content-type': '  Application/JSON ; charset=utf-8 ',
        }),
        origin,
      ),
    ).toEqual({ ok: true });

    expect(
      validateProxyCsrf(
        'POST',
        '/api/lists',
        new Headers({ origin, 'content-type': 'text/plain' }),
        origin,
      ),
    ).toEqual({ ok: false, reason: 'Content-Type must be application/json.' });

    expect(validateProxyCsrf('POST', '/api/lists', new Headers({ origin }), origin)).toEqual({
      ok: false,
      reason: 'Content-Type must be application/json.',
    });

    expect(
      validateProxyCsrf('POST', '/api/auth/sign-out', new Headers({ origin }), origin),
    ).toEqual({ ok: true });

    expect(
      validateProxyCsrf(
        'DELETE',
        '/api/lists/123',
        new Headers({ origin, 'content-type': 'application/json' }),
        origin,
      ),
    ).toEqual({ ok: true });

    for (const forbidden of [
      'text/plain',
      'application/x-www-form-urlencoded',
      'multipart/form-data; boundary=abc',
    ]) {
      expect(
        validateProxyCsrf(
          'POST',
          '/api/auth/sign-out',
          new Headers({ origin, 'content-type': forbidden }),
          origin,
        ),
      ).toEqual({ ok: false, reason: 'Unsupported Content-Type for zero-body route.' });
    }
  });
});
