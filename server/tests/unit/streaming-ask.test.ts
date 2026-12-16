import { describe, expect, it } from "vitest";
import { DirectRagUseCase } from "../../src/application/chat/direct-rag.js";
import { StreamingAskUseCase } from "../../src/application/chat/streaming-ask.js";
import type { AskStreamEvent } from "../../src/application/chat/streaming-ask.js";
import type { CompletionPort, CompletionRequest } from "../../src/domain/ports/completion.port.js";
import type { ContractCatalogPort, ContractRecord } from "../../src/domain/ports/contract-catalog.port.js";
import { InMemoryPlaybookAdapter } from "../../src/infrastructure/playbook/in-memory.adapter.js";
import { LocalDeterministicEmbeddingAdapter } from "../../src/infrastructure/embeddings/local-deterministic.adapter.js";

const DOC: ContractRecord = {
  id: "stream-nda",
  title: "Stream NDA",
  language: "en",
  source: "upload",
  text: "## 1. Notice\nEither party may terminate with thirty days written notice.\n",
};

const catalog: ContractCatalogPort = {
  async list() {
    return [DOC];
  },
  async get(id) {
    return id === DOC.id ? DOC : undefined;
  },
  async saveUpload() {
    throw new Error("unused");
  },
};

class ChunkCompletion implements CompletionPort {
  async complete(input: CompletionRequest) {
    const reply = "Termination requires [1] thirty days written notice.";
    for (const part of ["Termination ", "requires [1] ", "thirty days written notice."]) {
      input.onTextDelta?.(part);
    }
    return {
      text: reply,
      providerId: "test",
      model: "chunk",
      usage: { promptTokens: 10, completionTokens: 8 },
    };
  }
}

describe("StreamingAskUseCase", () => {
  it("emits retrieve → generate tokens → done", async () => {
    const rag = new DirectRagUseCase(catalog, new InMemoryPlaybookAdapter(), new LocalDeterministicEmbeddingAdapter());
    const ask = new StreamingAskUseCase(rag, new ChunkCompletion());
    const events: AskStreamEvent[] = [];

    const result = await ask.askStream(
      { query: "termination notice period", documentId: DOC.id, scope: "contract" },
      (event) => events.push(event),
    );

    expect(events[0]).toEqual({ type: "status", phase: "retrieving" });
    expect(events.some((e) => e.type === "status" && e.phase === "generating")).toBe(true);
    expect(events.filter((e) => e.type === "token").length).toBeGreaterThan(0);
    expect(events.at(-1)?.type).toBe("done");
    expect(result.refused).toBe(false);
    expect(result.answer).toContain("thirty days");
    expect(result.citations.every((c) => c.documentId === DOC.id)).toBe(true);
  });

  it("unwraps fenced JSON answers if a model returns JSON anyway", async () => {
    const rag = new DirectRagUseCase(catalog, new InMemoryPlaybookAdapter(), new LocalDeterministicEmbeddingAdapter());
    const jsonCompletion: CompletionPort = {
      async complete() {
        return {
          text: '```json\n{"answer": "Notice period is 30 days [1]."}\n```',
          providerId: "test",
          model: "json",
          usage: { promptTokens: 10, completionTokens: 12 },
        };
      },
    };
    const ask = new StreamingAskUseCase(rag, jsonCompletion);
    const result = await ask.askStream(
      { query: "termination notice period", documentId: DOC.id, scope: "contract" },
      () => {},
    );
    expect(result.refused).toBe(false);
    expect(result.answer).toBe("Notice period is 30 days [1].");
  });
});
