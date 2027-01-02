const MUTATING_METHODS = new Set(['POST', 'PUT', 'DELETE', 'PATCH']);
const ZERO_BYTE_POST_PATHS = new Set(['/api/auth/sign-out']);
const TASK_TOGGLE_PATTERN = /^\/api\/tasks\/[^/]+\/toggle$/;

const SIMPLE_FORM_MEDIA_TYPES = new Set([
  'text/plain',
  'application/x-www-form-urlencoded',
  'multipart/form-data',
]);

export type CsrfCheckResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: string };

export function isMutatingMethod(method: string): boolean {
  return MUTATING_METHODS.has(method.toUpperCase());
}

export function isZeroByteRoute(method: string, pathname: string): boolean {
  const upper = method.toUpperCase();
  if (upper === 'DELETE') {
    return true;
  }
  if (upper !== 'POST') {
    return false;
  }
  return ZERO_BYTE_POST_PATHS.has(pathname) || TASK_TOGGLE_PATTERN.test(pathname);
}

function parseMediaType(contentType: string | null): string {
  if (!contentType) {
    return '';
  }
  return (contentType.split(';', 1)[0] as string).trim().toLowerCase();
}

function checkOriginAndFetchSite(headers: Headers, appOrigin: string): CsrfCheckResult {
  const origin = headers.get('origin')?.trim();
  if (!origin || origin === 'null' || origin !== appOrigin) {
    return { ok: false, reason: 'Invalid or missing Origin header.' };
  }
  const fetchSite = headers.get('sec-fetch-site')?.trim().toLowerCase();
  if (fetchSite && fetchSite !== 'same-origin') {
    return { ok: false, reason: 'Cross-site requests are not allowed.' };
  }
  return { ok: true };
}

function checkContentType(method: string, pathname: string, headers: Headers): CsrfCheckResult {
  const mediaType = parseMediaType(headers.get('content-type'));
  if (isZeroByteRoute(method, pathname)) {
    if (SIMPLE_FORM_MEDIA_TYPES.has(mediaType)) {
      return { ok: false, reason: 'Unsupported Content-Type for zero-body route.' };
    }
    return { ok: true };
  }
  if (mediaType !== 'application/json') {
    return { ok: false, reason: 'Content-Type must be application/json.' };
  }
  return { ok: true };
}

export function validateProxyCsrf(
  method: string,
  pathname: string,
  headers: Headers,
  appOrigin: string,
): CsrfCheckResult {
  if (!isMutatingMethod(method)) {
    return { ok: true };
  }
  const originResult = checkOriginAndFetchSite(headers, appOrigin);
  if (!originResult.ok) {
    return originResult;
  }
  return checkContentType(method, pathname, headers);
}
