import { useQueryClient } from '@tanstack/react-query';
import { createFileRoute, Outlet, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';

import { AppShellHeader } from '../shared/components/layout/app-shell-header';
import { AuthErrorPanel } from '../shared/components/layout/auth-error-panel';
import { authClient } from '../shared/lib/auth-client';
import { orpcWorkspaceSource } from '../shared/lib/orpc-workspace-source';
import { WorkspaceProvider } from '../shared/lib/workspace-data-source';

export const Route = createFileRoute('/lists')({
  component: ListsLayoutRoute,
});

function ListsLayoutRoute() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const session = authClient.useSession();
  const [isSigningOut, setIsSigningOut] = useState(false);

  const isUnauthenticated = !session.isPending && !session.error && !session.data;

  useEffect(() => {
    if (isUnauthenticated) {
      void navigate({ to: '/sign-in', replace: true });
    }
  }, [isUnauthenticated, navigate]);

  if (session.isPending) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-10 w-48 animate-pulse rounded-2xl bg-muted" />
      </div>
    );
  }

  if (session.error) {
    return <AuthErrorPanel onRetry={() => void session.refetch()} />;
  }

  if (!session.data) {
    return null;
  }

  async function handleSignOut() {
    setIsSigningOut(true);
    await authClient.signOut();
    queryClient.clear();
    await navigate({ to: '/sign-in' });
  }

  return (
    <WorkspaceProvider source={orpcWorkspaceSource}>
      <div className="min-h-screen bg-background">
        <AppShellHeader
          userName={session.data.user.name}
          onSignOut={() => void handleSignOut()}
          isSigningOut={isSigningOut}
        />
        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <Outlet />
        </main>
      </div>
    </WorkspaceProvider>
  );
}
