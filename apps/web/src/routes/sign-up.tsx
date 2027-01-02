import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { resolveAppErrorMessage } from '@/app/error-catalog';
import { AuthPage, parseSafeRedirectPath, type AuthTabMode } from '@/features/auth';

export const Route = createFileRoute('/sign-up')({
  validateSearch: (search: Record<string, unknown>): { redirect?: string } =>
    typeof search.redirect === 'string' ? { redirect: search.redirect } : {},
  component: SignUpRoute,
});

function SignUpRoute() {
  const navigate = useNavigate();
  const { redirect } = Route.useSearch();
  const targetPath = parseSafeRedirectPath(redirect);

  function handleModeChange(nextMode: AuthTabMode) {
    if (nextMode === 'sign-in') {
      void navigate({ to: '/sign-in', search: redirect ? { redirect } : {} });
    }
  }

  return (
    <AuthPage
      mode="sign-up"
      onModeChange={handleModeChange}
      onAuthenticated={() => {
        void navigate({ to: targetPath });
      }}
      resolveError={resolveAppErrorMessage}
    />
  );
}
