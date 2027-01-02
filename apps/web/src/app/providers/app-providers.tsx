import { domMax, LazyMotion, MotionConfig } from 'motion/react';
import type { ReactNode } from 'react';
import { AuthGatewayProvider } from '@/features/auth';
import { ListRepositoryProvider } from '@/features/lists';
import { AppToastProvider } from '@/shared/components/ui/toast';
import type { AppContainer } from '../container';

export interface AppProvidersProps {
  readonly container: AppContainer;
  readonly children: ReactNode;
}

export function AppProviders({ container, children }: AppProvidersProps) {
  return (
    <MotionConfig reducedMotion="user">
      <LazyMotion features={domMax}>
        <AppToastProvider>
          <AuthGatewayProvider gateway={container.authGateway}>
            <ListRepositoryProvider repository={container.listRepository}>
              {children}
            </ListRepositoryProvider>
          </AuthGatewayProvider>
        </AppToastProvider>
      </LazyMotion>
    </MotionConfig>
  );
}
