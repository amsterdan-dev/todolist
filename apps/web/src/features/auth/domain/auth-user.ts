import type { UserId } from '@/shared/kernel';

export type OAuthProvider = 'google' | 'github';

export interface AuthUser {
  readonly id: UserId;
  readonly name: string;
  readonly email: string;
}
