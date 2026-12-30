import { implement } from '@orpc/server';
import { appContract } from '@todolist/contracts';

export interface OrpcContext {
  userId: string | null;
}

export interface AuthedOrpcContext {
  userId: string;
}

export const publicOs = implement(appContract).$context<OrpcContext>();

export const authedOs = publicOs.use(({ context, next, errors }) => {
  if (!context.userId) {
    throw errors.UNAUTHORIZED();
  }
  return next({ context: { userId: context.userId } });
});
