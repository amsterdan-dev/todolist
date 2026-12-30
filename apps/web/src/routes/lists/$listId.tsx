import { TASK_PRIORITIES, TASK_STATUSES } from '@todolist/contracts';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { z } from 'zod';

import { TasksWorkspace } from '../../features/tasks/index';

const tasksSearchSchema = z.object({
  status: z.enum(TASK_STATUSES).optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
});

export const Route = createFileRoute('/lists/$listId')({
  validateSearch: tasksSearchSchema,
  component: ListDetailRoute,
});

function ListDetailRoute() {
  const { listId } = Route.useParams();
  const search = Route.useSearch();
  const navigate = useNavigate();

  return (
    <TasksWorkspace
      listId={listId}
      filters={search}
      onFiltersChange={(next) => {
        void navigate({
          to: '/lists/$listId',
          params: { listId },
          search: next,
          replace: true,
        });
      }}
      onBack={() => {
        void navigate({ to: '/lists' });
      }}
      onSelectList={(nextListId) => {
        void navigate({ to: '/lists/$listId', params: { listId: nextListId } });
      }}
    />
  );
}
