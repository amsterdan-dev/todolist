import { createFileRoute } from '@tanstack/react-router';

import {
  forwardSameOriginRequest,
  getProxyConfigFromEnv,
} from '../../../shared/lib/same-origin-proxy';

function proxyHandler({ request }: { request: Request }) {
  return forwardSameOriginRequest(request, getProxyConfigFromEnv());
}

export const Route = createFileRoute('/api/auth/$')({
  server: {
    handlers: {
      GET: proxyHandler,
      POST: proxyHandler,
      PUT: proxyHandler,
      PATCH: proxyHandler,
      DELETE: proxyHandler,
    },
  },
});
