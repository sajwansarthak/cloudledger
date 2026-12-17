import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { onUnauthorized } from '../api/client.js';
import { authApi } from '../api/endpoints.js';
import { AuthContext } from './auth.js';

/**
 * Holds the signed-in user. On load it asks the API who is signed in (the session
 * itself is an httpOnly cookie that JavaScript cannot read). If any later request
 * returns 401, the session has expired: the user is cleared, which sends them to
 * the login page, and cached data from the old session is dropped.
 */
export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    let active = true;
    authApi
      .me()
      .then(({ user }) => active && setUser(user))
      .catch(() => active && setUser(null))
      .finally(() => active && setStatus('ready'));
    return () => {
      active = false;
    };
  }, []);

  useEffect(
    () =>
      onUnauthorized((path) => {
        // A failed login is a 401 too; that is a form error, not an expired session.
        if (path.startsWith('/auth/')) return;
        setUser(null);
        queryClient.clear();
      }),
    [queryClient],
  );

  const login = useCallback(async (credentials) => {
    const { user } = await authApi.login(credentials);
    setUser(user);
  }, []);

  const register = useCallback(async (details) => {
    const { user } = await authApi.register(details);
    setUser(user);
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setUser(null);
      queryClient.clear();
    }
  }, [queryClient]);

  const value = useMemo(
    () => ({ user, status, login, register, logout }),
    [user, status, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
