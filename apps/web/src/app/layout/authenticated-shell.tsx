import { Link } from '@tanstack/react-router';
import { LogOut, RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { useSignOut, type AuthUser } from '@/features/auth';
import { AppShellHeader } from '@/shared/components/layout/app-shell-header';
import { BrandMark } from '@/shared/components/layout/brand-mark';
import { Button } from '@/shared/components/ui/button';
import { useRuntimeMeta } from '../providers/app-providers';

export interface AuthenticatedShellProps {
  readonly user: AuthUser;
  readonly onSignedOut: () => void;
  readonly children: ReactNode;
}

export function AuthenticatedShell({ user, onSignedOut, children }: AuthenticatedShellProps) {
  const signOut = useSignOut();
  const runtime = useRuntimeMeta();

  async function handleSignOut() {
    try {
      await signOut.mutateAsync();
    } finally {
      onSignedOut();
    }
  }

  return (
    <div className="studio-grid-bg flex min-h-screen flex-col">
      <AppShellHeader
        appEnv={runtime.appEnv}
        themePreference={runtime.theme}
        brandSlot={
          <Link
            to="/lists"
            className="inline-flex items-center gap-2.5 rounded-xl px-1.5 py-1 transition-opacity hover:opacity-85"
          >
            <BrandMark className="size-8" />
            <span className="font-[var(--font-display)] text-lg font-extrabold tracking-tight text-[var(--ink)]">
              TodoList
            </span>
          </Link>
        }
        actionsSlot={
          <div className="flex items-center gap-3">
            <span className="hidden text-sm font-medium text-[var(--ink-muted)] sm:inline">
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
        }
      />
      <main className="flex-1">{children}</main>
    </div>
  );
}

export interface ServiceUnavailableFallbackProps {
  readonly onRetry: () => void;
}

export function ServiceUnavailableFallback({ onRetry }: ServiceUnavailableFallbackProps) {
  return (
    <main className="studio-grid-bg mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-6 text-center">
      <div className="surface-card w-full rounded-3xl border p-8">
        <BrandMark className="mx-auto size-11" />
        <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-[var(--ink)]">
          Serviço temporariamente indisponível
        </h1>
        <p className="mt-2 text-sm text-[var(--ink-muted)]">
          Não foi possível carregar sua sessão neste momento. Sua conta continua conectada — tente
          novamente em alguns segundos.
        </p>
        <Button type="button" className="mt-6 w-full" onClick={onRetry}>
          <RefreshCw className="size-4" aria-hidden="true" />
          Tentar novamente
        </Button>
      </div>
    </main>
  );
}
