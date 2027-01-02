import { useState, type FormEvent } from 'react';
import { Button } from '@/shared/components/ui/button';
import { Field, FieldControl, FieldError, FieldLabel } from '@/shared/components/ui/field';
import { useSignUpWithEmail } from '../application/use-auth-actions';
import { validateDisplayName, validateEmail, validatePassword } from '../domain/auth-validation';

export interface SignUpFormProps {
  readonly resolveError: (error: unknown) => string;
  readonly onSuccess: () => void;
}

function validateSignUpFields(name: string, email: string, password: string): string | null {
  if (!validateDisplayName(name)) {
    return 'O nome deve ter entre 1 e 80 caracteres.';
  }
  if (!validateEmail(email)) {
    return 'Informe um endereço de e-mail válido.';
  }
  if (!validatePassword(password)) {
    return 'A senha deve ter entre 8 e 128 caracteres.';
  }
  return null;
}

export function SignUpForm({ resolveError, onSuccess }: SignUpFormProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const signUp = useSignUpWithEmail();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fieldProblem = validateSignUpFields(name, email, password);
    if (fieldProblem !== null) {
      setValidationError(fieldProblem);
      return;
    }
    setValidationError(null);
    try {
      await signUp.mutateAsync({ name, email, password });
      onSuccess();
    } catch {
      // Displayed cleanly via signUp.error
    }
  }

  const feedbackError = validationError ?? (signUp.error ? resolveError(signUp.error) : null);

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

      <Field name="name">
        <FieldLabel htmlFor="sign-up-name">Nome</FieldLabel>
        <FieldControl
          id="sign-up-name"
          type="text"
          autoComplete="name"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Seu nome"
        />
        <FieldError />
      </Field>

      <Field name="email">
        <FieldLabel htmlFor="sign-up-email">E-mail</FieldLabel>
        <FieldControl
          id="sign-up-email"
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
        <FieldLabel htmlFor="sign-up-password">Senha</FieldLabel>
        <FieldControl
          id="sign-up-password"
          type="password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Mínimo 8 caracteres"
        />
        <FieldError />
      </Field>

      <Button type="submit" disabled={signUp.isPending} className="w-full">
        {signUp.isPending ? 'Criando conta...' : 'Criar conta'}
      </Button>
    </form>
  );
}
