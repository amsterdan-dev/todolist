import { extractClientIP } from './client-ip';
import { createCloudRunIamTokenProvider, type CloudRunIamTokenProvider } from './cloud-run-iam';
import { loadServerEnv } from './env';
import { buildProblemResponse, hasSessionCookie, isPublicProxyRoute } from './proxy-path';

const SSR_UPSTREAM_TIMEOUT_MS = 25_000;

export interface SsrFetchContext {
  readonly request: Request;
  readonly appendSetCookie: (cookie: string) => void;
}

export interface SsrApiFetchDeps {
  readonly apiBaseOrigin: string;
  readonly trustEdgeProxy: boolean;
  readonly iamProvider: CloudRunIamTokenProvider;
  readonly fetchFn?: typeof fetch;
}

let cachedDefaultDeps: SsrApiFetchDeps | null = null;

export function getDefaultSsrApiFetchDeps(): SsrApiFetchDeps {
  if (cachedDefaultDeps !== null) {
    return cachedDefaultDeps;
  }
  const env = loadServerEnv();
  cachedDefaultDeps = {
    apiBaseOrigin: env.apiBaseOrigin,
    trustEdgeProxy: env.trustEdgeProxy,
    iamProvider: createCloudRunIamTokenProvider({
      enabled: env.cloudRunIamAuth,
      audience: env.apiBaseOrigin,
    }),
  };
  return cachedDefaultDeps;
}

function buildSsrHeaders(
  ctxRequest: Request,
  initHeaders: HeadersInit | undefined,
  clientIp: string | null,
  iamToken: string | null,
): Headers {
  const headers = new Headers(initHeaders);
  const cookie = ctxRequest.headers.get('cookie');
  if (cookie && !headers.has('cookie')) {
    headers.set('cookie', cookie);
  }
  if (clientIp !== null) {
    headers.set('x-client-ip', clientIp);
  }
  if (iamToken !== null) {
    headers.set('authorization', `Bearer ${iamToken}`);
  }
  return headers;
}

export async function executeSsrApiFetch(
  input: string | URL | Request,
  init: RequestInit | undefined,
  ctx: SsrFetchContext,
  deps: SsrApiFetchDeps,
): Promise<Response> {
  const rawUrl =
    typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
  const incoming = new URL(rawUrl, deps.apiBaseOrigin);
  const targetUrl = new URL(deps.apiBaseOrigin);
  targetUrl.pathname = incoming.pathname;
  targetUrl.search = incoming.search;
  const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase();
  const cookieHeader = ctx.request.headers.get('cookie');

  if (!isPublicProxyRoute(method, targetUrl.pathname) && !hasSessionCookie(cookieHeader)) {
    return buildProblemResponse({
      status: 401,
      code: 'UNAUTHORIZED',
      detail: 'Authentication required.',
      requestId: ctx.request.headers.get('x-request-id') ?? 'ssr-unauthenticated',
    });
  }

  const iamToken = await deps.iamProvider.getIdentityToken();
  const clientIp = extractClientIP(ctx.request.headers, deps.trustEdgeProxy);
  const headers = buildSsrHeaders(ctx.request, init?.headers, clientIp, iamToken);
  const fetchFn = deps.fetchFn ?? fetch;

  const response = await fetchFn(targetUrl, {
    ...init,
    method,
    headers,
    signal: init?.signal ?? AbortSignal.timeout(SSR_UPSTREAM_TIMEOUT_MS),
  });
  for (const setCookie of response.headers.getSetCookie()) {
    ctx.appendSetCookie(setCookie);
  }
  return response;
}
