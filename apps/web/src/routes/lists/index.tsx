import { createFileRoute, useNavigate } from '@tanstack/react-router';

import { ListsWorkspace } from '../../features/lists/index';

export const Route = createFileRoute('/lists/')({
  component: ListsIndexRoute,
});

function ListsIndexRoute() {
  const navigate = useNavigate();
  return (
    <ListsWorkspace
      onSelectList={(listId) => {
        void navigate({ to: '/lists/$listId', params: { listId } });
      }}
    />
  );
}
