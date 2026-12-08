import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  fetchCurrentUser,
  loginAccount,
  registerAccount,
  type AuthUser,
  type UserRole,
} from "../api/auth";
import { getAccessToken, setAccessToken } from "../api/client";

interface AuthContextValue {
  readonly user: AuthUser | null;
  readonly token: string | null;
  readonly ready: boolean;
  readonly login: (email: string, password: string) => Promise<void>;
  readonly register: (input: {
    email: string;
    password: string;
    displayName: string;
    role: UserRole;
  }) => Promise<void>;
  readonly logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(() => getAccessToken());
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const existing = getAccessToken();
    if (!existing) {
      setReady(true);
      return;
    }
    void fetchCurrentUser(existing)
      .then((current) => {
        if (!cancelled) {
          setUser(current);
          setToken(existing);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAccessToken(null);
          setUser(null);
          setToken(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setReady(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const applySession = useCallback((nextToken: string, nextUser: AuthUser) => {
    setAccessToken(nextToken);
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const session = await loginAccount({ email, password });
      applySession(session.token, session.user);
    },
    [applySession],
  );

  const register = useCallback(
    async (input: {
      email: string;
      password: string;
      displayName: string;
      role: UserRole;
    }) => {
      const session = await registerAccount(input);
      applySession(session.token, session.user);
    },
    [applySession],
  );

  const logout = useCallback(() => {
    setAccessToken(null);
    setToken(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, token, ready, login, register, logout }),
    [user, token, ready, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
