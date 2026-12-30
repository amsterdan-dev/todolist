import { QueryClientProvider } from '@tanstack/react-query';
import { createRootRoute, HeadContent, Outlet, ScriptOnce, Scripts } from '@tanstack/react-router';
import { MotionConfig } from 'motion/react';
import { useState } from 'react';
import type { ReactNode } from 'react';

import { AppToastProvider } from '../shared/components/ui/toast/index';
import { createQueryClient } from '../shared/lib/query-client';
import { getInitialThemeScript } from '../shared/lib/theme';
import appCss from '../shared/styles/app.css?url';

export const Route = createRootRoute({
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
  const [queryClient] = useState(createQueryClient);
  return (
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <AppToastProvider>
          <Outlet />
        </AppToastProvider>
      </QueryClientProvider>
    </MotionConfig>
  );
}
