import { authContract } from './contracts/auth.contract';
import { listsContract } from './contracts/lists.contract';
import { tasksContract } from './contracts/tasks.contract';

export const appContract = {
  auth: authContract,
  lists: listsContract,
  tasks: tasksContract,
};

export type AppContract = typeof appContract;

export { authContract, enabledProvidersOutputSchema } from './contracts/auth.contract';
export type { EnabledProvidersOutput } from './contracts/auth.contract';
export { listsContract } from './contracts/lists.contract';
export { tasksContract } from './contracts/tasks.contract';

export {
  API_ERROR_CODES,
  API_ERROR_HTTP_STATUS,
  authedContract,
  baseContract,
  DOMAIN_ERROR_CODES,
  DOMAIN_ERROR_HTTP_STATUS,
  INFRA_ERROR_HTTP_STATUS,
  validationFailedDataSchema,
} from './errors';
export type { ApiErrorCode, DomainErrorCode, InfraErrorCode } from './errors';

export {
  createListInputSchema,
  deleteListInputSchema,
  LIST_COLORS,
  LIST_ILLUSTRATIONS,
  listColorSchema,
  listIllustrationSchema,
  listOutputSchema,
  listSummarySchema,
  MAX_REORDER_LISTS,
  reorderListsInputSchema,
  updateListInputSchema,
} from './schemas/list.schema';
export type {
  CreateListInput,
  DeleteListInput,
  ListColor,
  ListIllustration,
  ListOutput,
  ListSummaryOutput,
  ReorderListsInput,
  UpdateListInput,
} from './schemas/list.schema';

export {
  createTaskInputSchema,
  deleteTaskInputSchema,
  listTasksByListInputSchema,
  MAX_REORDER_TASKS,
  reorderTasksInputSchema,
  TASK_PRIORITIES,
  TASK_STATUSES,
  taskOutputSchema,
  taskPrioritySchema,
  taskStatusSchema,
  toggleTaskStatusInputSchema,
  updateTaskInputSchema,
} from './schemas/task.schema';
export type {
  CreateTaskInput,
  DeleteTaskInput,
  ListTasksByListInput,
  ReorderTasksInput,
  TaskOutput,
  TaskPriority,
  TaskStatus,
  ToggleTaskStatusInput,
  UpdateTaskInput,
} from './schemas/task.schema';

export {
  createHealthPayload,
  healthResponseSchema,
  isoDateSchema,
  isoTimestampSchema,
  okResponseSchema,
  uuidSchema,
} from './schemas/shared.schema';
export type { HealthResponse } from './schemas/shared.schema';
