import type { QueryClient } from '@tanstack/react-query';
import type { AppContainer } from './container';

export interface RouterContext {
  readonly queryClient: QueryClient;
  readonly container: AppContainer;
}
