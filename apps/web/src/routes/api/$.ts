import { createFileRoute } from '@tanstack/react-router';
import { getDefaultProxyDeps, handleSameOriginProxy } from '@/shared/server/same-origin-proxy';

export const Route = createFileRoute('/api/$')({
  server: {
    handlers: {
      ANY: ({ request }) => handleSameOriginProxy(request, getDefaultProxyDeps()),
    },
  },
});
