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
  AuthApiError,
  fetchCurrentUser,
  loginAccount,
  redeemCounselInvite,
  registerAccount,
  type AuthPermissions,
  type AuthUser,
} from "../api/auth";
import { getAccessToken, setAccessToken } from "../api/client";
import { permissionsFor } from "../lib/roles";
import { isSupabaseAuthEnabled, supabase } from "../lib/supabase";

export interface RegisterResult {
  readonly needsEmailConfirmation: boolean;
  readonly inviteError?: string;
}

interface AuthContextValue {
  readonly user: AuthUser | null;
  readonly token: string | null;
  readonly permissions: AuthPermissions;
  readonly ready: boolean;
  readonly authProvider: "supabase" | "local";
  readonly login: (email: string, password: string) => Promise<void>;
  readonly register: (input: {
    email: string;
    password: string;
    displayName: string;
    role: "analyst" | "counsel";
    counselInviteCode?: string;
  }) => Promise<RegisterResult>;
  readonly redeemCounselCode: (code: string) => Promise<void>;
  readonly refreshProfile: () => Promise<void>;
  readonly logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(() => getAccessToken());
  const [permissions, setPermissions] = useState<AuthPermissions>(() => permissionsFor(null));
  const [ready, setReady] = useState(false);

  const clearSession = useCallback(() => {
    setAccessToken(null);
    setToken(null);
    setUser(null);
    setPermissions(permissionsFor(null));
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

  const syncFromToken = useCallback(
    async (accessToken: string) => {
      const current = await fetchCurrentUser(accessToken);
      applySession(accessToken, current.user, current.permissions);
    },
    [applySession],
  );

  useEffect(() => {
    let cancelled = false;

    if (supabase) {
      const sb = supabase;
      void sb.auth
        .getSession()
        .then(async ({ data }) => {
          const accessToken = data.session?.access_token;
          if (!accessToken) {
            if (!cancelled) {
              clearSession();
            }
            return;
          }
          try {
            const current = await fetchCurrentUser(accessToken);
            if (!cancelled) {
              applySession(accessToken, current.user, current.permissions);
            }
          } catch {
            if (!cancelled) {
              clearSession();
            }
          }
        })
        .finally(() => {
          if (!cancelled) {
            setReady(true);
          }
        });

      const {
        data: { subscription },
      } = sb.auth.onAuthStateChange((_event, session) => {
        const nextToken = session?.access_token ?? null;
        if (!nextToken) {
          clearSession();
          return;
        }
        setAccessToken(nextToken);
        setToken(nextToken);
        void fetchCurrentUser(nextToken)
          .then((current) => {
            if (!cancelled) {
              applySession(nextToken, current.user, current.permissions);
            }
          })
          .catch(() => {
            if (!cancelled) {
              clearSession();
            }
          });
      });

      return () => {
        cancelled = true;
        subscription.unsubscribe();
      };
    }

    const existing = getAccessToken();
    if (!existing) {
      setReady(true);
      return;
    }
    void fetchCurrentUser(existing)
      .then((current) => {
        if (!cancelled) {
          applySession(existing, current.user, current.permissions);
        }
      })
      .catch(() => {
        if (!cancelled) {
          clearSession();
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
  }, [applySession, clearSession]);

  const login = useCallback(
    async (email: string, password: string) => {
      if (supabase) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error || !data.session?.access_token) {
          throw new AuthApiError(401, "INVALID_CREDENTIALS", error?.message ?? "Invalid email or password.");
        }
        await syncFromToken(data.session.access_token);
        return;
      }
      const session = await loginAccount({ email, password });
      applySession(session.token, session.user, session.permissions);
    },
    [applySession, syncFromToken],
  );

  const register = useCallback(
    async (input: {
      email: string;
      password: string;
      displayName: string;
      role: "analyst" | "counsel";
      counselInviteCode?: string;
    }): Promise<RegisterResult> => {
      if (supabase) {
        const email = input.email.trim();
        let fallbackToClientSignup = false;
        try {
          await registerAccount({
            email,
            password: input.password,
            displayName: input.displayName.trim(),
            role: input.role,
            ...(input.counselInviteCode ? { counselInviteCode: input.counselInviteCode } : {}),
          });
        } catch (err) {
          if (err instanceof AuthApiError && err.code === "SUPABASE_SERVICE_ROLE_KEY_MISSING") {
            fallbackToClientSignup = true;
          } else {
            throw err;
          }
        }

        if (!fallbackToClientSignup) {
          const { data, error } = await supabase.auth.signInWithPassword({
            email,
            password: input.password,
          });
          if (error || !data.session?.access_token) {
            throw new AuthApiError(401, "SIGNIN_FAILED", error?.message ?? "Account created. Please sign in.");
          }
          await syncFromToken(data.session.access_token);
          return { needsEmailConfirmation: false };
        }

        const { data, error } = await supabase.auth.signUp({
          email,
          password: input.password,
          options: { data: { display_name: input.displayName.trim() } },
        });
        if (error) {
          throw new AuthApiError(400, "SIGNUP_FAILED", error.message);
        }
        const accessToken = data.session?.access_token;
        if (!accessToken) {
          return { needsEmailConfirmation: true };
        }
        const code = input.counselInviteCode?.trim() ?? "";
        if (code.length > 0) {
          const promoted = await redeemCounselInvite(accessToken, code);
          applySession(promoted.token ?? accessToken, promoted.user, promoted.permissions);
          return { needsEmailConfirmation: false };
        }
        await syncFromToken(accessToken);
        return { needsEmailConfirmation: false };
      }
      const session = await registerAccount(input);
      if (!session.token) {
        throw new AuthApiError(500, "AUTH_ERROR", "Missing session token.");
      }
      applySession(session.token, session.user, session.permissions);
      return { needsEmailConfirmation: false };
    },
    [applySession, syncFromToken],
  );

  const redeemCounselCode = useCallback(
    async (code: string) => {
      const currentToken = token ?? getAccessToken();
      if (!currentToken) {
        throw new AuthApiError(401, "UNAUTHENTICATED", "Sign in first.");
      }
      const result = await redeemCounselInvite(currentToken, code);
      applySession(result.token ?? currentToken, result.user, result.permissions);
    },
    [applySession, token],
  );

  const refreshProfile = useCallback(async () => {
    const currentToken = token ?? getAccessToken();
    if (!currentToken) {
      return;
    }
    await syncFromToken(currentToken);
  }, [syncFromToken, token]);

  const logout = useCallback(() => {
    if (supabase) {
      void supabase.auth.signOut();
    }
    clearSession();
  }, [clearSession]);

  const value = useMemo(
    () => ({
      user,
      token,
      permissions,
      ready,
      authProvider: (isSupabaseAuthEnabled ? "supabase" : "local") as "supabase" | "local",
      login,
      register,
      redeemCounselCode,
      refreshProfile,
      logout,
    }),
    [user, token, permissions, ready, login, register, redeemCounselCode, refreshProfile, logout],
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
