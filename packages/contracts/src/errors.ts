import { oc } from '@orpc/contract';
import { z } from 'zod';

export const DOMAIN_ERROR_HTTP_STATUS = {
  INVALID_ID: 400,
  INVALID_USER_ID: 400,
  INVALID_POSITION: 400,
  INVALID_LIST_TITLE: 400,
  INVALID_LIST_COLOR: 400,
  INVALID_LIST_ILLUSTRATION: 400,
  LIST_NOT_FOUND: 404,
  INVALID_LIST_REORDER: 400,
  INVALID_TASK_TITLE: 400,
  INVALID_TASK_DESCRIPTION: 400,
  INVALID_TASK_PRIORITY: 400,
  INVALID_TASK_STATUS: 400,
  INVALID_TASK_DUE_DATE: 400,
  TASK_NOT_FOUND: 404,
  INVALID_TASK_REORDER: 400,
} as const;

export const INFRA_ERROR_HTTP_STATUS = {
  VALIDATION_FAILED: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  TOO_MANY_REQUESTS: 429,
  NOT_READY: 503,
  INTERNAL_SERVER_ERROR: 500,
} as const;

export const API_ERROR_HTTP_STATUS = {
  ...DOMAIN_ERROR_HTTP_STATUS,
  ...INFRA_ERROR_HTTP_STATUS,
} as const;

export type DomainErrorCode = keyof typeof DOMAIN_ERROR_HTTP_STATUS;
export type InfraErrorCode = keyof typeof INFRA_ERROR_HTTP_STATUS;
export type ApiErrorCode = keyof typeof API_ERROR_HTTP_STATUS;

export const DOMAIN_ERROR_CODES = Object.keys(DOMAIN_ERROR_HTTP_STATUS) as DomainErrorCode[];
export const API_ERROR_CODES = Object.keys(API_ERROR_HTTP_STATUS) as ApiErrorCode[];

export const validationFailedDataSchema = z.object({
  details: z.record(z.string(), z.array(z.string())).optional(),
});

export const baseContract = oc.errors({
  VALIDATION_FAILED: {
    status: 400,
    data: validationFailedDataSchema,
  },
  TOO_MANY_REQUESTS: { status: 429 },
  INTERNAL_SERVER_ERROR: { status: 500 },
});

export const authedContract = baseContract.errors({
  UNAUTHORIZED: { status: 401 },
  FORBIDDEN: { status: 403 },
});
