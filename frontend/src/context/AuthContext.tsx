import { createContext, ReactNode, useContext, useState } from 'react';
import { UserSession } from '../types';

interface AuthContextValue {
  token: string | null;
  user: UserSession | null;
  setSession: (token: string, user: UserSession) => void;
  clearSession: () => void;
  authHeaders: () => Record<string, string>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('kpc_token'));
  const [user, setUser] = useState<UserSession | null>(() => {
    const raw = localStorage.getItem('kpc_user');
    return raw ? (JSON.parse(raw) as UserSession) : null;
  });

  const setSession = (newToken: string, newUser: UserSession) => {
    localStorage.setItem('kpc_token', newToken);
    localStorage.setItem('kpc_user', JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
  };

  const clearSession = () => {
    localStorage.removeItem('kpc_token');
    localStorage.removeItem('kpc_user');
    setToken(null);
    setUser(null);
  };

  const authHeaders = (): Record<string, string> =>
    token ? { Authorization: `Bearer ${token}` } : {};

  return (
    <AuthContext.Provider value={{ token, user, setSession, clearSession, authHeaders }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

