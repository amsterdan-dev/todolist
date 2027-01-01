import { createFileRoute } from '@tanstack/react-router';
import { Button } from '@/shared/components/ui/button';

export const Route = createFileRoute('/')({
  component: HomePlaceholder,
});

function HomePlaceholder() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center gap-6 px-6 text-center">
      <h1 className="text-4xl font-extrabold tracking-tight">TodoList</h1>
      <p className="text-slate-600 dark:text-slate-300">
        Fundação TanStack Start + Base UI + Vite+ pronta.
      </p>
      <Button type="button">Entrar</Button>
    </main>
  );
}
