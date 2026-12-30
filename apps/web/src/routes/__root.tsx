import { QueryClientProvider } from '@tanstack/react-query';
import { createRootRoute, HeadContent, Outlet, ScriptOnce, Scripts } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { MotionConfig } from 'motion/react';
import { useState } from 'react';
import type { ReactNode } from 'react';

import { StagingBanner } from '../shared/components/layout/staging-banner';
import { AppToastProvider } from '../shared/components/ui/toast/index';
import { createQueryClient } from '../shared/lib/query-client';
import { resolveAppEnv } from '../shared/lib/security-headers';
import { getInitialThemeScript } from '../shared/lib/theme';
import appCss from '../shared/styles/app.css?url';

const getRuntimeEnvironment = createServerFn({ method: 'GET' }).handler(() => ({
  appEnv: resolveAppEnv(),
}));

export const Route = createRootRoute({
  loader: () => getRuntimeEnvironment(),
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'Tudu — Listas e tarefas com cor e ritmo' },
    ],
    links: [{ rel: 'stylesheet', href: appCss }],
  }),
  shellComponent: RootDocument,
  component: RootLayout,
});

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <HeadContent />
        <ScriptOnce>{getInitialThemeScript()}</ScriptOnce>
      </head>
      <body className="min-h-screen bg-background text-foreground">
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootLayout() {
  const { appEnv } = Route.useLoaderData();
  const [queryClient] = useState(createQueryClient);

  return (
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <AppToastProvider>
          {appEnv === 'staging' ? <StagingBanner /> : null}
          <Outlet />
        </AppToastProvider>
      </QueryClientProvider>
    </MotionConfig>
  );
}
