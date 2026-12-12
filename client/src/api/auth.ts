export type UserRole = "analyst" | "counsel";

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
}

export interface AuthSession {
  readonly token: string;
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

export async function registerAccount(input: {
  email: string;
  password: string;
  displayName: string;
  role: UserRole;
}): Promise<AuthSession> {
  const res = await fetch(`${base}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw await parseError(res);
  }
  return (await res.json()) as AuthSession;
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

export interface AuthHealth {
  readonly authDurable: boolean;
}

export async function fetchAuthHealth(): Promise<AuthHealth | null> {
  try {
    const res = await fetch(`${base}/api/health`);
    if (!res.ok) {
      return null;
    }
    const data = (await res.json()) as { authDurable?: boolean };
    return { authDurable: data.authDurable !== false };
  } catch {
    return null;
  }
}
