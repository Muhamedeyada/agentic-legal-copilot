export type UserRole = "analyst" | "counsel" | "admin";

export interface AuthUser {
  readonly id: string;
  readonly email: string;
  readonly displayName: string;
  readonly role: UserRole;
}

export interface AuthPermissions {
  readonly runReview: boolean;
  readonly uploadContract: boolean;
  readonly researchChat: boolean;
  readonly approveMemo: boolean;
  readonly rejectMemo: boolean;
  readonly editApproveMemo: boolean;
  readonly manageRoles: boolean;
}

export interface AuthSession {
  readonly token: string;
  readonly refreshToken?: string;
  readonly expiresAt?: number;
  readonly user: AuthUser;
  readonly permissions?: AuthPermissions;
}

function resolveBaseUrl(): string {
  const envUrl = (import.meta.env.VITE_API_URL ?? "").trim().replace(/\/+$/, "");
  if (import.meta.env.PROD) {
    if (!envUrl || envUrl.includes("localhost") || envUrl.includes("127.0.0.1")) {
      return "";
    }
    return envUrl;
  }
  return envUrl;
}

const base = resolveBaseUrl();

export class AuthApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

async function parseError(res: Response): Promise<AuthApiError> {
  const data = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
  return new AuthApiError(res.status, data.error ?? "AUTH_ERROR", data.message ?? "Request failed");
}

export interface RegisterApiResult {
  readonly token?: string;
  readonly refreshToken?: string;
  readonly expiresAt?: number;
  readonly user: AuthUser;
  readonly permissions?: AuthPermissions;
}

export async function registerAccount(input: {
  email: string;
  password: string;
  displayName: string;
  role: "analyst" | "counsel";
  counselInviteCode?: string;
}): Promise<RegisterApiResult> {
  const res = await fetch(`${base}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw await parseError(res);
  }
  return (await res.json()) as RegisterApiResult;
}

export async function loginAccount(input: {
  email: string;
  password: string;
}): Promise<AuthSession> {
  const res = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw await parseError(res);
  }
  return (await res.json()) as AuthSession;
}

export async function refreshAccountSession(input: {
  refreshToken?: string;
  token?: string;
}): Promise<AuthSession> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (input.token) {
    headers.Authorization = `Bearer ${input.token}`;
  }
  const res = await fetch(`${base}/api/auth/refresh`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      ...(input.refreshToken ? { refreshToken: input.refreshToken } : {}),
      ...(input.token ? { token: input.token } : {}),
    }),
  });
  if (!res.ok) {
    throw await parseError(res);
  }
  return (await res.json()) as AuthSession;
}

export async function fetchCurrentUser(
  token: string,
): Promise<{ user: AuthUser; permissions?: AuthPermissions }> {
  const res = await fetch(`${base}/api/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw await parseError(res);
  }
  return (await res.json()) as { user: AuthUser; permissions?: AuthPermissions };
}

export async function redeemCounselInvite(
  token: string,
  code: string,
): Promise<{ user: AuthUser; permissions?: AuthPermissions; token?: string }> {
  const res = await fetch(`${base}/api/auth/redeem-counsel-code`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ code }),
  });
  if (!res.ok) {
    throw await parseError(res);
  }
  return (await res.json()) as { user: AuthUser; permissions?: AuthPermissions; token?: string };
}

export async function listManagedUsers(token: string): Promise<AuthUser[]> {
  const res = await fetch(`${base}/api/auth/users`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw await parseError(res);
  }
  const data = (await res.json()) as { users: AuthUser[] };
  return data.users;
}

export async function updateManagedUserRole(
  token: string,
  userId: string,
  role: UserRole,
): Promise<{ user: AuthUser; permissions?: AuthPermissions }> {
  const res = await fetch(`${base}/api/auth/users/${encodeURIComponent(userId)}/role`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ role }),
  });
  if (!res.ok) {
    throw await parseError(res);
  }
  return (await res.json()) as { user: AuthUser; permissions?: AuthPermissions };
}

export interface AuthHealth {
  readonly authDurable: boolean;
  readonly authProvider?: "supabase" | "local";
  readonly counselInviteEnabled?: boolean;
  readonly roleManagementEnabled?: boolean;
}

export async function fetchAuthHealth(): Promise<AuthHealth | null> {
  try {
    const res = await fetch(`${base}/api/health`);
    if (!res.ok) {
      return null;
    }
    const data = (await res.json()) as {
      authDurable?: boolean;
      authProvider?: "supabase" | "local";
      counselInviteEnabled?: boolean;
      roleManagementEnabled?: boolean;
    };
    return {
      authDurable: data.authDurable !== false,
      ...(data.authProvider ? { authProvider: data.authProvider } : {}),
      ...(typeof data.counselInviteEnabled === "boolean"
        ? { counselInviteEnabled: data.counselInviteEnabled }
        : {}),
      ...(typeof data.roleManagementEnabled === "boolean"
        ? { roleManagementEnabled: data.roleManagementEnabled }
        : {}),
    };
  } catch {
    return null;
  }
}
