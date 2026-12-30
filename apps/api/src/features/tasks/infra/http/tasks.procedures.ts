import type { AppDatabase } from '../../../../shared/infra/db/client';
import { runOrMap } from '../../../../shared/infra/http/domain-error.mapper';
import { authedOs } from '../../../../shared/infra/http/orpc-base';
import type { TasksUseCases } from '../factories/tasks.factory';
import { makeTasksUseCases } from '../factories/tasks.factory';
import { toTaskOutput } from '../mappers/task.mapper';

function createTaskMutations(uc: TasksUseCases) {
  return {
    toggleStatus: authedOs.tasks.toggleStatus.handler(({ context, input }) =>
      runOrMap(async () =>
        toTaskOutput(await uc.toggleTaskStatus.execute({ ...input, userId: context.userId })),
      ),
    ),
    reorder: authedOs.tasks.reorder.handler(({ context, input }) =>
      runOrMap(async () => {
        await uc.reorderTasks.execute({ ...input, userId: context.userId });
        return { ok: true as const };
      }),
    ),
    delete: authedOs.tasks.delete.handler(({ context, input }) =>
      runOrMap(async () => {
        await uc.deleteTask.execute({ ...input, userId: context.userId });
        return { ok: true as const };
      }),
    ),
  };
}

export function createTasksProcedures(db: AppDatabase) {
  const uc = makeTasksUseCases(db);
  return authedOs.tasks.router({
    listByList: authedOs.tasks.listByList.handler(({ context, input }) =>
      runOrMap(async () =>
        (await uc.listTasksByList.execute({ ...input, userId: context.userId })).map(toTaskOutput),
      ),
    ),
    create: authedOs.tasks.create.handler(({ context, input }) =>
      runOrMap(async () =>
        toTaskOutput(await uc.createTask.execute({ ...input, userId: context.userId })),
      ),
    ),
    update: authedOs.tasks.update.handler(({ context, input }) =>
      runOrMap(async () =>
        toTaskOutput(await uc.updateTask.execute({ ...input, userId: context.userId })),
      ),
    ),
    ...createTaskMutations(uc),
  });
}
