import { Link } from '@tanstack/react-router';

import { BrandLogo } from '../../../shared/components/layout/brand-logo';

export function HomeFooter() {
  return (
    <footer className="mt-20 border-t border-border bg-surface-raised">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 py-10 sm:flex-row sm:items-center sm:px-6">
        <div className="space-y-2">
          <BrandLogo />
          <p className="max-w-sm text-sm text-muted-foreground">
            TodoList fullstack em TypeScript end-to-end, feito com ferramentas open source e pronto
            para produção.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-sm font-semibold text-foreground">
          <a href="#demo" className="hover:text-primary transition-colors">
            Demonstração
          </a>
          <Link to="/lists" className="hover:text-primary transition-colors">
            Entrar
          </Link>
          <Link to="/sign-up" className="hover:text-primary transition-colors">
            Criar conta
          </Link>
        </div>
      </div>
    </footer>
  );
}
