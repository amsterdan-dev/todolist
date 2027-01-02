import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vite-plus/test';
import { axe } from 'vitest-axe';
import { createDomainError, parseListId } from '@/shared/kernel';
import { renderWithProviders } from '@/test/render-with-providers';
import { ListRepositoryProvider } from '../application/list-repository-context';
import type { ListRepository } from '../domain/list-repository';
import type { ListSummary } from '../domain/todo-list';
import { ListsWorkspace } from './lists-workspace';

const ID_1 = parseListId('01900000-0000-7000-8000-000000000001')!;
const sampleList: ListSummary = {
  id: ID_1,
  title: 'Projeto Alpha',
  color: 'emerald',
  illustration: 'sunburst',
  position: 0,
  createdAt: '2027-01-02T10:00:00Z',
  updatedAt: '2027-01-02T10:00:00Z',
  totalTasks: 1,
  completedTasks: 0,
};

function makeRepo(initial: ListSummary[] = []): ListRepository {
  let items = [...initial];
  return {
    listSummaries: vi.fn(async () => [...items]),
    getSummaryById: vi.fn(async () => items[0]!),
    create: vi.fn(async (payload) => {
      const created: ListSummary = {
        ...sampleList,
        title: payload.title,
        color: payload.color ?? 'slate',
        illustration: payload.illustration ?? 'sunburst',
      };
      items = [...items, created];
      return created;
    }),
    update: vi.fn(async (payload) => {
      items = items.map((item) =>
        item.id === payload.listId ? { ...item, title: payload.title, color: payload.color } : item,
      );
      return items[0]!;
    }),
    reorder: vi.fn(async () => {}),
    remove: vi.fn(async (listId) => {
      items = items.filter((item) => item.id !== listId);
    }),
  };
}

describe('ListsWorkspace UI & accessibility', () => {
  it('renders empty state, creates a new list via Dialog, edits it, opens it, and cascade-deletes via AlertDialog', async () => {
    const user = userEvent.setup();
    const repo = makeRepo([]);
    const onOpenList = vi.fn();

    const { container } = renderWithProviders(
      <ListRepositoryProvider repository={repo}>
        <ListsWorkspace onOpenList={onOpenList} resolveError={() => 'Erro na operação.'} />
      </ListRepositoryProvider>,
    );

    expect(screen.getByText('Carregando suas listas...')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('Você ainda não tem listas')).toBeInTheDocument());
    expect(await axe(container)).toHaveNoViolations();

    // Open create dialog and validate blank title
    await user.click(screen.getByRole('button', { name: 'Criar primeira lista' }));
    expect(screen.getByRole('heading', { name: 'Nova lista' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Criar lista' }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'O título da lista deve ter entre 1 e 80 caracteres.',
    );

    // Fill title, pick color and 2D illustration, submit
    await user.type(screen.getByLabelText('Título'), 'Compras');
    const violetRadio = screen.getByRole('radio', { name: 'Violeta' });
    await user.click(violetRadio);
    expect(violetRadio).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: 'Ardósia' })).toHaveAttribute('aria-checked', 'false');
    const rocketRadio = screen.getByRole('radio', { name: 'Foguete' });
    await user.click(rocketRadio);
    expect(rocketRadio).toHaveAttribute('aria-checked', 'true');
    await user.click(screen.getByRole('button', { name: 'Criar lista' }));

    await waitFor(() => expect(screen.getByText('Compras')).toBeInTheDocument());
    expect(repo.create).toHaveBeenCalledWith({
      title: 'Compras',
      color: 'violet',
      illustration: 'rocket',
    });
    expect(screen.getByText('0 de 1 tarefa concluída')).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    // Click list card to open
    await user.click(screen.getByRole('button', { name: /^Compras/i }));
    expect(onOpenList).toHaveBeenCalledTimes(1);

    // Edit list via Dialog
    await user.click(screen.getByRole('button', { name: 'Editar lista Compras' }));
    expect(screen.getByRole('heading', { name: 'Editar lista' })).toBeInTheDocument();
    const editInput = screen.getByLabelText('Título');
    await user.clear(editInput);
    await user.type(editInput, 'Compras Mensais');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(screen.getByText('Compras Mensais')).toBeInTheDocument());

    // Delete list via AlertDialog cascade warning
    await user.click(screen.getByRole('button', { name: 'Excluir lista Compras Mensais' }));
    expect(screen.getByText(/todas as tarefas associadas/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Excluir lista' }));
    await waitFor(() => expect(screen.getByText('Você ainda não tem listas')).toBeInTheDocument());
  });

  it('displays resolved error banner when listing fails', async () => {
    const repo = makeRepo([]);
    vi.mocked(repo.listSummaries).mockRejectedValueOnce(
      createDomainError({ kind: 'unavailable', code: 'UPSTREAM_UNAVAILABLE' }),
    );

    renderWithProviders(
      <ListRepositoryProvider repository={repo}>
        <ListsWorkspace
          onOpenList={vi.fn()}
          resolveError={() => 'Serviço temporariamente indisponível.'}
        />
      </ListRepositoryProvider>,
    );

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('Serviço temporariamente indisponível.'),
    );
  });

  it('surfaces dialog mutation errors and lets users cancel create, edit, and delete dialogs', async () => {
    const user = userEvent.setup();
    const secondList: ListSummary = {
      ...sampleList,
      id: parseListId('01900000-0000-7000-8000-000000000002')!,
      title: 'Estudos',
      totalTasks: 3,
      completedTasks: 1,
    };
    const repo = makeRepo([sampleList, secondList]);
    vi.mocked(repo.create).mockRejectedValueOnce(
      createDomainError({ kind: 'forbidden', code: 'LIST_LIMIT_REACHED' }),
    );
    vi.mocked(repo.update).mockRejectedValueOnce(
      createDomainError({ kind: 'invalid_input', code: 'INVALID_LIST_TITLE' }),
    );
    vi.mocked(repo.remove).mockRejectedValueOnce(
      createDomainError({ kind: 'unavailable', code: 'UPSTREAM_UNAVAILABLE' }),
    );

    renderWithProviders(
      <ListRepositoryProvider repository={repo}>
        <ListsWorkspace onOpenList={vi.fn()} resolveError={() => 'Falha ao processar lista.'} />
      </ListRepositoryProvider>,
    );

    await waitFor(() => expect(screen.getByText('Projeto Alpha')).toBeInTheDocument());
    expect(screen.getByText('1 de 3 tarefas concluídas')).toBeInTheDocument();
    expect(screen.getByText('33%')).toBeInTheDocument();
    expect(screen.getByText('0%')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Nova lista' }));
    await user.type(screen.getByLabelText('Título'), 'Estudos');
    await user.click(screen.getByRole('button', { name: 'Criar lista' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('Falha ao processar lista.'),
    );
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));

    await user.click(screen.getByRole('button', { name: 'Editar lista Projeto Alpha' }));
    await user.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('Falha ao processar lista.'),
    );
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));

    await user.click(screen.getByRole('button', { name: 'Excluir lista Projeto Alpha' }));
    await user.click(screen.getByRole('button', { name: 'Excluir lista' }));
    await waitFor(() => expect(repo.remove).toHaveBeenCalledWith(ID_1));
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    await waitFor(() =>
      expect(screen.queryByText(/todas as tarefas associadas/i)).not.toBeInTheDocument(),
    );
    expect(screen.getByText('Projeto Alpha')).toBeInTheDocument();
  });
});
