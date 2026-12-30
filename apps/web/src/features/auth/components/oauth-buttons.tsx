import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { Button } from '../../../shared/components/ui/button';
import { useAppToast } from '../../../shared/components/ui/toast/index';
import { authClient } from '../../../shared/lib/auth-client';
import { orpc } from '../../../shared/lib/orpc';

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-4 shrink-0" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.8 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.8 9.1-9.2 0-.6-.1-1.1-.2-1.6H12z"
      />
    </svg>
  );
}

function GithubMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-4 shrink-0 fill-current" aria-hidden="true">
      <path d="M12 2C6.5 2 2 6.6 2 12.2c0 4.5 2.9 8.3 6.8 9.6.5.1.7-.2.7-.5v-1.8c-2.8.6-3.4-1.4-3.4-1.4-.4-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.6 1.1 1.6 1.1.9 1.6 2.4 1.1 3 .9.1-.7.4-1.1.7-1.4-2.2-.3-4.6-1.1-4.6-5 0-1.1.4-2 1-2.7-.1-.3-.4-1.3.1-2.7 0 0 .8-.3 2.8 1a9.4 9.4 0 0 1 5 0c1.9-1.3 2.8-1 2.8-1 .5 1.4.2 2.4.1 2.7.6.7 1 1.6 1 2.7 0 3.9-2.3 4.7-4.6 5 .4.3.7 1 .7 2v2.9c0 .3.2.6.7.5 4-1.3 6.8-5.1 6.8-9.6C22 6.6 17.5 2 12 2z" />
    </svg>
  );
}

export function OAuthButtons() {
  const toast = useAppToast();
  const [loadingProvider, setLoadingProvider] = useState<'google' | 'github' | null>(null);
  const providersQuery = useQuery(orpc.auth.getEnabledProviders.queryOptions());

  const google = providersQuery.data?.google ?? false;
  const github = providersQuery.data?.github ?? false;

  if (!google && !github) {
    return null;
  }

  async function handleSocial(provider: 'google' | 'github') {
    setLoadingProvider(provider);
    const result = await authClient.signIn.social({
      provider,
      callbackURL: '/lists',
      errorCallbackURL: '/sign-in',
    });
    if (result.error) {
      setLoadingProvider(null);
      toast.error('Erro no login social', result.error.message ?? 'Tente novamente.');
    }
  }

  return (
    <div className="space-y-3">
      <div className="relative flex items-center justify-center">
        <span className="h-px w-full bg-border" />
        <span className="bg-surface px-3 text-xs font-medium text-muted-foreground">
          ou continue com
        </span>
        <span className="h-px w-full bg-border" />
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {google ? (
          <Button
            variant="outline"
            onClick={() => void handleSocial('google')}
            disabled={loadingProvider !== null}
          >
            <GoogleMark />
            <span>{loadingProvider === 'google' ? 'Conectando...' : 'Google'}</span>
          </Button>
        ) : null}

        {github ? (
          <Button
            variant="outline"
            onClick={() => void handleSocial('github')}
            disabled={loadingProvider !== null}
          >
            <GithubMark />
            <span>{loadingProvider === 'github' ? 'Conectando...' : 'GitHub'}</span>
          </Button>
        ) : null}
      </div>
    </div>
  );
}
