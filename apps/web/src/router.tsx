import { QueryClient } from '@tanstack/react-query';
import { createRouter as createTanStackRouter } from '@tanstack/react-router';
import { setupRouterSsrQueryIntegration } from '@tanstack/react-router-ssr-query';
import { getGlobalStartContext } from '@tanstack/react-start';
import type { RouterContext } from '@/app/router-context';
import { routeTree } from './routeTree.gen';

export type { RouterContext };

export function getRouter() {
  const isServer = typeof window === 'undefined';
  const nonce = isServer ? getGlobalStartContext()?.nonce : undefined;
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: isServer ? 0 : 2,
        staleTime: 30_000,
      },
      mutations: {
        retry: false,
      },
    },
  });

  const router = createTanStackRouter({
    routeTree,
    context: { queryClient },
    defaultPreload: 'intent',
    scrollRestoration: true,
    ssr: nonce ? { nonce } : undefined,
  });

  setupRouterSsrQueryIntegration({
    router,
    queryClient,
  });

  return router;
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
