const FORBIDDEN_RAW_PATTERNS = [/\.\./i, /\/\//, /\\/, /%2e/i, /%2f/i, /%5c/i, /%00/i];

function hasControlChar(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

const ALLOWED_PROXY_ROUTES: readonly RegExp[] = [
  /^\/api\/auth\/session$/,
  /^\/api\/auth\/sign-out$/,
  /^\/api\/auth\/me$/,
  /^\/api\/lists$/,
  /^\/api\/lists\/reorder$/,
  /^\/api\/lists\/[0-9a-fA-F-]+$/,
  /^\/api\/lists\/[0-9a-fA-F-]+\/tasks$/,
  /^\/api\/lists\/[0-9a-fA-F-]+\/tasks\/reorder$/,
  /^\/api\/tasks\/[0-9a-fA-F-]+$/,
  /^\/api\/tasks\/[0-9a-fA-F-]+\/toggle$/,
];

const PUBLIC_PROXY_POST_PATHS = new Set(['/api/auth/session', '/api/auth/sign-out']);
export const SESSION_COOKIE_NAME = 'todolist_session';

export interface ProblemResponseInput {
  readonly status: number;
  readonly code: string;
  readonly detail: string;
  readonly requestId: string;
  readonly retryAfter?: string;
}

export function extractRawPathname(rawUrl: string): string {
  const withoutOrigin = rawUrl.replace(/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\/[^/?#]*/, '');
  const queryIdx = withoutOrigin.indexOf('?');
  const hashIdx = withoutOrigin.indexOf('#');
  const cut = [queryIdx, hashIdx].filter((idx) => idx >= 0);
  const end = cut.length > 0 ? Math.min(...cut) : withoutOrigin.length;
  return withoutOrigin.slice(0, end);
}

export function hasSuspiciousPathChars(rawPathname: string): boolean {
  if (hasControlChar(rawPathname)) {
    return true;
  }
  return FORBIDDEN_RAW_PATTERNS.some((pattern) => pattern.test(rawPathname));
}

export function isAllowedProxyPath(pathname: string): boolean {
  return ALLOWED_PROXY_ROUTES.some((pattern) => pattern.test(pathname));
}

export function isPublicProxyRoute(method: string, pathname: string): boolean {
  return method.toUpperCase() === 'POST' && PUBLIC_PROXY_POST_PATHS.has(pathname);
}

export function buildUpstreamUrl(
  rawUrl: string,
  apiBaseOrigin: string,
):
  | { readonly ok: true; readonly targetUrl: URL }
  | { readonly ok: false; readonly status: number } {
  const rawPathname = extractRawPathname(rawUrl);
  if (hasSuspiciousPathChars(rawPathname)) {
    return { ok: false, status: 400 };
  }
  const incoming = new URL(rawUrl, apiBaseOrigin);
  if (!isAllowedProxyPath(incoming.pathname)) {
    return { ok: false, status: 404 };
  }
  const targetUrl = new URL(apiBaseOrigin);
  targetUrl.pathname = incoming.pathname;
  targetUrl.search = incoming.search;
  return { ok: true, targetUrl };
}

export function hasSessionCookie(cookieHeader: string | null): boolean {
  if (!cookieHeader) {
    return false;
  }
  for (const part of cookieHeader.split(';')) {
    const eq = part.indexOf('=');
    if (eq <= 0) {
      continue;
    }
    const name = part.slice(0, eq).trim();
    const val = part.slice(eq + 1).trim();
    if (name === SESSION_COOKIE_NAME && val !== '') {
      return true;
    }
  }
  return false;
}

export function buildProblemResponse(input: ProblemResponseInput): Response {
  const headers = new Headers({
    'Content-Type': 'application/problem+json',
    'Cache-Control': 'private, no-store',
    Vary: 'Cookie, Origin',
    'X-Request-Id': input.requestId,
  });
  if (input.retryAfter) {
    headers.set('Retry-After', input.retryAfter);
  }
  return new Response(
    JSON.stringify({
      type: 'about:blank',
      title: input.code,
      status: input.status,
      detail: input.detail,
      code: input.code,
      requestId: input.requestId,
    }),
    { status: input.status, headers },
  );
}
