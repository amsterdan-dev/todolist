import { useNavigate } from '@tanstack/react-router';
import { Sparkles } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';

import { Button } from '../../../shared/components/ui/button';
import { Field, FieldError, FieldLabel } from '../../../shared/components/ui/field';
import { Input } from '../../../shared/components/ui/input';
import { useAppToast } from '../../../shared/components/ui/toast/index';
import { authClient } from '../../../shared/lib/auth-client';
import { extractFieldErrors, signUpFormSchema } from './auth-schemas';

export function SignUpForm() {
  const navigate = useNavigate();
  const toast = useAppToast();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = signUpFormSchema.safeParse({ name, email, password });
    if (!parsed.success) {
      setErrors(extractFieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setIsSubmitting(true);

    const result = await authClient.signUp.email({
      name: parsed.data.name,
      email: parsed.data.email,
      password: parsed.data.password,
    });
    setIsSubmitting(false);

    if (result.error) {
      setErrors({
        form: 'Não foi possível criar sua conta. Verifique se este e-mail já está em uso.',
      });
      return;
    }
    toast.success('Conta criada com sucesso!', 'Comece montando sua primeira lista.');
    await navigate({ to: '/lists' });
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4" noValidate>
      <Field>
        <FieldLabel htmlFor="signup-name">Nome</FieldLabel>
        <Input
          id="signup-name"
          type="text"
          autoComplete="name"
          placeholder="Como prefere ser chamado"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <FieldError message={errors.name} />
      </Field>

      <Field>
        <FieldLabel htmlFor="signup-email">E-mail</FieldLabel>
        <Input
          id="signup-email"
          type="email"
          autoComplete="email"
          placeholder="voce@exemplo.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <FieldError message={errors.email} />
      </Field>

      <Field>
        <FieldLabel htmlFor="signup-password">Senha</FieldLabel>
        <Input
          id="signup-password"
          type="password"
          autoComplete="new-password"
          placeholder="Mínimo de 8 caracteres"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <FieldError message={errors.password} />
      </Field>

      <FieldError message={errors.form} />

      <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
        <Sparkles className="size-4" />
        <span>{isSubmitting ? 'Criando conta...' : 'Criar conta gratuita'}</span>
      </Button>
    </form>
  );
}
