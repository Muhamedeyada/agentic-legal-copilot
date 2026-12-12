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
import { RegisterUserUseCase } from "../application/auth/register-user.js";
import { LoginUserUseCase } from "../application/auth/login-user.js";
import { ScryptPasswordHasher } from "./auth/scrypt-password.adapter.js";
import { Hs256JwtAdapter } from "./auth/hs256-jwt.adapter.js";
import { SqliteUserRepository } from "./auth/sqlite-user.adapter.js";
import { InMemoryUserRepository } from "./auth/in-memory-user.adapter.js";

export interface AuthServices {
  readonly users: UserRepositoryPort;
  readonly tokens: AuthTokenPort;
  readonly register: RegisterUserUseCase;
  readonly login: LoginUserUseCase;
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
  const tokens = new Hs256JwtAdapter(config.jwtSecret);
  return {
    users,
    tokens,
    register: new RegisterUserUseCase(users, passwords, tokens),
    login: new LoginUserUseCase(users, passwords, tokens),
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
  const authDurable = isDurableAuthPath(path);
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
    auth: createAuth(users, config),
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
