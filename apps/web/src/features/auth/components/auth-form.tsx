import { Link, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import type { FormEvent } from 'react';

import { authClient } from '../../../shared/lib/auth-client';

export interface AuthFormProps {
  mode: 'sign-in' | 'sign-up';
}

export function AuthForm({ mode }: AuthFormProps) {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);
    try {
      const response =
        mode === 'sign-up'
          ? await authClient.signUp.email({ name, email, password })
          : await authClient.signIn.email({ email, password });
      if (response.error) {
        setErrorMessage(response.error.message ?? 'Não foi possível autenticar.');
        return;
      }
      await navigate({ to: '/lists' });
    } finally {
      setSubmitting(false);
    }
  }

  const isSignUp = mode === 'sign-up';
  return (
    <main>
      <h1>{isSignUp ? 'Criar conta' : 'Entrar'}</h1>
      <nav>
        <Link to="/sign-in">Entrar</Link> | <Link to="/sign-up">Criar conta</Link>
      </nav>
      <form onSubmit={handleSubmit}>
        {isSignUp ? (
          <label>
            Nome
            <input value={name} onChange={(event) => setName(event.target.value)} required />
          </label>
        ) : null}
        <label>
          E-mail
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </label>
        <label>
          Senha
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            minLength={8}
            required
          />
        </label>
        {errorMessage ? <p role="alert">{errorMessage}</p> : null}
        <button type="submit" disabled={submitting}>
          {isSignUp ? 'Criar conta' : 'Entrar'}
        </button>
      </form>
    </main>
  );
}
