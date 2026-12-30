import type { TaskPriorityValue, TaskRecord, TaskStatusValue } from '../dtos/task.dto';

export interface FindTasksParams {
  listId: string;
  status?: TaskStatusValue;
  priority?: TaskPriorityValue;
}

export interface CreateTaskParams {
  id: string;
  listId: string;
  title: string;
  description: string | null;
  priority: TaskPriorityValue;
  dueDate: string | null;
}

export interface UpdateTaskParams {
  userId: string;
  taskId: string;
  title?: string;
  description?: string | null;
  priority?: TaskPriorityValue;
  dueDate?: string | null;
}

export interface TasksRepository {
  findByListId(params: FindTasksParams): Promise<TaskRecord[]>;
  findIdsByListId(listId: string): Promise<string[]>;
  findByIdForUser(taskId: string, userId: string): Promise<TaskRecord | null>;
  createAtEnd(params: CreateTaskParams): Promise<TaskRecord>;
  updateForUser(params: UpdateTaskParams): Promise<TaskRecord | null>;
  updateStatusForUser(
    taskId: string,
    status: TaskStatusValue,
    completedAt: Date | null,
  ): Promise<TaskRecord | null>;
  reorderByListId(listId: string, orderedTaskIds: string[]): Promise<void>;
  deleteForUser(taskId: string, userId: string): Promise<boolean>;
}
