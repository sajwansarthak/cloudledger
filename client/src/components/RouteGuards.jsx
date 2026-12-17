import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '../context/auth.js';
import { LoadingState } from './ui.jsx';

/** Pages that need a session. Remembers where the user was going so login can return there. */
export function RequireAuth() {
  const { user, status } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <LoadingState label="Loading your workspace" />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

/** Login and sign-up: once signed in, continue to where the user was originally going. */
export function GuestOnly() {
  const { user, status } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <LoadingState />;
  if (user) return <Navigate to={location.state?.from ?? '/'} replace />;
  return <Outlet />;
}
