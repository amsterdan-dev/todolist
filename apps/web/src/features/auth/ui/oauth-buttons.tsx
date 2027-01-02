import { useState } from 'react';
import { Button } from '@/shared/components/ui/button';
import { useSignInWithOAuth } from '../application/use-auth-actions';
import type { OAuthProvider } from '../domain/auth-user';

export interface OAuthButtonsProps {
  readonly resolveError: (error: unknown) => string;
  readonly onSuccess: () => void;
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.5 5.5 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3a7.2 7.2 0 0 1-10.7-3.8H1.4v3.1A12 12 0 0 0 12 24Z"
      />
      <path fill="#FBBC05" d="M5.4 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.4a12 12 0 0 0 0 10.8l4-3.1Z" />
      <path
        fill="#EA4335"
        d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A11.9 11.9 0 0 0 1.4 6.6l4 3.1A7.2 7.2 0 0 1 12 4.8Z"
      />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4 shrink-0 fill-current" aria-hidden="true">
      <path d="M12 .5A12 12 0 0 0 8.2 23.9c.6.1.8-.3.8-.6v-2.1c-3.3.7-4-1.4-4-1.4-.5-1.4-1.3-1.8-1.3-1.8-1.1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1.1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.8-1.6-2.7-.3-5.5-1.3-5.5-6a4.7 4.7 0 0 1 1.2-3.2 4.4 4.4 0 0 1 .1-3.2s1-.3 3.3 1.2a11.4 11.4 0 0 1 6 0c2.3-1.5 3.3-1.2 3.3-1.2.4 1.1.2 2.4.1 3.2a4.7 4.7 0 0 1 1.2 3.2c0 4.7-2.8 5.7-5.5 6 .4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .5Z" />
    </svg>
  );
}

export function OAuthButtons({ resolveError, onSuccess }: OAuthButtonsProps) {
  const oauthMutation = useSignInWithOAuth();
  const [activeProvider, setActiveProvider] = useState<OAuthProvider | null>(null);

  function handleProviderClick(provider: OAuthProvider) {
    setActiveProvider(provider);
    void oauthMutation
      .mutateAsync(provider)
      .then(() => {
        onSuccess();
      })
      .catch(() => {})
      .finally(() => {
        setActiveProvider(null);
      });
  }

  return (
    <div className="mt-6 flex flex-col gap-3">
      <div className="relative flex items-center justify-center">
        <span className="w-full border-t border-[var(--border)]" />
        <span className="bg-[var(--surface)] px-3 text-xs font-medium whitespace-nowrap text-[var(--ink-muted)]">
          ou continue com
        </span>
        <span className="w-full border-t border-[var(--border)]" />
      </div>

      {oauthMutation.error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-900 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-100"
        >
          {resolveError(oauthMutation.error)}
        </div>
      )}

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <Button
          type="button"
          variant="secondary"
          disabled={oauthMutation.isPending}
          onClick={() => handleProviderClick('google')}
        >
          <GoogleIcon />
          {activeProvider === 'google' ? 'Conectando Google...' : 'Continuar com Google'}
        </Button>
        <Button
          type="button"
          variant="secondary"
          disabled={oauthMutation.isPending}
          onClick={() => handleProviderClick('github')}
        >
          <GitHubIcon />
          {activeProvider === 'github' ? 'Conectando GitHub...' : 'Continuar com GitHub'}
        </Button>
      </div>
    </div>
  );
}
