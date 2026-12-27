import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { PublicUser, UserRole } from "../../domain/entities/user.js";
import type { AuthTokenClaims, AuthTokenPort } from "../../domain/ports/auth-token.port.js";

const SERVER_AUTH = { autoRefreshToken: false, persistSession: false } as const;
const PROFILE_FIELDS = "id, email, display_name, role";

export class RoleManagementUnavailableError extends Error {
  readonly code = "ROLE_MANAGEMENT_UNAVAILABLE" as const;
  constructor(message = "SUPABASE_SERVICE_ROLE_KEY is required for role updates.") {
    super(message);
    this.name = "RoleManagementUnavailableError";
  }
}

interface ProfileRow {
  readonly id: string;
  readonly email: string;
  readonly display_name: string;
  readonly role: string;
}

function parseRole(value: unknown): UserRole {
  return value === "counsel" || value === "admin" || value === "analyst" ? value : "analyst";
}

function mapProfile(row: ProfileRow): PublicUser {
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    role: parseRole(row.role),
  };
}

export interface SupabaseAuthOptions {
  readonly url: string;
  readonly publishableKey: string;
  readonly serviceRoleKey?: string;
}

export class SupabaseAuthAdapter implements AuthTokenPort {
  private readonly url: string;
  private readonly publishableKey: string;
  private readonly publicClient: SupabaseClient;
  private readonly adminClient: SupabaseClient | null;

  constructor(options: SupabaseAuthOptions) {
    this.url = options.url.trim().replace(/\/+$/, "");
    this.publishableKey = options.publishableKey.trim();
    this.publicClient = createClient(this.url, this.publishableKey, { auth: SERVER_AUTH });

    const serviceKey = options.serviceRoleKey?.trim() ?? "";
    this.adminClient = serviceKey
      ? createClient(this.url, serviceKey, { auth: SERVER_AUTH })
      : null;
  }

  get canMutateRoles(): boolean {
    return this.adminClient !== null;
  }

  issue(): string {
    throw new Error("Supabase issues user JWTs directly.");
  }

  private requireAdmin(): SupabaseClient {
    if (!this.adminClient) {
      throw new RoleManagementUnavailableError();
    }
    return this.adminClient;
  }

