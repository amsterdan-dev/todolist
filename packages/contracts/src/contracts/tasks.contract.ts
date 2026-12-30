import { z } from 'zod';

import { authedContract } from '../errors';
import { okResponseSchema } from '../schemas/shared.schema';
import {
  createTaskInputSchema,
  deleteTaskInputSchema,
  listTasksByListInputSchema,
  reorderTasksInputSchema,
  taskOutputSchema,
  toggleTaskStatusInputSchema,
  updateTaskInputSchema,
} from '../schemas/task.schema';

export const tasksContract = {
  listByList: authedContract
    .route({ method: 'GET', path: '/lists/{listId}/tasks' })
    .errors({
      INVALID_ID: { status: 400 },
      INVALID_USER_ID: { status: 400 },
      INVALID_TASK_STATUS: { status: 400 },
      INVALID_TASK_PRIORITY: { status: 400 },
      LIST_NOT_FOUND: { status: 404 },
    })
    .input(listTasksByListInputSchema)
    .output(z.array(taskOutputSchema)),

  create: authedContract
    .route({ method: 'POST', path: '/lists/{listId}/tasks' })
    .errors({
      INVALID_ID: { status: 400 },
      INVALID_USER_ID: { status: 400 },
      INVALID_POSITION: { status: 400 },
      INVALID_TASK_TITLE: { status: 400 },
      INVALID_TASK_DESCRIPTION: { status: 400 },
      INVALID_TASK_PRIORITY: { status: 400 },
      INVALID_TASK_DUE_DATE: { status: 400 },
      LIST_NOT_FOUND: { status: 404 },
    })
    .input(createTaskInputSchema)
    .output(taskOutputSchema),

  update: authedContract
    .route({ method: 'PATCH', path: '/tasks/{taskId}' })
    .errors({
      INVALID_ID: { status: 400 },
      INVALID_USER_ID: { status: 400 },
      INVALID_TASK_TITLE: { status: 400 },
      INVALID_TASK_DESCRIPTION: { status: 400 },
      INVALID_TASK_PRIORITY: { status: 400 },
      INVALID_TASK_DUE_DATE: { status: 400 },
      TASK_NOT_FOUND: { status: 404 },
    })
    .input(updateTaskInputSchema)
    .output(taskOutputSchema),

  toggleStatus: authedContract
    .route({ method: 'POST', path: '/tasks/{taskId}/toggle' })
    .errors({
      INVALID_ID: { status: 400 },
      INVALID_USER_ID: { status: 400 },
      INVALID_TASK_STATUS: { status: 400 },
      TASK_NOT_FOUND: { status: 404 },
    })
    .input(toggleTaskStatusInputSchema)
    .output(taskOutputSchema),

  reorder: authedContract
    .route({ method: 'PUT', path: '/lists/{listId}/tasks/reorder' })
    .errors({
      INVALID_ID: { status: 400 },
      INVALID_USER_ID: { status: 400 },
      INVALID_POSITION: { status: 400 },
      LIST_NOT_FOUND: { status: 404 },
      INVALID_TASK_REORDER: { status: 400 },
    })
    .input(reorderTasksInputSchema)
    .output(okResponseSchema),

  delete: authedContract
    .route({ method: 'DELETE', path: '/tasks/{taskId}' })
    .errors({
      INVALID_ID: { status: 400 },
      INVALID_USER_ID: { status: 400 },
      TASK_NOT_FOUND: { status: 404 },
    })
    .input(deleteTaskInputSchema)
    .output(okResponseSchema),
};
