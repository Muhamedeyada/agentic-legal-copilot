import { existsSync } from "node:fs";
import { isAbsolute, resolve } from "node:path";
import type { AppConfig } from "./config.js";
import { createCompletionAdapter } from "./llm/factory.js";
import { InMemoryApprovalAdapter } from "./approval/in-memory.adapter.js";
import { InMemoryPlaybookAdapter } from "./playbook/in-memory.adapter.js";
import { InMemoryRunStoreAdapter } from "./runs/in-memory.adapter.js";
import { FileContractCatalogAdapter } from "./corpus/file-catalog.adapter.js";
import { SqliteContractCatalogAdapter } from "./corpus/sqlite-catalog.adapter.js";
import { SqliteApprovalStoreAdapter } from "./approval/sqlite.adapter.js";
import { SqliteRunStoreAdapter } from "./runs/sqlite.adapter.js";
import { closeDatabase, openDatabase, type SqliteDatabase } from "./sqlite/database.js";
import { LocalDeterministicEmbeddingAdapter } from "./embeddings/local-deterministic.adapter.js";
import { LegalWorkflowOrchestrator } from "../application/orchestrator.js";
import { CounselApprovalUseCase } from "../application/hitl/counsel-approval.js";
import { RunEventBus } from "../application/orchestration/event-bus.js";
import { DirectRagUseCase } from "../application/chat/direct-rag.js";
import { StreamingAskUseCase } from "../application/chat/streaming-ask.js";
import { IngestDocumentUseCase } from "../application/ingestion/ingest-document.js";
import { DocumentTextExtractor } from "./parsing/document-text.adapter.js";
import type { ContractCatalogPort } from "../domain/ports/contract-catalog.port.js";
import type { ApprovalPort } from "../domain/ports/approval.port.js";
import type { RunStorePort } from "../domain/ports/run-store.port.js";
import type { UserRepositoryPort } from "../domain/ports/user-repository.port.js";
import type { AuthTokenPort } from "../domain/ports/auth-token.port.js";
import { toPublicUser, type PublicUser, type UserRole } from "../domain/entities/user.js";
import {
  AuthConflictError,
  AuthInviteCodeError,
  AuthValidationError,
  RegisterUserUseCase,
  resolveSignupRole,
  secretMatches,
  type SignupRole,
} from "../application/auth/register-user.js";
import { AuthCredentialsError, LoginUserUseCase } from "../application/auth/login-user.js";
import { ScryptPasswordHasher } from "./auth/scrypt-password.adapter.js";
import { Hs256JwtAdapter } from "./auth/hs256-jwt.adapter.js";
import { SqliteUserRepository } from "./auth/sqlite-user.adapter.js";
import { InMemoryUserRepository } from "./auth/in-memory-user.adapter.js";
import { SupabaseAuthAdapter } from "./auth/supabase-auth.adapter.js";

export type AuthProviderKind = "supabase" | "local";

export interface AuthServices {
  readonly provider: AuthProviderKind;
  readonly users: UserRepositoryPort;
  readonly tokens: AuthTokenPort;
  readonly register: RegisterUserUseCase;
  readonly login: LoginUserUseCase;
  readonly counselInviteEnabled: boolean;
  readonly canMutateRoles: boolean;
  getProfile(userId: string, accessToken?: string): Promise<PublicUser | undefined>;
  registerSupabaseUser?(input: {
    email: string;
    password: string;
    displayName: string;
    role?: SignupRole;
    counselInviteCode?: string;
  }): Promise<{ user: PublicUser; token?: string; refreshToken?: string; expiresAt?: number }>;
  loginSupabaseUser?(email: string, password: string): Promise<{
    token: string;
    refreshToken?: string;
    expiresAt?: number;
    user: PublicUser;
  }>;
  refreshSupabaseSession?(refreshToken: string): Promise<{
    token: string;
    refreshToken?: string;
    expiresAt?: number;
    user: PublicUser;
  } | null>;
  refreshLocalSession?(token: string): Promise<{ token: string; user: PublicUser } | null>;
  redeemCounselCode(
    userId: string,
    code: string,
    accessToken?: string,
  ): Promise<{ user: PublicUser; token?: string }>;
  listUsers(): Promise<readonly PublicUser[]>;
  setUserRole(userId: string, role: UserRole): Promise<PublicUser | undefined>;
}

export interface LegalServices {
  readonly orchestrator: LegalWorkflowOrchestrator;
  readonly counselGate: CounselApprovalUseCase;
  readonly events: RunEventBus;
  readonly catalog: ContractCatalogPort;
  readonly rag: DirectRagUseCase;
  readonly streamingAsk: StreamingAskUseCase;
  readonly ingest: IngestDocumentUseCase;
  readonly auth: AuthServices;
  readonly databasePath: string | undefined;
  readonly authDurable: boolean;
  readonly interruptedRuns: Promise<number>;
  close(): void;
}

