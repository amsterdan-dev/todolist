import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { resolveAppErrorMessage } from '@/app/error-catalog';
import { listSummariesQueryOptions, ListsWorkspace } from '@/features/lists';

export const Route = createFileRoute('/_authenticated/lists/')({
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(
      listSummariesQueryOptions(context.container.listRepository),
    ),
  component: ListsRoute,
});

function ListsRoute() {
  const navigate = useNavigate();

  return (
    <ListsWorkspace
      onOpenList={(list) => {
        void navigate({ to: '/lists/$listId', params: { listId: list.id } });
      }}
      resolveError={resolveAppErrorMessage}
    />
  );
}
