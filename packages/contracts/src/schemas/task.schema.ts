import { z } from 'zod';

import { isoDateSchema, isoTimestampSchema, uuidSchema } from './shared.schema';

export const TASK_STATUSES = ['pending', 'completed'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];
export const taskStatusSchema = z.enum(TASK_STATUSES);

export const TASK_PRIORITIES = ['low', 'medium', 'high'] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];
export const taskPrioritySchema = z.enum(TASK_PRIORITIES);

export const MAX_REORDER_TASKS = 500;

export const taskOutputSchema = z.object({
  id: uuidSchema,
  listId: uuidSchema,
  title: z.string().min(1).max(160),
  description: z.string().max(1000).nullable(),
  status: taskStatusSchema,
  priority: taskPrioritySchema,
  dueDate: isoDateSchema.nullable(),
  completedAt: isoTimestampSchema.nullable(),
  position: z.number().int().min(0),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
});
export type TaskOutput = z.infer<typeof taskOutputSchema>;

export const listTasksByListInputSchema = z.object({
  listId: uuidSchema,
  status: taskStatusSchema.optional(),
  priority: taskPrioritySchema.optional(),
});
export type ListTasksByListInput = z.infer<typeof listTasksByListInputSchema>;

export const createTaskInputSchema = z.object({
  listId: uuidSchema,
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().max(1000).nullable().optional(),
  priority: taskPrioritySchema.optional(),
  dueDate: isoDateSchema.nullable().optional(),
});
export type CreateTaskInput = z.infer<typeof createTaskInputSchema>;

export const updateTaskInputSchema = z.object({
  taskId: uuidSchema,
  title: z.string().trim().min(1).max(160).optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  priority: taskPrioritySchema.optional(),
  dueDate: isoDateSchema.nullable().optional(),
});
export type UpdateTaskInput = z.infer<typeof updateTaskInputSchema>;

export const toggleTaskStatusInputSchema = z.object({
  taskId: uuidSchema,
});
export type ToggleTaskStatusInput = z.infer<typeof toggleTaskStatusInputSchema>;

export const reorderTasksInputSchema = z.object({
  listId: uuidSchema,
  orderedTaskIds: z.array(uuidSchema).min(1).max(MAX_REORDER_TASKS),
});
export type ReorderTasksInput = z.infer<typeof reorderTasksInputSchema>;

export const deleteTaskInputSchema = z.object({
  taskId: uuidSchema,
});
export type DeleteTaskInput = z.infer<typeof deleteTaskInputSchema>;
