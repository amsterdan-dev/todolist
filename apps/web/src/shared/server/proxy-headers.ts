import crypto from 'node:crypto';

const ALLOWED_REQUEST_HEADERS = ['accept', 'accept-language', 'content-type', 'cookie'] as const;
const ALLOWED_RESPONSE_HEADERS = ['content-type', 'x-request-id', 'retry-after'] as const;
const REQUEST_ID_PATTERN = /^[a-zA-Z0-9._-]{1,64}$/;

export function resolveRequestId(headers: Headers): string {
  const incoming = headers.get('x-request-id')?.trim() ?? '';
  return REQUEST_ID_PATTERN.test(incoming) ? incoming : crypto.randomUUID();
}

export function buildUpstreamHeaders(
  request: Request,
  requestId: string,
  clientIp: string | null,
  iamToken: string | null,
): Headers {
  const out = new Headers();
  for (const name of ALLOWED_REQUEST_HEADERS) {
    const val = request.headers.get(name);
    if (val !== null) {
      out.set(name, val);
    }
  }
  out.set('x-request-id', requestId);
  if (clientIp !== null) {
    out.set('x-client-ip', clientIp);
  }
  if (iamToken !== null) {
    out.set('authorization', `Bearer ${iamToken}`);
  }
  return out;
}

export function buildSanitizedResponse(upstream: Response, requestId: string): Response {
  const headers = new Headers();
  for (const name of ALLOWED_RESPONSE_HEADERS) {
    const val = upstream.headers.get(name);
    if (val !== null) {
      headers.set(name, val);
    }
  }
  for (const cookie of upstream.headers.getSetCookie()) {
    headers.append('set-cookie', cookie);
  }
  headers.set('Cache-Control', 'private, no-store');
  headers.set('Vary', 'Cookie, Origin');
  if (!headers.has('x-request-id')) {
    headers.set('x-request-id', requestId);
  }
  if (upstream.status === 204 || upstream.status === 304) {
    return new Response(null, { status: upstream.status, headers });
  }
  return new Response(upstream.body, { status: upstream.status, headers });
}
