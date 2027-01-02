import { queryOptions } from '@tanstack/react-query';
import type { AuthGateway } from '../domain/auth-gateway';

export const authQueryKeys = {
  all: ['auth'] as const,
  currentUser: () => ['auth', 'currentUser'] as const,
};

export function currentUserQueryOptions(gateway: AuthGateway) {
  return queryOptions({
    queryKey: authQueryKeys.currentUser(),
    queryFn: () => gateway.getCurrentUser(),
    staleTime: 60_000,
  });
}
