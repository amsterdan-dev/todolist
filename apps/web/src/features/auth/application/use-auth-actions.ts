import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { SignInWithEmailInput, SignUpWithEmailInput } from '../domain/auth-gateway';
import type { OAuthProvider } from '../domain/auth-user';
import { useAuthGateway } from './auth-gateway-context';
import { authQueryKeys, currentUserQueryOptions } from './auth-queries';

export function useCurrentUser() {
  const gateway = useAuthGateway();
  return useQuery(currentUserQueryOptions(gateway));
}

export function useSignInWithEmail() {
  const gateway = useAuthGateway();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SignInWithEmailInput) => gateway.signInWithEmail(input),
    onSuccess: (user) => {
      queryClient.setQueryData(authQueryKeys.currentUser(), user);
    },
  });
}

export function useSignUpWithEmail() {
  const gateway = useAuthGateway();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SignUpWithEmailInput) => gateway.signUpWithEmail(input),
    onSuccess: (user) => {
      queryClient.setQueryData(authQueryKeys.currentUser(), user);
    },
  });
}

export function useSignInWithOAuth() {
  const gateway = useAuthGateway();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (provider: OAuthProvider) => gateway.signInWithOAuth(provider),
    onSuccess: (user) => {
      queryClient.setQueryData(authQueryKeys.currentUser(), user);
    },
  });
}

export function useSignOut() {
  const gateway = useAuthGateway();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => gateway.signOut(),
    onSettled: () => {
      queryClient.clear();
    },
  });
}
