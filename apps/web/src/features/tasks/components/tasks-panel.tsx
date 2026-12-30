import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { FormEvent } from 'react';

import { orpc } from '../../../shared/lib/orpc';

export interface TasksPanelProps {
  listId: string;
}

export function TasksPanel({ listId }: TasksPanelProps) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const tasksQuery = useQuery(orpc.tasks.listByList.queryOptions({ input: { listId } }));

  const invalidateAll = async () => {
    await queryClient.invalidateQueries({
      queryKey: orpc.tasks.listByList.queryKey({ input: { listId } }),
    });
    await queryClient.invalidateQueries({ queryKey: orpc.lists.list.queryKey() });
  };

  const createMutation = useMutation(
    orpc.tasks.create.mutationOptions({
      onSuccess: async () => {
        setTitle('');
        await invalidateAll();
      },
    }),
  );

  const toggleMutation = useMutation(
    orpc.tasks.toggleStatus.mutationOptions({ onSuccess: invalidateAll }),
  );

  const deleteMutation = useMutation(
    orpc.tasks.delete.mutationOptions({ onSuccess: invalidateAll }),
  );

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim()) {
      return;
    }
    createMutation.mutate({ listId, title });
  }

  return (
    <section>
      <h2>Tarefas</h2>
      <form onSubmit={handleSubmit}>
        <input
          placeholder="Nova tarefa"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
        <button type="submit" disabled={createMutation.isPending}>
          Adicionar tarefa
        </button>
      </form>
      <ul>
        {(tasksQuery.data ?? []).map((task) => (
          <li key={task.id}>
            <label>
              <input
                type="checkbox"
                checked={task.status === 'completed'}
                onChange={() => toggleMutation.mutate({ taskId: task.id })}
              />
              {task.title}
            </label>
            <button type="button" onClick={() => deleteMutation.mutate({ taskId: task.id })}>
              Excluir
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
