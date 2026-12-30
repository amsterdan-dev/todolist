import { RefreshCw, WifiOff } from 'lucide-react';

import { Button } from '../ui/button';

export interface AuthErrorPanelProps {
  onRetry: () => void;
}

export function AuthErrorPanel({ onRetry }: AuthErrorPanelProps) {
  return (
    <main className="flex min-h-[70vh] items-center justify-center px-4 py-12">
      <div className="flex max-w-md flex-col items-center rounded-3xl border border-border bg-surface p-8 text-center shadow-lg">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-primary/12 text-primary">
          <WifiOff className="size-7" />
        </span>
        <h1 className="mt-5 font-display text-2xl font-extrabold text-foreground">
          Não foi possível verificar sua sessão
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          A API parece temporariamente indisponível. Seus dados continuam seguros — tente novamente
          em alguns segundos.
        </p>
        <Button className="mt-6" onClick={onRetry}>
          <RefreshCw className="size-4" />
          <span>Tentar novamente</span>
        </Button>
      </div>
    </main>
  );
}
