import type { AppDatabase } from '../../../../shared/infra/db/client';
import { runOrMap } from '../../../../shared/infra/http/domain-error.mapper';
import { authedOs } from '../../../../shared/infra/http/orpc-base';
import type { ListsUseCases } from '../factories/lists.factory';
import { makeListsUseCases } from '../factories/lists.factory';
import { toListOutput, toListSummaryOutput } from '../mappers/list.mapper';

function createListMutations(uc: ListsUseCases) {
  return {
    update: authedOs.lists.update.handler(({ context, input }) =>
      runOrMap(async () =>
        toListOutput(await uc.updateList.execute({ ...input, userId: context.userId })),
      ),
    ),
    reorder: authedOs.lists.reorder.handler(({ context, input }) =>
      runOrMap(async () => {
        await uc.reorderLists.execute({ ...input, userId: context.userId });
        return { ok: true as const };
      }),
    ),
    delete: authedOs.lists.delete.handler(({ context, input }) =>
      runOrMap(async () => {
        await uc.deleteList.execute({ ...input, userId: context.userId });
        return { ok: true as const };
      }),
    ),
  };
}

export function createListsProcedures(db: AppDatabase) {
  const uc = makeListsUseCases(db);
  return authedOs.lists.router({
    list: authedOs.lists.list.handler(({ context }) =>
      runOrMap(async () =>
        (await uc.listUserLists.execute(context.userId)).map(toListSummaryOutput),
      ),
    ),
    create: authedOs.lists.create.handler(({ context, input }) =>
      runOrMap(async () =>
        toListOutput(await uc.createList.execute({ ...input, userId: context.userId })),
      ),
    ),
    ...createListMutations(uc),
  });
}
