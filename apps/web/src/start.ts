import { createMiddleware, createStart } from '@tanstack/react-start';

import { buildSecurityHeaders } from './shared/lib/security-headers';

const securityHeadersMiddleware = createMiddleware().server(async ({ next }) => {
  const result = await next();
  const headers = buildSecurityHeaders();
  for (const [key, value] of Object.entries(headers)) {
    result.response.headers.set(key, value);
  }
  return result;
});

export const startInstance = createStart(() => ({
  requestMiddleware: [securityHeadersMiddleware],
}));
