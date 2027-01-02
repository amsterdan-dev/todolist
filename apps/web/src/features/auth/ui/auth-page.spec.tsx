import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vite-plus/test';
import { axe } from 'vitest-axe';
import { createDomainError, parseUserId } from '@/shared/kernel';
import { renderWithProviders } from '@/test/render-with-providers';
import { AuthGatewayProvider } from '../application/auth-gateway-context';
import type { AuthGateway } from '../domain/auth-gateway';
import { AuthPage } from './auth-page';

const sampleUser = {
  id: parseUserId('uid-ui')!,
  name: 'Ada Lovelace',
  email: 'ada@example.com',
};

function makeGateway(overrides: Partial<AuthGateway> = {}): AuthGateway {
  return {
    getCurrentUser: vi.fn(async () => sampleUser),
    signInWithEmail: vi.fn(async () => sampleUser),
    signUpWithEmail: vi.fn(async () => sampleUser),
    signInWithOAuth: vi.fn(async () => sampleUser),
    signOut: vi.fn(async () => {}),
    preloadClient: vi.fn(async () => {}),
    ...overrides,
  };
}

describe('AuthPage UI & accessibility', () => {
  it('validates sign-in fields, submits credentials, switches tabs, and passes axe checks', async () => {
    const user = userEvent.setup();
    const gateway = makeGateway();
    const onModeChange = vi.fn();
    const onAuthenticated = vi.fn();

    const { container } = renderWithProviders(
      <AuthGatewayProvider gateway={gateway}>
        <AuthPage
          mode="sign-in"
          onModeChange={onModeChange}
          onAuthenticated={onAuthenticated}
          resolveError={() => 'Credenciais inválidas.'}
        />
      </AuthGatewayProvider>,
    );

    expect(gateway.preloadClient).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('heading', { name: 'Bem-vindo de volta' })).toBeInTheDocument();
    expect(screen.getByText('Entre para acessar suas listas e tarefas.')).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    // Invalid email blocked client-side
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Informe um endereço de e-mail válido.');

    // Short password blocked client-side
    await user.type(screen.getByLabelText('E-mail'), 'ada@example.com');
    await user.type(screen.getByLabelText('Senha'), 'short');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'A senha deve ter entre 8 e 128 caracteres.',
    );

    // Valid submit succeeds
    await user.clear(screen.getByLabelText('Senha'));
    await user.type(screen.getByLabelText('Senha'), 'StrongPass123!');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    await waitFor(() => expect(onAuthenticated).toHaveBeenCalledTimes(1));

    // Switch tab to sign-up
    await user.click(screen.getByRole('tab', { name: 'Criar conta' }));
    expect(onModeChange).toHaveBeenCalledWith('sign-up');
  });

  it('validates sign-up fields, surfaces gateway errors cleanly, and passes axe checks', async () => {
    const user = userEvent.setup();
    const gateway = makeGateway({
      signUpWithEmail: vi.fn(async () => {
        throw createDomainError({ kind: 'invalid_input', code: 'EMAIL_ALREADY_IN_USE' });
      }),
    });
    const onAuthenticated = vi.fn();

    const onModeChange = vi.fn();

    const { container } = renderWithProviders(
      <AuthGatewayProvider gateway={gateway}>
        <AuthPage
          mode="sign-up"
          onModeChange={onModeChange}
          onAuthenticated={onAuthenticated}
          resolveError={() => 'Já existe uma conta com este e-mail.'}
        />
      </AuthGatewayProvider>,
    );

    expect(screen.getByRole('heading', { name: 'Crie sua conta' })).toBeInTheDocument();
    expect(screen.getByText('Comece a organizar suas listas em segundos.')).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await user.click(screen.getByRole('button', { name: 'Criar conta' }));
    expect(screen.getByRole('alert')).toHaveTextContent('O nome deve ter entre 1 e 80 caracteres.');

    await user.type(screen.getByLabelText('Nome'), 'Ada Lovelace');
    await user.click(screen.getByRole('button', { name: 'Criar conta' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Informe um endereço de e-mail válido.');

    await user.type(screen.getByLabelText('E-mail'), 'ada@example.com');
    await user.type(screen.getByLabelText('Senha'), '123');
    await user.click(screen.getByRole('button', { name: 'Criar conta' }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'A senha deve ter entre 8 e 128 caracteres.',
    );

    await user.clear(screen.getByLabelText('Senha'));
    await user.type(screen.getByLabelText('Senha'), 'StrongPass123!');
    await user.click(screen.getByRole('button', { name: 'Criar conta' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('Já existe uma conta com este e-mail.'),
    );
    expect(onAuthenticated).not.toHaveBeenCalled();

    await user.click(screen.getByRole('tab', { name: 'Entrar' }));
    expect(onModeChange).toHaveBeenCalledWith('sign-in');
  });

  it('surfaces sign-in gateway error cleanly without invoking onAuthenticated', async () => {
    const user = userEvent.setup();
    const gateway = makeGateway({
      signInWithEmail: vi.fn(async () => {
        throw createDomainError({ kind: 'unauthenticated', code: 'INVALID_CREDENTIALS' });
      }),
    });
    const onAuthenticated = vi.fn();

    renderWithProviders(
      <AuthGatewayProvider gateway={gateway}>
        <AuthPage
          mode="sign-in"
          onModeChange={vi.fn()}
          onAuthenticated={onAuthenticated}
          resolveError={() => 'E-mail ou senha incorretos.'}
        />
      </AuthGatewayProvider>,
    );

    await user.type(screen.getByLabelText('E-mail'), 'ada@example.com');
    await user.type(screen.getByLabelText('Senha'), 'WrongPass123!');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('E-mail ou senha incorretos.'),
    );
    expect(onAuthenticated).not.toHaveBeenCalled();
  });

  it('triggers Google and GitHub OAuth sign-in and displays mapped OAuth errors', async () => {
    const user = userEvent.setup();
    const gateway = makeGateway({
      signInWithOAuth: vi
        .fn()
        .mockResolvedValueOnce(sampleUser)
        .mockRejectedValueOnce(
          createDomainError({ kind: 'forbidden', code: 'EMAIL_NOT_VERIFIED' }),
        ),
    });
    const onAuthenticated = vi.fn();

    renderWithProviders(
      <AuthGatewayProvider gateway={gateway}>
        <AuthPage
          mode="sign-in"
          onModeChange={vi.fn()}
          onAuthenticated={onAuthenticated}
          resolveError={() => 'Verifique seu e-mail antes de entrar.'}
        />
      </AuthGatewayProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Continuar com Google' }));
    await waitFor(() => expect(onAuthenticated).toHaveBeenCalledTimes(1));
    expect(gateway.signInWithOAuth).toHaveBeenCalledWith('google');

    await user.click(screen.getByRole('button', { name: 'Continuar com GitHub' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('Verifique seu e-mail antes de entrar.'),
    );
    expect(gateway.signInWithOAuth).toHaveBeenCalledWith('github');
    expect(onAuthenticated).toHaveBeenCalledTimes(1);
  });
});
