import { createContext, useContext, type ReactNode } from 'react';
import type { ListRepository } from '../domain/list-repository';

const ListRepositoryContext = createContext<ListRepository | null>(null);

export interface ListRepositoryProviderProps {
  readonly repository: ListRepository;
  readonly children: ReactNode;
}

export function ListRepositoryProvider({ repository, children }: ListRepositoryProviderProps) {
  return (
    <ListRepositoryContext.Provider value={repository}>{children}</ListRepositoryContext.Provider>
  );
}

export function useListRepository(): ListRepository {
  const repo = useContext(ListRepositoryContext);
  if (repo === null) {
    throw new Error('useListRepository must be used inside ListRepositoryProvider');
  }
  return repo;
}
