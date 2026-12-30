import { randomUUID } from 'node:crypto';

export interface ProxyConfig {
  apiInternalUrl: string;
  appUrl: string;
}

const ALLOWED_PREFIXES = ['/api/auth/', '/rpc/'] as const;
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const REQUEST_ID_PATTERN = /^[\w-]{1,64}$/;
const BLOCKED_CONTENT_TYPES = new Set([
  'application/x-www-form-urlencoded',
  'multipart/form-data',
  'text/plain',
]);

function hasTraversalAttempt(rawPath: string): boolean {
  const lower = rawPath.toLowerCase();
  return (
    lower.includes('..') || lower.includes('%2e') || lower.includes('%2f') || lower.includes('\\')
  );
}

function isAllowedPath(pathname: string): boolean {
  return ALLOWED_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function resolveRequestId(request: Request): string {
  const incoming = request.headers.get('x-request-id');
  if (incoming && REQUEST_ID_PATTERN.test(incoming)) {
    return incoming;
  }
  return randomUUID();
}

function getBaseMimeType(contentType: string | null): string {
  if (!contentType) {
    return '';
  }
  return contentType.split(';')[0]?.trim().toLowerCase() ?? '';
}

function isRpcCsrfValid(request: Request, expectedOrigin: string, hasBody: boolean): boolean {
  if (SAFE_METHODS.has(request.method)) {
    return true;
  }
  const origin = request.headers.get('origin');
  if (origin !== expectedOrigin) {
    return false;
  }
  const baseMime = getBaseMimeType(request.headers.get('content-type'));
  if (baseMime === '') {
    return !hasBody;
  }
  return baseMime === 'application/json' && !BLOCKED_CONTENT_TYPES.has(baseMime);
}

function buildForwardHeaders(request: Request, appUrl: URL, requestId: string): Headers {
  const headers = new Headers();
  const hopByHop = new Set(['host', 'connection', 'content-length', 'transfer-encoding']);
  request.headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (!hopByHop.has(lower) && lower !== 'x-forwarded-for') {
      headers.set(key, value);
    }
  });
  const trustedIp = request.headers.get('x-real-ip')?.trim() || '127.0.0.1';
  headers.set('x-real-ip', trustedIp);
  headers.set('x-forwarded-for', trustedIp);
  headers.set('x-forwarded-host', appUrl.host);
  headers.set('x-forwarded-proto', appUrl.protocol.replace(':', ''));
  headers.set('x-request-id', requestId);
  return headers;
}

function buildProxyResponse(upstream: Response, requestId: string): Response {
  const responseHeaders = new Headers();
  upstream.headers.forEach((value, key) => {
    if (key.toLowerCase() !== 'set-cookie') {
      responseHeaders.set(key, value);
    }
  });
  for (const cookie of upstream.headers.getSetCookie()) {
    responseHeaders.append('set-cookie', cookie);
  }
  responseHeaders.set('x-request-id', requestId);
  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  });
}

function jsonError(status: number, code: string, requestId: string): Response {
  return Response.json({ code }, { status, headers: { 'x-request-id': requestId } });
}

export async function forwardSameOriginRequest(
  request: Request,
  config: ProxyConfig,
  fetchImpl: typeof fetch = fetch,
): Promise<Response> {
  const requestId = resolveRequestId(request);
  const incomingUrl = new URL(request.url);
  if (hasTraversalAttempt(incomingUrl.pathname) || !isAllowedPath(incomingUrl.pathname)) {
    return jsonError(403, 'FORBIDDEN', requestId);
  }
  const internalOrigin = new URL(config.apiInternalUrl);
  const targetUrl = new URL(`${incomingUrl.pathname}${incomingUrl.search}`, internalOrigin);
  if (targetUrl.origin !== internalOrigin.origin) {
    return jsonError(403, 'FORBIDDEN', requestId);
  }
  const bodyBytes = SAFE_METHODS.has(request.method) ? null : await request.arrayBuffer();
  const appUrl = new URL(config.appUrl);
  const isRpc = incomingUrl.pathname.startsWith('/rpc/');
  if (isRpc && !isRpcCsrfValid(request, appUrl.origin, (bodyBytes?.byteLength ?? 0) > 0)) {
    return jsonError(403, 'FORBIDDEN', requestId);
  }
  const upstream = await fetchImpl(targetUrl, {
    method: request.method,
    headers: buildForwardHeaders(request, appUrl, requestId),
    body: bodyBytes && bodyBytes.byteLength > 0 ? bodyBytes : undefined,
    redirect: 'manual',
  });
  return buildProxyResponse(upstream, requestId);
}

export function getProxyConfigFromEnv(): ProxyConfig {
  return {
    apiInternalUrl: process.env.API_INTERNAL_URL ?? 'http://api:3001',
    appUrl: process.env.APP_URL ?? 'http://localhost:3000',
  };
}
