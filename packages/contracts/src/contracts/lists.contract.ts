import { z } from 'zod';

import { authedContract } from '../errors';
import {
  createListInputSchema,
  deleteListInputSchema,
  listOutputSchema,
  listSummarySchema,
  reorderListsInputSchema,
  updateListInputSchema,
} from '../schemas/list.schema';
import { okResponseSchema } from '../schemas/shared.schema';

export const listsContract = {
  list: authedContract
    .route({ method: 'GET', path: '/lists' })
    .errors({
      INVALID_USER_ID: { status: 400 },
    })
    .output(z.array(listSummarySchema)),

  create: authedContract
    .route({ method: 'POST', path: '/lists' })
    .errors({
      INVALID_USER_ID: { status: 400 },
      INVALID_POSITION: { status: 400 },
      INVALID_LIST_TITLE: { status: 400 },
      INVALID_LIST_COLOR: { status: 400 },
      INVALID_LIST_ILLUSTRATION: { status: 400 },
    })
    .input(createListInputSchema)
    .output(listOutputSchema),

  update: authedContract
    .route({ method: 'PATCH', path: '/lists/{listId}' })
    .errors({
      INVALID_ID: { status: 400 },
      INVALID_USER_ID: { status: 400 },
      INVALID_LIST_TITLE: { status: 400 },
      INVALID_LIST_COLOR: { status: 400 },
      INVALID_LIST_ILLUSTRATION: { status: 400 },
      LIST_NOT_FOUND: { status: 404 },
    })
    .input(updateListInputSchema)
    .output(listOutputSchema),

  reorder: authedContract
    .route({ method: 'PUT', path: '/lists/reorder' })
    .errors({
      INVALID_ID: { status: 400 },
      INVALID_USER_ID: { status: 400 },
      INVALID_POSITION: { status: 400 },
      INVALID_LIST_REORDER: { status: 400 },
    })
    .input(reorderListsInputSchema)
    .output(okResponseSchema),

  delete: authedContract
    .route({ method: 'DELETE', path: '/lists/{listId}' })
    .errors({
      INVALID_ID: { status: 400 },
      INVALID_USER_ID: { status: 400 },
      LIST_NOT_FOUND: { status: 404 },
    })
    .input(deleteListInputSchema)
    .output(okResponseSchema),
};
