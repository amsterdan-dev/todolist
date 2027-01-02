import {
  createRootRouteWithContext,
  HeadContent,
  Outlet,
  ScriptOnce,
  Scripts,
} from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { AppProviders, type AppRuntimeMeta } from '@/app/providers/app-providers';
import type { RouterContext } from '@/app/router-context';
import { getRuntimeConfigServerFn } from '@/shared/server/runtime-config';
import appCss from '@/shared/styles/app.css?url';

const STATIC_SYSTEM_THEME_SCRIPT =
  "(function(){try{if(window.matchMedia('(prefers-color-scheme: dark)').matches){document.documentElement.classList.add('dark');}}catch(e){}})();";

export const Route = createRootRouteWithContext<RouterContext>()({
  loader: async (): Promise<AppRuntimeMeta> => {
    const cfg = await getRuntimeConfigServerFn();
    return { appEnv: cfg.appEnv, theme: cfg.theme, tz: cfg.tz };
  },
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'TodoList — Organize listas e tarefas com clareza' },
    ],
    links: [{ rel: 'stylesheet', href: appCss }],
  }),
  component: RootComponent,
});

function RootComponent() {
  const { container } = Route.useRouteContext();
  const runtime = Route.useLoaderData();

  return (
    <RootDocument theme={runtime.theme}>
      <AppProviders container={container} runtime={runtime}>
        <Outlet />
      </AppProviders>
    </RootDocument>
  );
}

function RootDocument({
  theme,
  children,
}: {
  readonly theme: AppRuntimeMeta['theme'];
  readonly children: ReactNode;
}) {
  return (
    <html lang="pt-BR" className={theme === 'dark' ? 'dark' : undefined} suppressHydrationWarning>
      <head>
        <HeadContent />
        {theme === 'system' && <ScriptOnce>{STATIC_SYSTEM_THEME_SCRIPT}</ScriptOnce>}
      </head>
      <body className="min-h-screen bg-[var(--canvas)] text-[var(--ink)] antialiased">
        {children}
        <Scripts />
      </body>
    </html>
  );
}
