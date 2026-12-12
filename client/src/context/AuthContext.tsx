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
  type AuthPermissions,
  type AuthUser,
  type UserRole,
} from "../api/auth";
import { getAccessToken, setAccessToken } from "../api/client";
import { permissionsFor } from "../lib/roles";

interface AuthContextValue {
  readonly user: AuthUser | null;
  readonly token: string | null;
  readonly permissions: AuthPermissions;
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
  const [permissions, setPermissions] = useState<AuthPermissions>(() => permissionsFor(null));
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
          setUser(current.user);
          setPermissions(current.permissions ?? permissionsFor(current.user.role));
          setToken(existing);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAccessToken(null);
          setUser(null);
          setPermissions(permissionsFor(null));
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

  const applySession = useCallback(
    (nextToken: string, nextUser: AuthUser, nextPermissions?: AuthPermissions) => {
      setAccessToken(nextToken);
      setToken(nextToken);
      setUser(nextUser);
      setPermissions(nextPermissions ?? permissionsFor(nextUser.role));
    },
    [],
  );

  const login = useCallback(
    async (email: string, password: string) => {
      const session = await loginAccount({ email, password });
      applySession(session.token, session.user, session.permissions);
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
      applySession(session.token, session.user, session.permissions);
    },
    [applySession],
  );

  const logout = useCallback(() => {
    setAccessToken(null);
    setToken(null);
    setUser(null);
    setPermissions(permissionsFor(null));
  }, []);

  const value = useMemo(
    () => ({ user, token, permissions, ready, login, register, logout }),
    [user, token, permissions, ready, login, register, logout],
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
