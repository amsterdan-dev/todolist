import { validateProxyCsrf } from './csrf-guard';
import {
  buildProblemResponse,
  buildUpstreamUrl,
  hasSessionCookie,
  isPublicProxyRoute,
} from './proxy-path';

const ALLOWED_METHODS = new Set(['GET', 'POST', 'PUT', 'DELETE']);

export interface PreUpstreamGuardInput {
  readonly request: Request;
  readonly method: string;
  readonly requestId: string;
  readonly appOrigin: string;
  readonly apiBaseOrigin: string;
}

export type PreUpstreamGuardResult =
  | { readonly ok: true; readonly targetUrl: URL }
  | { readonly ok: false; readonly response: Response };

function checkMethodAndPath(input: PreUpstreamGuardInput): PreUpstreamGuardResult {
  if (!ALLOWED_METHODS.has(input.method)) {
    return {
      ok: false,
      response: buildProblemResponse({
        status: 405,
        code: 'METHOD_NOT_ALLOWED',
        detail: `HTTP method ${input.method} is not allowed.`,
        requestId: input.requestId,
      }),
    };
  }
  const urlCheck = buildUpstreamUrl(input.request.url, input.apiBaseOrigin);
  if (!urlCheck.ok) {
    return {
      ok: false,
      response: buildProblemResponse({
        status: urlCheck.status,
        code: urlCheck.status === 404 ? 'NOT_FOUND' : 'INVALID_ID',
        detail: 'Invalid or unknown API path.',
        requestId: input.requestId,
      }),
    };
  }
  return { ok: true, targetUrl: urlCheck.targetUrl };
}

export function runPreUpstreamGuards(input: PreUpstreamGuardInput): PreUpstreamGuardResult {
  const pathCheck = checkMethodAndPath(input);
  if (!pathCheck.ok) {
    return pathCheck;
  }
  const { pathname } = pathCheck.targetUrl;
  const csrf = validateProxyCsrf(input.method, pathname, input.request.headers, input.appOrigin);
  if (!csrf.ok) {
    return {
      ok: false,
      response: buildProblemResponse({
        status: 403,
        code: 'FORBIDDEN',
        detail: csrf.reason,
        requestId: input.requestId,
      }),
    };
  }
  if (
    !isPublicProxyRoute(input.method, pathname) &&
    !hasSessionCookie(input.request.headers.get('cookie'))
  ) {
    return {
      ok: false,
      response: buildProblemResponse({
        status: 401,
        code: 'UNAUTHORIZED',
        detail: 'Authentication required.',
        requestId: input.requestId,
      }),
    };
  }
  return pathCheck;
}
