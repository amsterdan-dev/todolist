import { useState } from 'react';
import { Button } from '@/shared/components/ui/button';
import { useSignInWithOAuth } from '../application/use-auth-actions';
import type { OAuthProvider } from '../domain/auth-user';

export interface OAuthButtonsProps {
  readonly resolveError: (error: unknown) => string;
  readonly onSuccess: () => void;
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
    <div className="mt-5 flex flex-col gap-3">
      <div className="relative flex items-center justify-center">
        <span className="w-full border-t border-slate-200 dark:border-slate-800" />
        <span className="bg-white px-3 text-xs font-medium text-slate-500 dark:bg-slate-900 dark:text-slate-400">
          ou continue com
        </span>
        <span className="w-full border-t border-slate-200 dark:border-slate-800" />
      </div>

      {oauthMutation.error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-900 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-100"
        >
          {resolveError(oauthMutation.error)}
        </div>
      )}

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Button
          type="button"
          variant="secondary"
          disabled={oauthMutation.isPending}
          onClick={() => handleProviderClick('google')}
        >
          {activeProvider === 'google' ? 'Conectando Google...' : 'Continuar com Google'}
        </Button>
        <Button
          type="button"
          variant="secondary"
          disabled={oauthMutation.isPending}
          onClick={() => handleProviderClick('github')}
        >
          {activeProvider === 'github' ? 'Conectando GitHub...' : 'Continuar com GitHub'}
        </Button>
      </div>
    </div>
  );
}
