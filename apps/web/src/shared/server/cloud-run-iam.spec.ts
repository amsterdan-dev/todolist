import { describe, expect, it, vi } from 'vite-plus/test';
import { createCloudRunIamTokenProvider } from './cloud-run-iam';

function makeFakeJwt(payload: unknown): string {
  const header = Buffer.from(JSON.stringify({ alg: 'RS256' })).toString('base64url');
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${header}.${body}.sig`;
}

describe('createCloudRunIamTokenProvider', () => {
  it('returns null without calling metadata server when disabled', async () => {
    const fetchFn = vi.fn<typeof fetch>();
    const provider = createCloudRunIamTokenProvider({
      enabled: false,
      audience: 'https://api.run.app',
      fetchFn,
    });
    expect(await provider.getIdentityToken()).toBeNull();
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('fetches OIDC token with Metadata-Flavor header, caches until exp-5m, and deduplicates single-flight', async () => {
    let nowMs = 1_700_000_000_000;
    const token1 = makeFakeJwt({ exp: Math.floor(nowMs / 1_000) + 3_600 });
    const token2 = makeFakeJwt({ exp: Math.floor(nowMs / 1_000) + 7_200 });
    let callCount = 0;

    const fetchFn = vi.fn<typeof fetch>(async (url, init) => {
      callCount += 1;
      const target = typeof url === 'string' ? url : url instanceof URL ? url.toString() : url.url;
      expect(target).toBe(
        'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/identity?audience=https%3A%2F%2Fapi.run.app&format=full',
      );
      expect(new Headers(init?.headers).get('Metadata-Flavor')).toBe('Google');
      expect(init?.method).toBe('GET');
      expect(init?.signal).toBeInstanceOf(AbortSignal);
      return new Response(callCount === 1 ? ` ${token1} ` : token2, { status: 200 });
    });

    const provider = createCloudRunIamTokenProvider({
      enabled: true,
      audience: 'https://api.run.app',
      fetchFn,
      now: () => nowMs,
    });

    const [a, b] = await Promise.all([provider.getIdentityToken(), provider.getIdentityToken()]);
    expect(a).toBe(token1);
    expect(b).toBe(token1);
    expect(fetchFn).toHaveBeenCalledTimes(1);

    nowMs += 54 * 60 * 1_000;
    expect(await provider.getIdentityToken()).toBe(token1);
    expect(fetchFn).toHaveBeenCalledTimes(1);

    nowMs += 60 * 1_000;
    expect(await provider.getIdentityToken()).toBe(token2);
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it('clears in-flight promise on failure and caches malformed/non-JWT tokens with 30m fallback TTL', async () => {
    let nowMs = 1_700_000_000_000;
    const nullPayloadJwt = makeFakeJwt(null);
    const badExpJwt = makeFakeJwt({ exp: 'not-a-number' });
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('unavailable', { status: 503 }))
      .mockResolvedValueOnce(new Response('   ', { status: 200 }))
      .mockResolvedValueOnce(new Response('opaque-token', { status: 200 }))
      .mockResolvedValueOnce(new Response('a.not-json!.c', { status: 200 }))
      .mockResolvedValueOnce(new Response(nullPayloadJwt, { status: 200 }))
      .mockResolvedValueOnce(new Response(badExpJwt, { status: 200 }));

    const provider = createCloudRunIamTokenProvider({
      enabled: true,
      audience: 'https://api.run.app',
      fetchFn,
      now: () => nowMs,
    });

    await expect(provider.getIdentityToken()).rejects.toThrow('status 503');
    await expect(provider.getIdentityToken()).rejects.toThrow('empty identity token');

    // Non-JWT opaque token cached for 25m (30m - 5m margin)
    expect(await provider.getIdentityToken()).toBe('opaque-token');
    nowMs += 24 * 60 * 1_000;
    expect(await provider.getIdentityToken()).toBe('opaque-token');
    expect(fetchFn).toHaveBeenCalledTimes(3);

    // Invalid JSON payload JWT also cached (kills nowMs - FALLBACK_TTL_MS!)
    nowMs += 2 * 60 * 1_000;
    expect(await provider.getIdentityToken()).toBe('a.not-json!.c');
    expect(await provider.getIdentityToken()).toBe('a.not-json!.c');
    expect(fetchFn).toHaveBeenCalledTimes(4);

    // Null JSON payload JWT cached
    nowMs += 26 * 60 * 1_000;
    expect(await provider.getIdentityToken()).toBe(nullPayloadJwt);
    expect(await provider.getIdentityToken()).toBe(nullPayloadJwt);
    expect(fetchFn).toHaveBeenCalledTimes(5);

    // Non-number exp JWT cached
    nowMs += 26 * 60 * 1_000;
    expect(await provider.getIdentityToken()).toBe(badExpJwt);
    expect(await provider.getIdentityToken()).toBe(badExpJwt);
    expect(fetchFn).toHaveBeenCalledTimes(6);

    const globalSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response('default-jwt', { status: 200 }));
    const defaultProvider = createCloudRunIamTokenProvider({
      enabled: true,
      audience: 'https://api.run.app',
    });
    expect(await defaultProvider.getIdentityToken()).toBe('default-jwt');
    expect(await defaultProvider.getIdentityToken()).toBe('default-jwt');
    expect(globalSpy).toHaveBeenCalledTimes(1);
    globalSpy.mockRestore();
  });
});
