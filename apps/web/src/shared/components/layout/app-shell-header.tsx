import type { ReactNode } from 'react';
import { Badge } from '../ui/badge';
import { ThemeToggle } from './theme-toggle';

export interface AppShellHeaderProps {
  readonly brandSlot: ReactNode;
  readonly actionsSlot?: ReactNode;
  readonly appEnv?: 'development' | 'staging' | 'production';
  readonly themePreference?: 'light' | 'dark' | 'system';
}

export function AppShellHeader({
  brandSlot,
  actionsSlot,
  appEnv = 'production',
  themePreference = 'system',
}: AppShellHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--canvas)]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-3">
          {brandSlot}
          {appEnv === 'staging' && (
            <Badge variant="amber" aria-label="Ambiente de homologação">
              Homologação
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <ThemeToggle initialPreference={themePreference} />
          {actionsSlot}
        </div>
      </div>
    </header>
  );
}
