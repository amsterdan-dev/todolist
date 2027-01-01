import { createMiddleware, createStart } from '@tanstack/react-start';

const cacheHeaderMiddleware = createMiddleware().server(async ({ next, request }) => {
  const result = await next();
  const pathname = new URL(request.url).pathname;
  if (!pathname.startsWith('/assets/')) {
    result.response.headers.set('Cache-Control', 'private, no-store');
    result.response.headers.set('Vary', 'Cookie');
  }
  return result;
});

export const startInstance = createStart(() => ({
  requestMiddleware: [cacheHeaderMiddleware],
}));
