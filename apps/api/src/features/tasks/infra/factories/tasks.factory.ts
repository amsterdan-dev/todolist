import type { AppDatabase } from '../../../../shared/infra/db/client';
import { CreateTaskUseCase } from '../../app/usecases/create-task.usecase';
import { DeleteTaskUseCase } from '../../app/usecases/delete-task.usecase';
import { ListTasksByListUseCase } from '../../app/usecases/list-tasks-by-list.usecase';
import { ReorderTasksUseCase } from '../../app/usecases/reorder-tasks.usecase';
import { ToggleTaskStatusUseCase } from '../../app/usecases/toggle-task-status.usecase';
import { UpdateTaskUseCase } from '../../app/usecases/update-task.usecase';
import { DrizzleListOwnershipChecker } from '../repositories/drizzle-list-ownership-checker.repository';
import { DrizzleTasksRepository } from '../repositories/drizzle-tasks.repository';

export function makeTasksUseCases(db: AppDatabase) {
  const repository = new DrizzleTasksRepository(db);
  const ownershipChecker = new DrizzleListOwnershipChecker(db);
  return {
    listTasksByList: new ListTasksByListUseCase(repository, ownershipChecker),
    createTask: new CreateTaskUseCase(repository, ownershipChecker),
    updateTask: new UpdateTaskUseCase(repository),
    toggleTaskStatus: new ToggleTaskStatusUseCase(repository),
    reorderTasks: new ReorderTasksUseCase(repository, ownershipChecker),
    deleteTask: new DeleteTaskUseCase(repository),
  };
}

export type TasksUseCases = ReturnType<typeof makeTasksUseCases>;
