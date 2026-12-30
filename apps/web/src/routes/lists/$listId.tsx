import { createFileRoute, Link } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';

import { TasksPanel } from '../../features/tasks/index';
import { buttonVariants } from '../../shared/components/ui/button';

export const Route = createFileRoute('/lists/$listId')({
  component: ListDetailRoute,
});

function ListDetailRoute() {
  const { listId } = Route.useParams();
  return (
    <div className="space-y-6">
      <Link to="/lists" className={buttonVariants({ variant: 'outline', size: 'sm' })}>
        <ArrowLeft className="size-4" />
        <span>Voltar às listas</span>
      </Link>
      <TasksPanel listId={listId} />
    </div>
  );
}
