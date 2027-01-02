import { createFileRoute, Link, notFound } from '@tanstack/react-router';
import { listDetailQueryOptions } from '@/features/lists';
import { buttonVariants } from '@/shared/components/ui/button';
import { parseListId } from '@/shared/kernel';

export const Route = createFileRoute('/_authenticated/lists/$listId')({
  loader: async ({ context, params }) => {
    const id = parseListId(params.listId);
    if (id === null) {
      throw notFound();
    }
    return context.queryClient.ensureQueryData(
      listDetailQueryOptions(context.container.listRepository, id),
    );
  },
  component: ListDetailPlaceholderRoute,
});

function ListDetailPlaceholderRoute() {
  const list = Route.useLoaderData();
  return (
    <section className="mx-auto w-full max-w-5xl px-4 py-8">
      <Link to="/lists" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
        Voltar para Minhas Listas
      </Link>
      <h1 className="mt-4 text-2xl font-extrabold text-slate-950 dark:text-slate-50">
        {list.title}
      </h1>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
        {list.completedTasks} de {list.totalTasks} tarefas concluídas
      </p>
    </section>
  );
}
