import type { CompletionPort } from "../../domain/ports/completion.port.js";
import {
  TRUSTED_SYSTEM_PREFIX,
  wrapUntrustedUserQuery,
} from "../security/prompt-isolation.js";
import { sanitizeModelText } from "../security/output-sanitize.js";
import {
  DirectRagUseCase,
  type DirectRagInput,
  type RagAnswer,
  type RagCitation,
} from "./direct-rag.js";

export type AskStreamEvent =
  | { readonly type: "status"; readonly phase: "retrieving" | "generating" }
  | { readonly type: "token"; readonly delta: string }
  | { readonly type: "done"; readonly result: RagAnswer }
  | { readonly type: "error"; readonly message: string };

export class StreamingAskUseCase {
  constructor(
    private readonly rag: DirectRagUseCase,
    private readonly completion: CompletionPort,
  ) {}

  async askStream(
    input: DirectRagInput,
    emit: (event: AskStreamEvent) => void,
  ): Promise<RagAnswer> {
    emit({ type: "status", phase: "retrieving" });
    const retrieved = await this.rag.ask(input);
    if (retrieved.refused) {
      emit({ type: "done", result: retrieved });
      return retrieved;
    }

    emit({ type: "status", phase: "generating" });
    try {
      const streamed = await this.synthesize(input.query, retrieved.citations, emit);
      const text = sanitizeModelText(streamed.text).trim();
      if (text.length === 0) {
        const fallback = withScope(retrieved);
        emit({ type: "done", result: fallback });
        return fallback;
      }
      const result: RagAnswer = {
        answer: text,
        refused: false,
        citations: retrieved.citations,
        ...(retrieved.scope ? { scope: retrieved.scope } : {}),
      };
      emit({ type: "done", result });
      return result;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      emit({ type: "error", message });
      const fallback = withScope(retrieved);
      emit({ type: "done", result: fallback });
      return fallback;
    }
  }

  private async synthesize(
    query: string,
    citations: readonly RagCitation[],
    emit: (event: AskStreamEvent) => void,
  ): Promise<{ text: string }> {
    const excerpts = citations
      .map((c, i) => {
        const doc = c.source === "contract" ? c.documentId : "playbook";
        return `[${i + 1}] (${doc} · ${c.locator})\n${c.excerpt}`;
      })
      .join("\n\n");

    const system = [
      TRUSTED_SYSTEM_PREFIX,
      "Answer the user's legal-research question using ONLY the numbered excerpts.",
      "Do not invent clauses. If the excerpts are insufficient, say so briefly.",
      "Keep the answer concise (a short paragraph or bullet list).",
      "Reference excerpts as [1], [2], etc. Do not give legal advice.",
    ].join(" ");

    const user = [
      wrapUntrustedUserQuery(query),
      "",
      "<<<RETRIEVED_EXCERPTS>>>",
      excerpts,
      "<<<END_RETRIEVED_EXCERPTS>>>",
    ].join("\n");

    let assembled = "";
    const result = await this.completion.complete({
      system,
      user,
      onTextDelta: (delta) => {
        const clean = delta.replace(/\u0000/g, "");
        if (clean.length === 0) return;
        assembled += clean;
        emit({ type: "token", delta: clean });
      },
    });

    const text = (result.text || assembled).trim();
    return { text };
  }
}

function withScope(answer: RagAnswer): RagAnswer {
  return answer;
}
