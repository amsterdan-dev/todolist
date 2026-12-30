import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { FormEvent } from 'react';

import { orpc } from '../../../shared/lib/orpc';

export interface ListsPanelProps {
  selectedListId: string | null;
  onSelectList: (listId: string) => void;
}

export function ListsPanel({ selectedListId, onSelectList }: ListsPanelProps) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const listsQuery = useQuery(orpc.lists.list.queryOptions());

  const createMutation = useMutation(
    orpc.lists.create.mutationOptions({
      onSuccess: async (created) => {
        setTitle('');
        await queryClient.invalidateQueries({ queryKey: orpc.lists.list.queryKey() });
        onSelectList(created.id);
      },
    }),
  );

  const deleteMutation = useMutation(
    orpc.lists.delete.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries({ queryKey: orpc.lists.list.queryKey() });
      },
    }),
  );

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim()) {
      return;
    }
    createMutation.mutate({ title });
  }

  return (
    <section>
      <h2>Minhas Listas</h2>
      <form onSubmit={handleSubmit}>
        <input
          placeholder="Nova lista"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
        <button type="submit" disabled={createMutation.isPending}>
          Criar lista
        </button>
      </form>
      <ul>
        {(listsQuery.data ?? []).map((list) => (
          <li key={list.id}>
            <button
              type="button"
              aria-current={selectedListId === list.id ? 'true' : undefined}
              onClick={() => onSelectList(list.id)}
            >
              {list.title} ({list.completedTasks}/{list.totalTasks})
            </button>
            <button type="button" onClick={() => deleteMutation.mutate({ listId: list.id })}>
              Excluir
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
