import { Link } from '@tanstack/react-router';
import { LogOut } from 'lucide-react';

import { Button } from '../ui/button';
import { BrandLogo } from './brand-logo';
import { ThemeToggle } from './theme-toggle';

export interface AppShellHeaderProps {
  userName: string;
  onSignOut: () => void;
  isSigningOut?: boolean;
}

export function AppShellHeader({ userName, onSignOut, isSigningOut = false }: AppShellHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          to="/lists"
          className="inline-flex items-center gap-2 rounded-xl focus-visible:outline-2 focus-visible:outline-ring"
        >
          <BrandLogo />
        </Link>

        <div className="flex items-center gap-2.5 sm:gap-3">
          <span className="hidden rounded-full border border-border bg-surface px-3.5 py-1.5 text-sm font-semibold text-foreground sm:inline-flex">
            {userName}
          </span>
          <ThemeToggle />
          <Button
            variant="outline"
            size="sm"
            onClick={onSignOut}
            disabled={isSigningOut}
            aria-label="Sair da conta"
          >
            <LogOut className="size-4" />
            <span>Sair</span>
          </Button>
        </div>
      </div>
    </header>
  );
}
