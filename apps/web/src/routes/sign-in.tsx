import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';

import { AuthPage } from '../features/auth/index';

const authSearchSchema = z.object({
  error: z.string().optional(),
});

export const Route = createFileRoute('/sign-in')({
  validateSearch: authSearchSchema,
  component: SignInRoute,
});

function SignInRoute() {
  const search = Route.useSearch();
  return <AuthPage initialTab="sign-in" oauthError={search.error} />;
}
