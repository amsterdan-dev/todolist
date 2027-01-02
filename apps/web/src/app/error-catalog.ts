import { AUTH_API_ERROR_MESSAGES, AUTH_CLIENT_ERROR_MESSAGES } from '@/features/auth';
import { LIST_ERROR_MESSAGES } from '@/features/lists';
import { TASK_ERROR_MESSAGES } from '@/features/tasks';
import type { ApiErrorCode } from '@/shared/api';
import { COMMON_ERROR_MESSAGES } from '@/shared/i18n/common-error-messages';
import { resolveErrorMessage } from '@/shared/i18n/resolve-error-message';

export const API_ERROR_MESSAGES = {
  ...COMMON_ERROR_MESSAGES,
  ...AUTH_API_ERROR_MESSAGES,
  ...LIST_ERROR_MESSAGES,
  ...TASK_ERROR_MESSAGES,
} as const satisfies Record<ApiErrorCode, string>;

export const APP_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  ...API_ERROR_MESSAGES,
  ...AUTH_CLIENT_ERROR_MESSAGES,
};

export function resolveAppErrorMessage(error: unknown): string {
  return resolveErrorMessage(error, APP_ERROR_MESSAGES);
}
