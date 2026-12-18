import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '@/hooks/useAuth';

export function PageSpinner({ label = 'Loading…' }) {
  return (
    <div role="status" className="flex flex-1 items-center justify-center py-24 text-sm text-muted">
      <span
        className="mr-3 inline-block size-5 animate-spin rounded-full border-2 border-line border-t-amber"
        aria-hidden="true"
      />
      {label}
    </div>
  );
}

// Logged-out visitors are sent to Log in, then back to the page (pages doc).
export function RequireAuth({ children }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  if (isLoading) return <PageSpinner />;
  if (!user) {
    const next = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />;
  }
  return children ?? <Outlet />;
}
