import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { UserSession } from '../types';
import { useToast } from '../components/ToastProvider';

interface AuthContextValue {
  token: string | null;
  user: UserSession | null;
  isSessionChecking: boolean;
  setSession: (token: string, user: UserSession) => void;
  clearSession: () => void;
  authHeaders: () => Record<string, string>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('kpc_token'));
  const [isSessionChecking, setIsSessionChecking] = useState(() => Boolean(localStorage.getItem('kpc_token')));
  const notify = useToast();
  const [user, setUser] = useState<UserSession | null>(() => {
    const raw = localStorage.getItem('kpc_user');
    if (!raw) return null;
    try {
      return JSON.parse(raw) as UserSession;
    } catch {
      localStorage.removeItem('kpc_user');
      localStorage.removeItem('kpc_token');
      return null;
    }
  });

  const setSession = (newToken: string, newUser: UserSession) => {
    localStorage.setItem('kpc_token', newToken);
    localStorage.setItem('kpc_user', JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
    setIsSessionChecking(false);
  };

  const clearSession = useCallback(() => {
    localStorage.removeItem('kpc_token');
    localStorage.removeItem('kpc_user');
    setToken(null);
    setUser(null);
    setIsSessionChecking(false);
  }, []);

  useEffect(() => {
    if (!token) {
      setIsSessionChecking(false);
      return undefined;
    }

    const sessionToken = token;
    const controller = new AbortController();
    let active = true;
    let checking = false;

    const validateSession = async () => {
      if (checking) return;
      checking = true;

      try {
        const response = await fetch('/api/auth/session', {
          headers: { Authorization: `Bearer ${sessionToken}` },
          signal: controller.signal,
        });

        if (!active) return;
        if (response.status === 401) {
          if (localStorage.getItem('kpc_token') === sessionToken) {
            clearSession();
            notify('error', 'Sesi login sudah berakhir. Silakan masuk kembali untuk melanjutkan.');
          }
        } else if (!response.ok) {
          notify('error', 'Sesi belum dapat diperiksa. Coba lagi saat koneksi kembali tersedia.');
        }
      } catch (error) {
        if (active && !(error instanceof DOMException && error.name === 'AbortError')) {
          notify('error', 'Sesi belum dapat diperiksa. Coba lagi saat koneksi kembali tersedia.');
        }
      } finally {
        checking = false;
        if (active) setIsSessionChecking(false);
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') void validateSession();
    };

    void validateSession();
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pageshow', handleVisibilityChange);
    window.addEventListener('focus', handleVisibilityChange);

    return () => {
      active = false;
      controller.abort();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pageshow', handleVisibilityChange);
      window.removeEventListener('focus', handleVisibilityChange);
    };
  }, [clearSession, notify, token]);

  const authHeaders = (): Record<string, string> =>
    token ? { Authorization: `Bearer ${token}` } : {};

  return (
    <AuthContext.Provider value={{ token, user, isSessionChecking, setSession, clearSession, authHeaders }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

