import { createIsomorphicFn } from '@tanstack/react-start';
import { appendResponseHeader, getRequest } from '@tanstack/react-start/server';
import { executeSsrApiFetch, getDefaultSsrApiFetchDeps } from '@/shared/server/ssr-api-fetch';
import { toApiProblemError } from './api-error-mapper';
import { createClient, type Client } from './gen/client';

const SSR_PLACEHOLDER_ORIGIN = 'http://internal.local';

export interface ApiFetchOptions {
  readonly input: string | URL | Request;
  readonly init?: RequestInit;
}

export interface ApiResultShape<TData, TError> {
  readonly data?: TData;
  readonly error?: TError;
  readonly response?: Response;
}

export function resolveApiBaseUrl(isServer: boolean): string {
  return isServer ? SSR_PLACEHOLDER_ORIGIN : '';
}

export function createBrowserFetch(baseFetch: typeof fetch = fetch): typeof fetch {
  return (input, init) =>
    baseFetch(input, {
      ...init,
      credentials: 'same-origin',
    });
}

export function runBrowserApiFetch(opts: ApiFetchOptions): Promise<Response> {
  return createBrowserFetch()(opts.input, opts.init);
}

export function runServerApiFetch(opts: ApiFetchOptions): Promise<Response> {
  return executeSsrApiFetch(
    opts.input,
    opts.init,
    {
      request: getRequest(),
      appendSetCookie: (cookie) => {
        appendResponseHeader('set-cookie', cookie);
      },
    },
    getDefaultSsrApiFetchDeps(),
  );
}

export const isomorphicApiFetch = createIsomorphicFn()
  .client(runBrowserApiFetch)
  .server(runServerApiFetch);

export function createStatelessApiClient(customFetch?: typeof fetch): Client {
  const fetchImpl: typeof fetch =
    customFetch ?? ((input, init) => isomorphicApiFetch({ input, init }));
  return createClient({
    baseUrl: resolveApiBaseUrl(typeof window === 'undefined'),
    fetch: fetchImpl,
  });
}

export const apiClient: Client = createStatelessApiClient();

export function unwrapApiResult<TData, TError>(result: ApiResultShape<TData, TError>): TData {
  const status = result.response?.status ?? 500;
  const retryAfter = result.response?.headers.get('retry-after');
  if (result.error !== undefined) {
    throw toApiProblemError(result.error, status, retryAfter);
  }
  if (result.response && !result.response.ok) {
    throw toApiProblemError(undefined, status, retryAfter);
  }
  return result.data as TData;
}
