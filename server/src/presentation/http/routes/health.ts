import { Router } from "express";
import type { AppConfig } from "../../../infrastructure/config.js";
import {
  resolveLlmAdapterKind,
  type LlmAdapterKind,
} from "../../../infrastructure/llm/factory.js";

export interface HealthDeps {
  readonly config: AppConfig;
  readonly authDurable: boolean;
  readonly authProvider?: "supabase" | "local";
  readonly counselInviteEnabled?: boolean;
  readonly roleManagementEnabled?: boolean;
  readonly databasePath?: string;
}

function llmBaseHost(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return "";
  }
}

async function probeLlmReachable(config: AppConfig, kind: LlmAdapterKind): Promise<boolean> {
  if (kind === "mock") return false;
  const baseUrl = kind === "local" ? config.localLlmBaseUrl : config.openaiBaseUrl;
  const apiKey = kind === "local" ? "" : config.openaiApiKey;
  try {
    const url = `${baseUrl.replace(/\/+$/, "")}/models`;
    const headers: Record<string, string> = {};
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
    const res = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(Math.min(4000, config.llmTimeoutMs)),
    });
    return res.ok || res.status === 401 || res.status === 403;
  } catch {
    return false;
  }
}

export function healthRouter(deps: HealthDeps): Router {
  const router = Router();
  const llmAdapter: LlmAdapterKind = resolveLlmAdapterKind(deps.config);
  const llmBaseUrl =
    deps.config.llmProvider === "local"
      ? deps.config.localLlmBaseUrl
      : deps.config.openaiBaseUrl;
  const llmModel =
    deps.config.llmProvider === "local"
      ? deps.config.localLlmModel
      : deps.config.openaiChatModel;

  router.get("/", async (_req, res) => {
    const llmReachable = await probeLlmReachable(deps.config, llmAdapter);
    const llmLive = llmAdapter !== "mock" && llmReachable;
    res.json({
      status: "ok",
      variant: "D1T1",
      locale: deps.config.defaultLocale,
      requireCounselApproval: deps.config.requireCounselApproval,
      llmProvider: deps.config.llmProvider,
      llmAdapter,
      llmLive,
      llmReachable,
      llmModel: llmAdapter === "mock" ? "mock" : llmModel,
      llmBaseHost: llmAdapter === "mock" ? "" : llmBaseHost(llmBaseUrl),
      allowMockLlm: deps.config.allowMockLlm,
      authDurable: deps.authDurable,
      authProvider: deps.authProvider ?? "local",
      counselInviteEnabled: deps.counselInviteEnabled ?? false,
      roleManagementEnabled: deps.roleManagementEnabled ?? false,
      persistence: deps.databasePath ? "sqlite" : "memory",
    });
  });

  return router;
}
