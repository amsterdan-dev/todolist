import { Link } from '@tanstack/react-router';
import { ArrowRight } from 'lucide-react';

import { BrandLogo } from '../../../shared/components/layout/brand-logo';
import { ThemeToggle } from '../../../shared/components/layout/theme-toggle';
import { buttonVariants } from '../../../shared/components/ui/button';

export function HomeHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link to="/" className="rounded-xl">
          <BrandLogo />
        </Link>

        <nav aria-label="Navegação principal" className="flex items-center gap-2.5 sm:gap-3">
          <a href="#demo" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
            Testar agora
          </a>
          <ThemeToggle />
          <Link to="/lists" className={buttonVariants({ variant: 'primary', size: 'md' })}>
            <span>Entrar</span>
            <ArrowRight className="size-4" />
          </Link>
        </nav>
      </div>
    </header>
  );
}
