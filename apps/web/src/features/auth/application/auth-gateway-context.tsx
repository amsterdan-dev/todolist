import { createContext, useContext, type ReactNode } from 'react';
import type { AuthGateway } from '../domain/auth-gateway';

const AuthGatewayContext = createContext<AuthGateway | null>(null);

export interface AuthGatewayProviderProps {
  readonly gateway: AuthGateway;
  readonly children: ReactNode;
}

export function AuthGatewayProvider({ gateway, children }: AuthGatewayProviderProps) {
  return <AuthGatewayContext.Provider value={gateway}>{children}</AuthGatewayContext.Provider>;
}

export function useAuthGateway(): AuthGateway {
  const gateway = useContext(AuthGatewayContext);
  if (gateway === null) {
    throw new Error('useAuthGateway must be used inside AuthGatewayProvider');
  }
  return gateway;
}
