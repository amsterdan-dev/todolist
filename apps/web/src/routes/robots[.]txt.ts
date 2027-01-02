import { createFileRoute } from '@tanstack/react-router';
import { loadServerEnv } from '@/shared/server/env';
import { buildRobotsTxt } from '@/shared/server/security-headers';

export const Route = createFileRoute('/robots.txt')({
  server: {
    handlers: {
      GET: () =>
        new Response(buildRobotsTxt(loadServerEnv().appEnv), {
          status: 200,
          headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Cache-Control': 'private, no-store',
          },
        }),
    },
  },
});
