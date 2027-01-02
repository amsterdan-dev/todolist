import { createFileRoute, Outlet, redirect, useNavigate, useRouter } from '@tanstack/react-router';
import { AuthenticatedShell, ServiceUnavailableFallback } from '@/app/layout/authenticated-shell';
import { currentUserQueryOptions, parseSafeRedirectPath } from '@/features/auth';
import { isDomainError } from '@/shared/kernel';

export const Route = createFileRoute('/_authenticated')({
  beforeLoad: async ({ context, location }) => {
    try {
      const user = await context.queryClient.ensureQueryData(
        currentUserQueryOptions(context.container.authGateway),
      );
      return { user };
    } catch (error) {
      if (isDomainError(error) && error.kind === 'unauthenticated') {
        throw redirect({
          to: '/sign-in',
          search: { redirect: parseSafeRedirectPath(location.href) },
        });
      }
      throw error;
    }
  },
  errorComponent: AuthenticatedErrorBoundary,
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  const { user } = Route.useRouteContext();
  const navigate = useNavigate();

  return (
    <AuthenticatedShell
      user={user}
      onSignedOut={() => {
        void navigate({ to: '/sign-in' });
      }}
    >
      <Outlet />
    </AuthenticatedShell>
  );
}

function AuthenticatedErrorBoundary() {
  const router = useRouter();
  return <ServiceUnavailableFallback onRetry={() => void router.invalidate()} />;
}
