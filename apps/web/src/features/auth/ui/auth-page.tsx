import { useEffect } from 'react';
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
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-4 py-12">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <header className="mb-6 text-center">
          <p className="text-xs font-bold tracking-widest text-indigo-600 uppercase dark:text-indigo-400">
            TodoList
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-950 dark:text-slate-50">
            {mode === 'sign-in' ? 'Bem-vindo de volta' : 'Crie sua conta'}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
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
      </section>
    </main>
  );
}
