import type { AppDatabase } from '../../../../shared/infra/db/client';
import { CreateListUseCase } from '../../app/usecases/create-list.usecase';
import { DeleteListUseCase } from '../../app/usecases/delete-list.usecase';
import { ListUserListsUseCase } from '../../app/usecases/list-user-lists.usecase';
import { ReorderListsUseCase } from '../../app/usecases/reorder-lists.usecase';
import { UpdateListUseCase } from '../../app/usecases/update-list.usecase';
import { DrizzleListsRepository } from '../repositories/drizzle-lists.repository';

export function makeListsUseCases(db: AppDatabase) {
  const repository = new DrizzleListsRepository(db);
  return {
    listUserLists: new ListUserListsUseCase(repository),
    createList: new CreateListUseCase(repository),
    updateList: new UpdateListUseCase(repository),
    reorderLists: new ReorderListsUseCase(repository),
    deleteList: new DeleteListUseCase(repository),
  };
}

export type ListsUseCases = ReturnType<typeof makeListsUseCases>;
