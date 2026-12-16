import { app, services, config } from "./app.js";
import { resolveLlmAdapterKind } from "./infrastructure/llm/factory.js";

const llmAdapter = resolveLlmAdapterKind(config);
const llmModel =
  config.llmProvider === "local" ? config.localLlmModel : config.openaiChatModel;

if (llmAdapter === "mock" && !config.allowMockLlm) {
  console.error(
    "[alc-server] Refusing to start: live LLM required. Set OPENAI_API_KEY + OPENAI_BASE_URL (FreeLLMAPI), or ALLOW_MOCK_LLM=true for fixtures only.",
  );
  process.exit(1);
}

const server = app.listen(config.port, config.host, () => {
  console.log(
    `[alc-server] D1T1 listening on http://${config.host}:${config.port} (llm=${llmAdapter}/${llmModel}, mockAllowed=${config.allowMockLlm}, persistence=${services.databasePath ?? "memory"}, authProvider=${services.auth.provider}, authDurable=${services.authDurable})`,
  );
});

void services.interruptedRuns.then((count) => {
  if (count > 0) {
    console.log(`[alc-server] marked ${count} interrupted run(s) as FAILED`);
  }
});

function shutdown(): void {
  server.close(() => {
    services.close();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
