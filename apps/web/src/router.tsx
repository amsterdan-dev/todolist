import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { createRouter as createTanStackRouter } from '@tanstack/react-router';
import { setupRouterSsrQueryIntegration } from '@tanstack/react-router-ssr-query';
import { getGlobalStartContext } from '@tanstack/react-start';
import { createAppContainer } from '@/app/container';
import type { RouterContext } from '@/app/router-context';
import { handleSessionExpiration } from '@/app/session-expiration';
import { appToastManager } from '@/shared/components/ui/toast';
import { getRuntimeConfigServerFn } from '@/shared/server/runtime-config';
import { routeTree } from './routeTree.gen';

export type { RouterContext };

export function getRouter() {
  const isServer = typeof window === 'undefined';
  const nonce = isServer ? getGlobalStartContext()?.nonce : undefined;
  const container = createAppContainer(async () => (await getRuntimeConfigServerFn()).firebase);

  let navigateToSignIn: ((redirect: string) => void) | null = null;

  function onQueryOrMutationError(error: unknown) {
    if (isServer) {
      return;
    }
    handleSessionExpiration(error, {
      clearCache: () => queryClient.clear(),
      getCurrentPath: () => `${window.location.pathname}${window.location.search}`,
      navigateToSignIn: (redirect) => {
        navigateToSignIn?.(redirect);
      },
      notifyExpired: (description) => {
        appToastManager.add({ title: 'Sessão expirada', description, type: 'error' });
      },
    });
  }

  const queryClient = new QueryClient({
    queryCache: new QueryCache({ onError: onQueryOrMutationError }),
    mutationCache: new MutationCache({ onError: onQueryOrMutationError }),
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
    context: { queryClient, container },
    defaultPreload: 'intent',
    scrollRestoration: true,
    ssr: nonce ? { nonce } : undefined,
  });
  navigateToSignIn = (redirect) => {
    void router.navigate({ to: '/sign-in', search: { redirect } });
  };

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
