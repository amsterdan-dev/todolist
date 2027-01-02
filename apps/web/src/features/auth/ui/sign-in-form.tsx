import { useState, type FormEvent } from 'react';
import { Button } from '@/shared/components/ui/button';
import { Field, FieldControl, FieldError, FieldLabel } from '@/shared/components/ui/field';
import { useSignInWithEmail } from '../application/use-auth-actions';
import { validateEmail, validatePassword } from '../domain/auth-validation';

export interface SignInFormProps {
  readonly resolveError: (error: unknown) => string;
  readonly onSuccess: () => void;
}

export function SignInForm({ resolveError, onSuccess }: SignInFormProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const signIn = useSignInWithEmail();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validateEmail(email)) {
      setValidationError('Informe um endereço de e-mail válido.');
      return;
    }
    if (!validatePassword(password)) {
      setValidationError('A senha deve ter entre 8 e 128 caracteres.');
      return;
    }
    setValidationError(null);
    try {
      await signIn.mutateAsync({ email, password });
      onSuccess();
    } catch {
      // Displayed cleanly via signIn.error
    }
  }

  const feedbackError = validationError ?? (signIn.error ? resolveError(signIn.error) : null);

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4" noValidate>
      {feedbackError && (
        <div
          role="alert"
          className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-900 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-100"
        >
          {feedbackError}
        </div>
      )}

      <Field name="email">
        <FieldLabel htmlFor="sign-in-email">E-mail</FieldLabel>
        <FieldControl
          id="sign-in-email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="voce@exemplo.com"
        />
        <FieldError />
      </Field>

      <Field name="password">
        <FieldLabel htmlFor="sign-in-password">Senha</FieldLabel>
        <FieldControl
          id="sign-in-password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
        />
        <FieldError />
      </Field>

      <Button type="submit" disabled={signIn.isPending} className="w-full">
        {signIn.isPending ? 'Entrando...' : 'Entrar'}
      </Button>
    </form>
  );
}
