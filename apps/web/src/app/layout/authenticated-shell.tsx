import { Link } from '@tanstack/react-router';
import { LogOut, RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { useSignOut, type AuthUser } from '@/features/auth';
import { Button, buttonVariants } from '@/shared/components/ui/button';

export interface AuthenticatedShellProps {
  readonly user: AuthUser;
  readonly onSignedOut: () => void;
  readonly children: ReactNode;
}

export function AuthenticatedShell({ user, onSignedOut, children }: AuthenticatedShellProps) {
  const signOut = useSignOut();

  async function handleSignOut() {
    try {
      await signOut.mutateAsync();
    } finally {
      onSignedOut();
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-slate-950">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
          <Link to="/lists" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
            <span className="text-base font-extrabold tracking-tight text-indigo-600 dark:text-indigo-400">
              TodoList
            </span>
          </Link>

          <div className="flex items-center gap-3">
            <span className="hidden text-sm font-medium text-slate-700 sm:inline dark:text-slate-300">
              {user.name}
            </span>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={signOut.isPending}
              onClick={() => void handleSignOut()}
            >
              <LogOut className="size-4" aria-hidden="true" />
              Sair
            </Button>
          </div>
        </div>
      </header>
      <main className="flex-1">{children}</main>
    </div>
  );
}

export interface ServiceUnavailableFallbackProps {
  readonly onRetry: () => void;
}

export function ServiceUnavailableFallback({ onRetry }: ServiceUnavailableFallbackProps) {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-6 text-center">
      <h1 className="text-2xl font-extrabold text-slate-950 dark:text-slate-50">
        Serviço temporariamente indisponível
      </h1>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
        Não foi possível carregar sua sessão neste momento. Sua conta continua conectada — tente
        novamente em alguns segundos.
      </p>
      <Button type="button" className="mt-6" onClick={onRetry}>
        <RefreshCw className="size-4" aria-hidden="true" />
        Tentar novamente
      </Button>
    </main>
  );
}
