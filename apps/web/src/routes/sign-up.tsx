import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';

import { AuthPage } from '../features/auth/index';

const authSearchSchema = z.object({
  error: z.string().optional(),
});

export const Route = createFileRoute('/sign-up')({
  validateSearch: authSearchSchema,
  component: SignUpRoute,
});

function SignUpRoute() {
  const search = Route.useSearch();
  return <AuthPage initialTab="sign-up" oauthError={search.error} />;
}
