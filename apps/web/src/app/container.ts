import type { AuthGateway } from '@/features/auth';
import {
  createFirebaseAuthGateway,
  createFirebaseAuthSdk,
  createHttpSessionApi,
  type FirebaseClientConfig,
} from '@/features/auth/infra';
import type { ListRepository } from '@/features/lists';
import { createHttpListRepository } from '@/features/lists/infra';

export interface AppContainer {
  readonly authGateway: AuthGateway;
  readonly listRepository: ListRepository;
}

export function createAppContainer(
  getFirebaseConfig: () => Promise<FirebaseClientConfig>,
): AppContainer {
  const sdk = createFirebaseAuthSdk(getFirebaseConfig);
  const sessionApi = createHttpSessionApi();
  return {
    authGateway: createFirebaseAuthGateway({ sdk, sessionApi }),
    listRepository: createHttpListRepository(),
  };
}