function isDurableAuthPath(path: string | undefined): boolean {
  if (!path || path === ":memory:") {
    return false;
  }
  const normalized = path.replace(/\\/g, "/").toLowerCase();
  return !normalized.startsWith("/tmp/") && normalized !== "/tmp/app.db";
}

export function resolveCorpusDir(config: AppConfig): string {
  const candidates = [
    config.corpusDir,
    resolve(process.cwd(), "../data/corpus"),
    resolve(process.cwd(), "data/corpus"),
    resolve(process.cwd(), "../../data/corpus"),
  ].filter((p) => p.length > 0);
  for (const dir of candidates) {
    if (existsSync(dir)) {
      return dir;
    }
  }
  return resolve(process.cwd(), "../data/corpus");
}

function resolveRepoRoot(config: AppConfig): string {
  const corpus = resolveCorpusDir(config);
  if (existsSync(corpus)) {
    return resolve(corpus, "..", "..");
  }
  const candidates = [process.cwd(), resolve(process.cwd(), "..")];
  for (const dir of candidates) {
    if (existsSync(resolve(dir, "data", "corpus")) || existsSync(resolve(dir, "client"))) {
      return dir;
    }
  }
  return resolve(process.cwd(), "..");
}

export function resolveDatabasePath(config: AppConfig): string {
  const url = config.databaseUrl.trim();
  if (url === ":memory:") {
    return url;
  }
  const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
  if (url.length === 0) {
    if (isServerless) {
      return "/tmp/app.db";
    }
    return resolve(resolveRepoRoot(config), "data", "runtime", "app.db");
  }
  const path = url.replace(/^file:/, "");
  if (isAbsolute(path)) {
    return path;
  }
  if (isServerless) {
    return resolve("/tmp", path);
  }
  return resolve(resolveRepoRoot(config), path);
}

interface Stores {
  readonly runs: RunStorePort;
  readonly approval: ApprovalPort;
  readonly catalog: ContractCatalogPort;
  readonly users: UserRepositoryPort;
  readonly db?: SqliteDatabase;
  readonly path?: string;
  readonly interruptedRuns: Promise<number>;
}

