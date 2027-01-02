import { extractClientIP } from './client-ip';
import { createCloudRunIamTokenProvider, type CloudRunIamTokenProvider } from './cloud-run-iam';
import { isZeroByteRoute } from './csrf-guard';
import { loadServerEnv } from './env';
import { readProxyBody } from './proxy-body';
import { runPreUpstreamGuards } from './proxy-guards';
import { buildSanitizedResponse, buildUpstreamHeaders, resolveRequestId } from './proxy-headers';
import { buildProblemResponse } from './proxy-path';

const UPSTREAM_TIMEOUT_MS = 25_000;

export interface SameOriginProxyDeps {
  readonly appOrigin: string;
  readonly apiBaseOrigin: string;
  readonly trustEdgeProxy: boolean;
  readonly iamProvider: CloudRunIamTokenProvider;
  readonly fetchFn?: typeof fetch;
}

interface ForwardInput {
  readonly request: Request;
  readonly method: string;
  readonly targetUrl: URL;
  readonly body: Uint8Array<ArrayBuffer> | null;
  readonly requestId: string;
  readonly deps: SameOriginProxyDeps;
}

let cachedProxyDeps: SameOriginProxyDeps | null = null;

export function getDefaultProxyDeps(): SameOriginProxyDeps {
  if (cachedProxyDeps !== null) {
    return cachedProxyDeps;
  }
  const env = loadServerEnv();
  cachedProxyDeps = {
    appOrigin: env.appOrigin,
    apiBaseOrigin: env.apiBaseOrigin,
    trustEdgeProxy: env.trustEdgeProxy,
    iamProvider: createCloudRunIamTokenProvider({
      enabled: env.cloudRunIamAuth,
      audience: env.apiBaseOrigin,
    }),
  };
  return cachedProxyDeps;
}

function makeUnavailableResponse(requestId: string, retryAfter?: string | null): Response {
  return buildProblemResponse({
    status: 503,
    code: 'UPSTREAM_UNAVAILABLE',
    detail: 'Service is temporarily unavailable. Please try again.',
    requestId,
    retryAfter: retryAfter ?? '5',
  });
}

async function forwardToUpstream(input: ForwardInput): Promise<Response> {
  const fetchFn = input.deps.fetchFn ?? fetch;
  try {
    const iamToken = await input.deps.iamProvider.getIdentityToken();
    const clientIp = extractClientIP(input.request.headers, input.deps.trustEdgeProxy);
    const headers = buildUpstreamHeaders(input.request, input.requestId, clientIp, iamToken);
    const init: RequestInit = {
      method: input.method,
      headers,
      redirect: 'manual',
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      ...(input.body !== null ? { body: input.body } : {}),
    };
    const upstream = await fetchFn(input.targetUrl, init);
    if (upstream.status === 502 || upstream.status === 503 || upstream.status === 504) {
      return makeUnavailableResponse(input.requestId, upstream.headers.get('retry-after'));
    }
    return buildSanitizedResponse(upstream, input.requestId);
  } catch {
    return makeUnavailableResponse(input.requestId);
  }
}

export async function handleSameOriginProxy(
  request: Request,
  deps: SameOriginProxyDeps,
): Promise<Response> {
  const method = request.method.toUpperCase();
  const requestId = resolveRequestId(request.headers);
  const guard = runPreUpstreamGuards({
    request,
    method,
    requestId,
    appOrigin: deps.appOrigin,
    apiBaseOrigin: deps.apiBaseOrigin,
  });
  if (!guard.ok) {
    return guard.response;
  }
  const zeroByte = isZeroByteRoute(method, guard.targetUrl.pathname);
  const bodyResult = await readProxyBody(request, method, zeroByte);
  if (!bodyResult.ok) {
    return buildProblemResponse({
      status: bodyResult.status,
      code: bodyResult.code,
      detail: bodyResult.detail,
      requestId,
    });
  }
  return forwardToUpstream({
    request,
    method,
    targetUrl: guard.targetUrl,
    body: bodyResult.body,
    requestId,
    deps,
  });
}
