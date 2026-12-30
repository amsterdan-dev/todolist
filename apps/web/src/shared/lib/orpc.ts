import { createORPCClient } from '@orpc/client';
import { RPCLink } from '@orpc/client/fetch';
import type { ContractRouterClient } from '@orpc/contract';
import { createTanstackQueryUtils } from '@orpc/tanstack-query';
import type { AppContract } from '@todolist/contracts';

function resolveRpcUrl(): string {
  if (typeof window !== 'undefined') {
    return `${window.location.origin}/rpc`;
  }
  const internalBase = process.env.API_INTERNAL_URL ?? 'http://api:3001';
  return `${internalBase.replace(/\/$/, '')}/rpc`;
}

const link = new RPCLink({
  url: resolveRpcUrl,
  fetch: (input, init) => fetch(input, { ...init, credentials: 'include' }),
});

export const orpcClient: ContractRouterClient<AppContract> = createORPCClient(link);
export const orpc = createTanstackQueryUtils(orpcClient);
