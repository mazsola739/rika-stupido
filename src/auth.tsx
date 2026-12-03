import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

// Placeholder auth: only keeps a display name in localStorage.
// Swap for the real backend once it exists.

type AuthState = {
  user: string | null;
  login: (name: string) => void;
  logout: () => void;
};

const AuthContext = createContext<AuthState | null>(null);
const KEY = 'stupido.user';

function readUser(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<string | null>(readUser);

  const login = useCallback((name: string) => {
    setUser(name);
    try { localStorage.setItem(KEY, name); } catch { /* ignore */ }
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    try { localStorage.removeItem(KEY); } catch { /* ignore */ }
  }, []);

  const value = useMemo(() => ({ user, login, logout }), [user, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
