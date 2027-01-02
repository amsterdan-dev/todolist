import { useEffect } from 'react';
import * as m from 'motion/react-m';
import { BrandMark } from '@/shared/components/layout/brand-mark';
import { Tabs, TabsList, TabsPanel, TabsTab } from '@/shared/components/ui/tabs';
import { useAuthGateway } from '../application/auth-gateway-context';
import { OAuthButtons } from './oauth-buttons';
import { SignInForm } from './sign-in-form';
import { SignUpForm } from './sign-up-form';

export type AuthTabMode = 'sign-in' | 'sign-up';

export interface AuthPageProps {
  readonly mode: AuthTabMode;
  readonly onModeChange: (nextMode: AuthTabMode) => void;
  readonly onAuthenticated: () => void;
  readonly resolveError: (error: unknown) => string;
}

export function AuthPage({ mode, onModeChange, onAuthenticated, resolveError }: AuthPageProps) {
  const gateway = useAuthGateway();

  useEffect(() => {
    void gateway.preloadClient().catch(() => {});
  }, [gateway]);

  function handleTabChange(value: string) {
    if (value === 'sign-in' || value === 'sign-up') {
      onModeChange(value);
    }
  }

  return (
    <main className="studio-grid-bg mx-auto flex min-h-screen w-full flex-col items-center justify-center px-4 py-12">
      <m.section
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="surface-card w-full max-w-md rounded-3xl border p-7 sm:p-8"
      >
        <header className="mb-6 flex flex-col items-center text-center">
          <BrandMark className="size-11" />
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[var(--ink)]">
            {mode === 'sign-in' ? 'Bem-vindo de volta' : 'Crie sua conta'}
          </h1>
          <p className="mt-1.5 text-sm text-[var(--ink-muted)]">
            {mode === 'sign-in'
              ? 'Entre para acessar suas listas e tarefas.'
              : 'Comece a organizar suas listas em segundos.'}
          </p>
        </header>

        <Tabs value={mode} onValueChange={handleTabChange}>
          <TabsList aria-label="Modo de autenticação">
            <TabsTab value="sign-in">Entrar</TabsTab>
            <TabsTab value="sign-up">Criar conta</TabsTab>
          </TabsList>

          <TabsPanel value="sign-in">
            <SignInForm resolveError={resolveError} onSuccess={onAuthenticated} />
          </TabsPanel>

          <TabsPanel value="sign-up">
            <SignUpForm resolveError={resolveError} onSuccess={onAuthenticated} />
          </TabsPanel>
        </Tabs>

        <OAuthButtons resolveError={resolveError} onSuccess={onAuthenticated} />
      </m.section>
    </main>
  );
}
