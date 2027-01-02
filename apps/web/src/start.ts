import { createCsrfMiddleware, createMiddleware, createStart } from '@tanstack/react-start';
import { loadServerEnv } from '@/shared/server/env';
import {
  applySecurityHeaders,
  generateCspNonce,
  resolveCanonicalHost,
} from '@/shared/server/security-headers';

const canonicalHostMiddleware = createMiddleware().server(async ({ next, request }) => {
  const env = loadServerEnv();
  const decision = resolveCanonicalHost(
    request.method,
    request.headers.get('host'),
    request.url,
    env.appUrl,
  );
  if (decision.action === 'redirect') {
    return new Response(null, {
      status: 308,
      headers: { Location: decision.location, 'Cache-Control': 'private, no-store' },
    });
  }
  if (decision.action === 'reject') {
    return new Response(
      JSON.stringify({
        type: 'about:blank',
        title: 'FORBIDDEN',
        status: 403,
        detail: 'Use the canonical application URL.',
        code: 'FORBIDDEN',
      }),
      {
        status: 403,
        headers: {
          'Content-Type': 'application/problem+json',
          'Cache-Control': 'private, no-store',
        },
      },
    );
  }
  return next();
});

const csrfServerFnMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === 'serverFn',
  origin: (value) => value === loadServerEnv().appOrigin,
  referer: false,
});

const securityAndCacheMiddleware = createMiddleware().server(async ({ next, request }) => {
  const nonce = generateCspNonce();
  const result = await next({ context: { nonce } });
  const env = loadServerEnv();
  const pathname = new URL(request.url).pathname;

  if (!pathname.startsWith('/assets/')) {
    result.response.headers.set('Cache-Control', 'private, no-store');
    if (!result.response.headers.has('Vary')) {
      result.response.headers.set('Vary', 'Cookie');
    }
    applySecurityHeaders(result.response.headers, {
      appEnv: env.appEnv,
      pathname,
      nonce,
      firebaseAuthDomain: env.firebase.authDomain,
    });
  }
  return result;
});

export const startInstance = createStart(() => ({
  requestMiddleware: [canonicalHostMiddleware, csrfServerFnMiddleware, securityAndCacheMiddleware],
}));
