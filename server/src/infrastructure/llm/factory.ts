import type { CompletionPort } from "../../domain/ports/completion.port.js";
import type { AppConfig } from "../config.js";
import { HostedCompletionAdapter } from "./hosted.adapter.js";
import { LocalCompletionAdapter } from "./local.adapter.js";
import { MockCompletionAdapter } from "./mock.adapter.js";
import { CappedCompletionAdapter } from "./capped.adapter.js";

export type LlmAdapterKind = "mock" | "hosted" | "local";

export function looksLikePlaceholderKey(key: string): boolean {
  const trimmed = key.trim();
  return (
    trimmed.length === 0 ||
    trimmed.includes("your-openai") ||
    trimmed.includes("sk-your-") ||
    trimmed === "changeme"
  );
}

export function resolveLlmAdapterKind(config: AppConfig): LlmAdapterKind {
  if (config.llmProvider === "local") return "local";
  if (looksLikePlaceholderKey(config.openaiApiKey)) return "mock";
  return "hosted";
}

export function createCompletionAdapter(config: AppConfig): CompletionPort {
  const maxTokens = Math.ceil(config.maxCompletionChars / 4);
  const kind = resolveLlmAdapterKind(config);
  let inner: CompletionPort;
  if (kind === "local") {
    inner = new LocalCompletionAdapter({
      baseUrl: config.localLlmBaseUrl,
      model: config.localLlmModel,
      timeoutMs: config.llmTimeoutMs,
      maxTokens,
    });
  } else if (kind === "mock") {
    if (!config.allowMockLlm) {
      throw new Error(
        "Live LLM required: set OPENAI_API_KEY and OPENAI_BASE_URL (e.g. FreeLLMAPI http://127.0.0.1:31415/v1). Mock is disabled unless ALLOW_MOCK_LLM=true.",
      );
    }
    inner = new MockCompletionAdapter(undefined, { chunkChars: 12, chunkDelayMs: 8 });
  } else {
    inner = new HostedCompletionAdapter({
      apiKey: config.openaiApiKey,
      baseUrl: config.openaiBaseUrl,
      model: config.openaiChatModel,
      timeoutMs: config.llmTimeoutMs,
      maxTokens,
    });
  }
  return new CappedCompletionAdapter(inner, {
    maxPromptChars: config.maxPromptChars,
    maxCompletionChars: config.maxCompletionChars,
  });
}
