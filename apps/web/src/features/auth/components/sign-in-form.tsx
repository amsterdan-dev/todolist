import { useNavigate } from '@tanstack/react-router';
import { ArrowRight } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';

import { Button } from '../../../shared/components/ui/button';
import { Field, FieldError, FieldLabel } from '../../../shared/components/ui/field';
import { Input } from '../../../shared/components/ui/input';
import { useAppToast } from '../../../shared/components/ui/toast/index';
import { authClient } from '../../../shared/lib/auth-client';
import { extractFieldErrors, signInFormSchema } from './auth-schemas';

export function SignInForm() {
  const navigate = useNavigate();
  const toast = useAppToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = signInFormSchema.safeParse({ email, password });
    if (!parsed.success) {
      setErrors(extractFieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setIsSubmitting(true);

    const result = await authClient.signIn.email({
      email: parsed.data.email,
      password: parsed.data.password,
    });
    setIsSubmitting(false);

    if (result.error) {
      setErrors({ form: 'E-mail ou senha incorretos. Confira seus dados e tente novamente.' });
      return;
    }
    toast.success('Bem-vindo de volta!', 'Suas listas estão prontas.');
    await navigate({ to: '/lists' });
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4" noValidate>
      <Field>
        <FieldLabel htmlFor="signin-email">E-mail</FieldLabel>
        <Input
          id="signin-email"
          type="email"
          autoComplete="email"
          placeholder="voce@exemplo.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <FieldError message={errors.email} />
      </Field>

      <Field>
        <FieldLabel htmlFor="signin-password">Senha</FieldLabel>
        <Input
          id="signin-password"
          type="password"
          autoComplete="current-password"
          placeholder="Sua senha"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <FieldError message={errors.password} />
      </Field>

      <FieldError message={errors.form} />

      <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
        <span>{isSubmitting ? 'Entrando...' : 'Entrar'}</span>
        <ArrowRight className="size-4" />
      </Button>
    </form>
  );
}