  private clientForToken(token: string): SupabaseClient {
    return createClient(this.url, this.publishableKey, {
      auth: SERVER_AUTH,
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
  }

  async verify(token: string): Promise<AuthTokenClaims | null> {
    if (!token || token.split(".").length !== 3) {
      return null;
    }
    const { data, error } = await this.publicClient.auth.getUser(token);
    if (error || !data.user) {
      return null;
    }

    const authUser = data.user;
    const profile = await this.getProfile(authUser.id, token);
    const email = profile?.email ?? authUser.email ?? "";
    const metaName =
      typeof authUser.user_metadata?.display_name === "string"
        ? authUser.user_metadata.display_name.trim()
        : "";

    return {
      userId: authUser.id,
      email,
      displayName: profile?.displayName || metaName || email.split("@")[0] || "User",
      role: profile?.role ?? "analyst",
    };
  }

  async getProfile(userId: string, accessToken?: string): Promise<PublicUser | undefined> {
    const client = this.adminClient ?? (accessToken ? this.clientForToken(accessToken) : null);
    if (!client) {
      return undefined;
    }
    const { data, error } = await client
      .from("profiles")
      .select(PROFILE_FIELDS)
      .eq("id", userId)
      .maybeSingle();
    return error || !data ? undefined : mapProfile(data as ProfileRow);
  }

  async signIn(email: string, password: string): Promise<{
    token: string;
    refreshToken?: string;
    expiresAt?: number;
    user: PublicUser;
  } | null> {
    const { data, error } = await this.publicClient.auth.signInWithPassword({ email, password });
    if (error || !data.session?.access_token || !data.user) {
      return null;
    }
    const token = data.session.access_token;
    const refreshToken = data.session.refresh_token;
    const expiresAt = data.session.expires_at;
    const profile = await this.getProfile(data.user.id, token);
    const resolvedEmail = profile?.email ?? data.user.email ?? email;
    const metaName =
      typeof data.user.user_metadata?.display_name === "string"
        ? data.user.user_metadata.display_name.trim()
        : "";
    return {
      token,
      ...(refreshToken ? { refreshToken } : {}),
      ...(typeof expiresAt === "number" ? { expiresAt } : {}),
      user: profile ?? {
        id: data.user.id,
        email: resolvedEmail,
        displayName: metaName || resolvedEmail.split("@")[0] || "User",
        role: "analyst",
      },
    };
  }

  async refreshSession(refreshToken: string): Promise<{
    token: string;
    refreshToken?: string;
    expiresAt?: number;
    user: PublicUser;
  } | null> {
    const clean = refreshToken.trim();
    if (!clean) {
      return null;
    }
    const { data, error } = await this.publicClient.auth.refreshSession({ refresh_token: clean });
    if (error || !data.session?.access_token || !data.user) {
      return null;
    }
    const token = data.session.access_token;
    const nextRefresh = data.session.refresh_token;
    const expiresAt = data.session.expires_at;
    const profile = await this.getProfile(data.user.id, token);
    const resolvedEmail = profile?.email ?? data.user.email ?? "";
    const metaName =
      typeof data.user.user_metadata?.display_name === "string"
        ? data.user.user_metadata.display_name.trim()
        : "";
    return {
      token,
      ...(nextRefresh ? { refreshToken: nextRefresh } : {}),
      ...(typeof expiresAt === "number" ? { expiresAt } : {}),
      user: profile ?? {
        id: data.user.id,
        email: resolvedEmail,
        displayName: metaName || resolvedEmail.split("@")[0] || "User",
        role: "analyst",
      },
    };
  }

  async createUser(input: {
    email: string;
    password: string;
    displayName: string;
    role: UserRole;
  }): Promise<{ user: PublicUser; token?: string; refreshToken?: string; expiresAt?: number }> {
    const admin = this.requireAdmin();
    const { data, error } = await admin.auth.admin.createUser({
      email: input.email,
      password: input.password,
      email_confirm: true,
      user_metadata: { display_name: input.displayName },
      app_metadata: { role: input.role },
    });
    if (error || !data.user) {
      const msg = error?.message ?? "Could not create account.";
      const duplicate =
        error?.code === "email_exists" || /already\s+(been\s+)?registered|already\s+exists/i.test(msg);
      const err = new Error(duplicate ? "An account with this email already exists." : msg) as Error & {
        code?: string;
      };
      err.code = duplicate ? "EMAIL_TAKEN" : "SIGNUP_FAILED";
      throw err;
    }

    const userId = data.user.id;
    const { data: row, error: upsertError } = await admin
      .from("profiles")
      .upsert(
        {
          id: userId,
          email: input.email,
          display_name: input.displayName,
          role: input.role,
        },
        { onConflict: "id" },
      )
      .select(PROFILE_FIELDS)
      .single();

    const user: PublicUser =
      !upsertError && row
        ? mapProfile(row as ProfileRow)
        : {
            id: userId,
            email: input.email,
            displayName: input.displayName,
            role: input.role,
          };

    const signedIn = await this.signIn(input.email, input.password).catch(() => null);
    return {
      user,
      ...(signedIn?.token ? { token: signedIn.token } : {}),
      ...(signedIn?.refreshToken ? { refreshToken: signedIn.refreshToken } : {}),
      ...(typeof signedIn?.expiresAt === "number" ? { expiresAt: signedIn.expiresAt } : {}),
    };
  }

  async listUsers(): Promise<readonly PublicUser[]> {
    const admin = this.requireAdmin();
    const { data, error } = await admin
      .from("profiles")
      .select(PROFILE_FIELDS)
      .order("created_at", { ascending: false });
    if (error) {
      throw new Error(error.message);
    }
    return ((data ?? []) as ProfileRow[]).map(mapProfile);
  }

  async setUserRole(userId: string, role: UserRole): Promise<PublicUser | undefined> {
    const admin = this.requireAdmin();
    const { data, error } = await admin
      .from("profiles")
      .update({ role })
      .eq("id", userId)
      .select(PROFILE_FIELDS)
      .maybeSingle();
    if (error) {
      throw new Error(error.message);
    }
    if (!data) {
      return undefined;
    }
    await admin.auth.admin.updateUserById(userId, { app_metadata: { role } }).catch(() => {});
    return mapProfile(data as ProfileRow);
  }
}
