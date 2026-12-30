import { useQueryClient } from '@tanstack/react-query';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';

import { ListsPanel } from '../features/lists/index';
import { TasksPanel } from '../features/tasks/index';
import { authClient } from '../shared/lib/auth-client';

export const Route = createFileRoute('/lists')({
  component: ListsRoute,
});

function ListsRoute() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const session = authClient.useSession();
  const [selectedListId, setSelectedListId] = useState<string | null>(null);

  if (session.isPending) {
    return <p>Carregando sessão...</p>;
  }

  if (!session.data) {
    void navigate({ to: '/sign-in' });
    return null;
  }

  async function handleSignOut() {
    await authClient.signOut();
    queryClient.clear();
    await navigate({ to: '/sign-in' });
  }

  return (
    <main>
      <header>
        <strong>Olá, {session.data.user.name}</strong>
        <button type="button" onClick={handleSignOut}>
          Sair
        </button>
      </header>
      <ListsPanel selectedListId={selectedListId} onSelectList={setSelectedListId} />
      {selectedListId ? <TasksPanel listId={selectedListId} /> : <p>Selecione uma lista.</p>}
    </main>
  );
}
