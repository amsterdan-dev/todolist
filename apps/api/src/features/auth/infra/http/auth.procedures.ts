import { getEnabledProviders } from '../../../../shared/infra/auth/better-auth';
import type { ApiEnv } from '../../../../shared/infra/config/env';
import { publicOs } from '../../../../shared/infra/http/orpc-base';

export function createAuthProcedures(env: ApiEnv) {
  return publicOs.auth.router({
    getEnabledProviders: publicOs.auth.getEnabledProviders.handler(() => getEnabledProviders(env)),
  });
}
