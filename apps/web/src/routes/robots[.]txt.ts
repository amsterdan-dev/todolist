import { createFileRoute } from '@tanstack/react-router';

import { buildRobotsTxt } from '../shared/lib/security-headers';

export const Route = createFileRoute('/robots.txt')({
  server: {
    handlers: {
      GET: () =>
        new Response(buildRobotsTxt(), {
          status: 200,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        }),
    },
  },
});
