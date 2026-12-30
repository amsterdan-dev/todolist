import type { ReactNode } from 'react';

import { HomeFooter } from './home-footer';
import { HomeHeader } from './home-header';
import { HomeHero } from './home-hero';

export interface HomePageProps {
  demoSlot: ReactNode;
}

export function HomePage({ demoSlot }: HomePageProps) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <HomeHeader />
      <main>
        <HomeHero />
        <section id="demo" aria-label="Demonstração interativa" className="px-4 py-6 sm:px-6">
          <div className="mx-auto mb-8 max-w-3xl text-center">
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
              Experimente agora, direto nesta página
            </h2>
            <p className="mt-2.5 text-sm text-muted-foreground sm:text-base">
              Crie listas, escolha uma das 15 ilustrações SVG, abra uma lista para ver a transição
              animada e gerencie tarefas. Tudo fica salvo no seu navegador por 7 dias.
            </p>
          </div>
          {demoSlot}
        </section>
      </main>
      <HomeFooter />
    </div>
  );
}
