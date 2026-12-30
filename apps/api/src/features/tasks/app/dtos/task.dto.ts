export type TaskStatusValue = 'pending' | 'completed';
export type TaskPriorityValue = 'low' | 'medium' | 'high';

export interface TaskRecord {
  id: string;
  listId: string;
  title: string;
  description: string | null;
  status: TaskStatusValue;
  priority: TaskPriorityValue;
  dueDate: string | null;
  completedAt: Date | null;
  position: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ListTasksByListCommand {
  userId: string;
  listId: string;
  status?: TaskStatusValue;
  priority?: TaskPriorityValue;
}

export interface CreateTaskCommand {
  userId: string;
  listId: string;
  title: string;
  description?: string | null;
  priority?: TaskPriorityValue;
  dueDate?: string | null;
}

export interface UpdateTaskCommand {
  userId: string;
  taskId: string;
  title?: string;
  description?: string | null;
  priority?: TaskPriorityValue;
  dueDate?: string | null;
}

export interface ToggleTaskStatusCommand {
  userId: string;
  taskId: string;
}

export interface ReorderTasksCommand {
  userId: string;
  listId: string;
  orderedTaskIds: string[];
}

export interface DeleteTaskCommand {
  userId: string;
  taskId: string;
}
