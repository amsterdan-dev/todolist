import { Link, useNavigate } from '@tanstack/react-router';
import { AlertCircle } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect } from 'react';

import { BrandLogo } from '../../../shared/components/layout/brand-logo';
import { ThemeToggle } from '../../../shared/components/layout/theme-toggle';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../../shared/components/ui/tabs';
import { authClient } from '../../../shared/lib/auth-client';
import { getOAuthErrorMessage } from '../../../shared/lib/error-messages';
import { AuthArtwork } from './auth-artwork';
import { OAuthButtons } from './oauth-buttons';
import { SignInForm } from './sign-in-form';
import { SignUpForm } from './sign-up-form';

export interface AuthPageProps {
  initialTab: 'sign-in' | 'sign-up';
  oauthError?: string;
}

export function AuthPage({ initialTab, oauthError }: AuthPageProps) {
  const navigate = useNavigate();
  const session = authClient.useSession();
  const oauthErrorMessage = getOAuthErrorMessage(oauthError);

  useEffect(() => {
    if (session.data) {
      void navigate({ to: '/lists' });
    }
  }, [navigate, session.data]);

  function handleTabChange(nextValue: unknown) {
    if (nextValue === 'sign-in' || nextValue === 'sign-up') {
      void navigate({ to: nextValue === 'sign-in' ? '/sign-in' : '/sign-up', replace: true });
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link to="/" className="rounded-xl">
          <BrandLogo />
        </Link>
        <ThemeToggle />
      </header>

      <main className="mx-auto grid max-w-6xl items-stretch gap-8 px-4 py-6 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:py-10">
        <AuthArtwork />

        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col justify-center rounded-3xl border border-border bg-surface p-6 shadow-lg sm:p-8"
        >
          <div className="mb-6">
            <h1 className="font-display text-2xl font-extrabold text-foreground sm:text-3xl">
              {initialTab === 'sign-in' ? 'Entre na sua conta' : 'Crie sua conta grátis'}
            </h1>
            <p className="mt-1.5 text-sm text-muted-foreground">
              {initialTab === 'sign-in'
                ? 'Continue organizando suas listas onde parou.'
                : 'Leva menos de um minuto para começar.'}
            </p>
          </div>

          {oauthErrorMessage ? (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-xl border border-destructive/40 bg-destructive/10 p-3.5 text-sm font-medium text-destructive"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span>{oauthErrorMessage}</span>
            </div>
          ) : null}

          <Tabs value={initialTab} onValueChange={handleTabChange}>
            <TabsList>
              <TabsTrigger value="sign-in">Entrar</TabsTrigger>
              <TabsTrigger value="sign-up">Criar conta</TabsTrigger>
            </TabsList>

            <TabsContent value="sign-in" className="pt-2">
              <SignInForm />
            </TabsContent>

            <TabsContent value="sign-up" className="pt-2">
              <SignUpForm />
            </TabsContent>
          </Tabs>

          <div className="mt-6">
            <OAuthButtons />
          </div>
        </motion.section>
      </main>
    </div>
  );
}
