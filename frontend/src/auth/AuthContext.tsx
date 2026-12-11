import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useApi } from '../api/ApiContext';
import type { User } from '../api/types';
import { SESSION_EXPIRED_EVENT, clearSession, loadSession, saveSession } from './session';

interface AuthContextValue {
  user: User | null;
  isAdmin: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** Holds the logged-in user and keeps it in sync with localStorage. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const api = useApi();
  const [user, setUser] = useState<User | null>(() => loadSession()?.user ?? null);

  const logout = useCallback(() => {
    clearSession();
    setUser(null);
  }, []);

  // The API client fires this when a request with our token gets a 401.
  useEffect(() => {
    window.addEventListener(SESSION_EXPIRED_EVENT, logout);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, logout);
  }, [logout]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAdmin: user?.role === 'admin',
      login: async (email, password) => {
        const session = await api.login({ email, password });
        saveSession(session);
        setUser(session.user);
      },
      register: async (name, email, password) => {
        const session = await api.register({ name, email, password });
        saveSession(session);
        setUser(session.user);
      },
      logout,
    }),
    [api, user, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth must be used inside <AuthProvider>');
  return auth;
}
