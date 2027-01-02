import { createContext, useContext, type ReactNode } from 'react';
import { domMax, LazyMotion, MotionConfig } from 'motion/react';
import { AuthGatewayProvider } from '@/features/auth';
import { ListRepositoryProvider } from '@/features/lists';
import { AppToastProvider } from '@/shared/components/ui/toast';
import { TimezoneProvider } from '@/shared/lib/timezone-context';
import type { AppContainer } from '../container';

export interface AppRuntimeMeta {
  readonly appEnv: 'development' | 'staging' | 'production';
  readonly theme: 'light' | 'dark' | 'system';
  readonly tz: string | null;
}

const DEFAULT_RUNTIME_META: AppRuntimeMeta = {
  appEnv: 'development',
  theme: 'system',
  tz: null,
};

const RuntimeMetaContext = createContext<AppRuntimeMeta>(DEFAULT_RUNTIME_META);

export function useRuntimeMeta(): AppRuntimeMeta {
  return useContext(RuntimeMetaContext);
}

export interface AppProvidersProps {
  readonly container: AppContainer;
  readonly runtime?: AppRuntimeMeta;
  readonly children: ReactNode;
}

export function AppProviders({
  container,
  runtime = DEFAULT_RUNTIME_META,
  children,
}: AppProvidersProps) {
  return (
    <RuntimeMetaContext.Provider value={runtime}>
      <TimezoneProvider initialTimezone={runtime.tz}>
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
      </TimezoneProvider>
    </RuntimeMetaContext.Provider>
  );
}