function createStores(config: AppConfig): Stores {
  const corpus = new FileContractCatalogAdapter(resolveCorpusDir(config));
  if (config.persistence === "memory") {
    return {
      runs: new InMemoryRunStoreAdapter(),
      approval: new InMemoryApprovalAdapter(),
      catalog: corpus,
      users: new InMemoryUserRepository(),
      interruptedRuns: Promise.resolve(0),
    };
  }
  try {
    const path = resolveDatabasePath(config);
    const db = openDatabase(path);
    const runs = new SqliteRunStoreAdapter(db);
    return {
      runs,
      approval: new SqliteApprovalStoreAdapter(db),
      catalog: new SqliteContractCatalogAdapter(db, corpus),
      users: new SqliteUserRepository(db),
      db,
      path,
      interruptedRuns: runs.failInterruptedRuns("Interrupted: the server stopped before this run finished."),
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
    if (config.persistence === "sqlite" && !isServerless && config.nodeEnv !== "test") {
      throw new Error(`SQLite persistence required but failed to open: ${message}`);
    }
    console.warn(
      `[alc-server] Failed to initialize SQLite storage (${message}). Falling back to in-memory persistence — accounts will not survive restarts.`,
    );
    return {
      runs: new InMemoryRunStoreAdapter(),
      approval: new InMemoryApprovalAdapter(),
      catalog: corpus,
      users: new InMemoryUserRepository(),
      interruptedRuns: Promise.resolve(0),
    };
  }
}

function createAuth(users: UserRepositoryPort, config: AppConfig): AuthServices {
  const passwords = new ScryptPasswordHasher();
  const localTokens = new Hs256JwtAdapter(config.jwtSecret, config.authSessionTtlSeconds);
  const register = new RegisterUserUseCase(users, passwords, localTokens, config.counselInviteCode);
  const login = new LoginUserUseCase(users, passwords, localTokens);
  const inviteCode = config.counselInviteCode.trim();
  const useSupabase = config.supabaseUrl.length > 0 && config.supabaseAnonKey.length > 0;

  if (useSupabase) {
    const supabase = new SupabaseAuthAdapter({
      url: config.supabaseUrl,
      publishableKey: config.supabaseAnonKey,
      serviceRoleKey: config.supabaseServiceRoleKey,
    });
    return {
      provider: "supabase",
      users,
      tokens: supabase,
      register,
      login,
      counselInviteEnabled: inviteCode.length > 0 && supabase.canMutateRoles,
      canMutateRoles: supabase.canMutateRoles,
      getProfile: (userId, accessToken) => supabase.getProfile(userId, accessToken),
      registerSupabaseUser: async (input) => {
        const email = input.email.trim().toLowerCase();
        const displayName = input.displayName.trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          throw new AuthValidationError("Enter a valid email address.");
        }
        if (displayName.length < 2 || displayName.length > 80) {
          throw new AuthValidationError("Display name must be between 2 and 80 characters.");
        }
        if (input.password.length < 8) {
          throw new AuthValidationError("Password must be at least 8 characters.");
        }
        const role = resolveSignupRole(input.role, input.counselInviteCode, inviteCode);
        try {
          return await supabase.createUser({ email, password: input.password, displayName, role });
        } catch (err) {
          const code = (err as { code?: string })?.code;
          if (code === "EMAIL_TAKEN") {
            throw new AuthConflictError();
          }
          throw err;
        }
      },
      loginSupabaseUser: async (email, password) => {
        const cleanEmail = email.trim().toLowerCase();
        if (!cleanEmail || password.length === 0) {
          throw new AuthValidationError("Email and password are required.");
        }
        const signedIn = await supabase.signIn(cleanEmail, password);
        if (!signedIn) {
          throw new AuthCredentialsError();
        }
        return signedIn;
      },
      refreshSupabaseSession: (refreshToken) => supabase.refreshSession(refreshToken),
      redeemCounselCode: async (userId, code, accessToken) => {
        if (!secretMatches(code.trim(), inviteCode)) {
          throw new AuthInviteCodeError();
        }
        const current = await supabase.getProfile(userId, accessToken);
        if (current && (current.role === "counsel" || current.role === "admin")) {
          return { user: current };
        }
        const updated = await supabase.setUserRole(userId, "counsel");
        if (!updated) {
          throw new Error("Profile not found.");
        }
        return { user: updated };
      },
      listUsers: () => supabase.listUsers(),
      setUserRole: (userId, role) => supabase.setUserRole(userId, role),
    };
  }

  return {
    provider: "local",
    users,
    tokens: localTokens,
    register,
    login,
    counselInviteEnabled: inviteCode.length > 0,
    canMutateRoles: true,
    getProfile: async (userId) => {
      const stored = await users.findById(userId);
      return stored ? toPublicUser(stored) : undefined;
    },
    redeemCounselCode: async (userId, code) => {
      if (!secretMatches(code.trim(), inviteCode)) {
        throw new AuthInviteCodeError();
      }
      const existing = await users.findById(userId);
      if (!existing) {
        throw new Error("User not found.");
      }
      const nextUser =
        existing.role === "counsel" || existing.role === "admin"
          ? existing
          : (await users.updateRole(userId, "counsel")) ?? existing;
      const publicUser = toPublicUser(nextUser);
      const token = localTokens.issue({
        userId: publicUser.id,
        email: publicUser.email,
        displayName: publicUser.displayName,
        role: publicUser.role,
      });
      return { user: publicUser, token };
    },
    listUsers: () => users.list(),
    setUserRole: async (userId, role) => {
      const updated = await users.updateRole(userId, role);
      return updated ? toPublicUser(updated) : undefined;
    },
    refreshLocalSession: async (token) => {
      const claims = localTokens.verify(token);
      if (!claims) {
        return null;
      }
      const existing = await users.findById(claims.userId);
      if (!existing) {
        return null;
      }
      const publicUser = toPublicUser(existing);
      const nextToken = localTokens.issue({
        userId: publicUser.id,
        email: publicUser.email,
        displayName: publicUser.displayName,
        role: publicUser.role,
      });
      return { token: nextToken, user: publicUser };
    },
  };
}

export function createLegalServices(config: AppConfig): LegalServices {
  const { runs, approval, catalog, users, db, path, interruptedRuns } = createStores(config);
  const playbook = new InMemoryPlaybookAdapter();
  const events = new RunEventBus();
  const embeddings = new LocalDeterministicEmbeddingAdapter();
  const completion = createCompletionAdapter(config);
  const rag = new DirectRagUseCase(catalog, playbook, embeddings);
  const orchestrator = new LegalWorkflowOrchestrator({
    completion,
    playbook,
    approval,
    runs,
    events,
    embeddings,
    requireCounselApproval: config.requireCounselApproval,
    maxRetries: 1,
    stepTimeoutMs: Math.max(30_000, config.llmTimeoutMs * 2 + 5_000),
  });
  const auth = createAuth(users, config);
  const authDurable = auth.provider === "supabase" || isDurableAuthPath(path);
  if (!authDurable) {
    console.warn(
      "[alc-server] Auth storage is ephemeral (memory or /tmp). Accounts created here will disappear after idle/cold starts.",
    );
  }
  return {
    orchestrator,
    counselGate: new CounselApprovalUseCase(approval, runs, events),
    events,
    catalog,
    rag,
    streamingAsk: new StreamingAskUseCase(rag, completion),
    ingest: new IngestDocumentUseCase(new DocumentTextExtractor(), catalog, config.maxUploadChars),
    auth,
    databasePath: path,
    authDurable,
    interruptedRuns,
    close: () => {
      if (db) {
        closeDatabase(db);
      }
    },
  };
}
