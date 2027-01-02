const METADATA_BASE_URL =
  'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/identity';
const METADATA_TIMEOUT_MS = 3_000;
const REFRESH_MARGIN_MS = 5 * 60 * 1_000;
const FALLBACK_TTL_MS = 30 * 60 * 1_000;

interface CachedToken {
  readonly token: string;
  readonly expiresAtMs: number;
}

export interface CloudRunIamOptions {
  readonly enabled: boolean;
  readonly audience: string;
  readonly fetchFn?: typeof fetch;
  readonly now?: () => number;
}

export interface CloudRunIamTokenProvider {
  getIdentityToken(): Promise<string | null>;
}

function extractExpMs(parsed: unknown): number | null {
  if (typeof parsed !== 'object' || parsed === null || !('exp' in parsed)) {
    return null;
  }
  const exp = (parsed as { exp?: unknown }).exp;
  return typeof exp === 'number' && Number.isFinite(exp) ? exp * 1_000 : null;
}

function decodeJwtExpiryMs(token: string, nowMs: number): number {
  const parts = token.split('.');
  if (parts.length !== 3) {
    return nowMs + FALLBACK_TTL_MS;
  }
  try {
    const payloadJson = Buffer.from(parts[1] as string, 'base64url').toString('utf8');
    return extractExpMs(JSON.parse(payloadJson)) ?? nowMs + FALLBACK_TTL_MS;
  } catch {
    return nowMs + FALLBACK_TTL_MS;
  }
}

async function fetchMetadataToken(
  audience: string,
  fetchFn: typeof fetch,
  now: () => number,
): Promise<CachedToken> {
  const url = `${METADATA_BASE_URL}?audience=${encodeURIComponent(audience)}&format=full`;
  const response = await fetchFn(url, {
    method: 'GET',
    headers: { 'Metadata-Flavor': 'Google' },
    signal: AbortSignal.timeout(METADATA_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`Cloud Run metadata token request failed with status ${response.status}`);
  }
  const token = (await response.text()).trim();
  if (token === '') {
    throw new Error('Cloud Run metadata server returned an empty identity token');
  }
  return { token, expiresAtMs: decodeJwtExpiryMs(token, now()) };
}

export function createCloudRunIamTokenProvider(opts: CloudRunIamOptions): CloudRunIamTokenProvider {
  const fetchFn = opts.fetchFn ?? fetch;
  const now = opts.now ?? (() => Date.now());
  let cached: CachedToken | null = null;
  let inFlight: Promise<CachedToken> | null = null;

  return {
    async getIdentityToken(): Promise<string | null> {
      if (!opts.enabled) {
        return null;
      }
      if (cached !== null && cached.expiresAtMs - now() > REFRESH_MARGIN_MS) {
        return cached.token;
      }
      if (inFlight === null) {
        inFlight = fetchMetadataToken(opts.audience, fetchFn, now)
          .then((fresh) => {
            cached = fresh;
            return fresh;
          })
          .finally(() => {
            inFlight = null;
          });
      }
      const resolved = await inFlight;
      return resolved.token;
    },
  };
}
