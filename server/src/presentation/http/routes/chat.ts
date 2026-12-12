import { Router } from "express";
import type { DirectRagUseCase, RagScope } from "../../../application/chat/direct-rag.js";
import type { StreamingAskUseCase } from "../../../application/chat/streaming-ask.js";

function parseScope(body: unknown, documentId: string): RagScope {
  const rawScope = (body as { scope?: unknown } | null)?.scope;
  if (rawScope === "library" || rawScope === "all") return "library";
  if (rawScope === "contract" || rawScope === "document") return "contract";
  return documentId.length > 0 ? "contract" : "library";
}

function parseAskBody(body: unknown): {
  query: string;
  documentId: string;
  scope: RagScope;
  language?: "ar" | "en";
} | { error: string; message: string } {
  const query = String((body as { query?: unknown; question?: unknown } | null)?.query
    ?? (body as { question?: unknown } | null)?.question
    ?? "").trim();
  if (query.length === 0) {
    return { error: "INVALID_INPUT", message: "query is required." };
  }
  const documentId =
    typeof (body as { documentId?: unknown } | null)?.documentId === "string"
      ? String((body as { documentId: string }).documentId).trim()
      : "";
  const scope = parseScope(body, documentId);
  if (scope === "contract" && documentId.length === 0) {
    return {
      error: "DOCUMENT_REQUIRED",
      message: "documentId is required when scope is contract (opened file only).",
    };
  }
  const languageRaw = (body as { language?: unknown } | null)?.language;
  const language = languageRaw === "ar" || languageRaw === "en" ? languageRaw : undefined;
  return {
    query,
    documentId,
    scope,
    ...(language ? { language } : {}),
  };
}

export function chatRouter(rag: DirectRagUseCase, streamingAsk?: StreamingAskUseCase): Router {
  const router = Router();

  router.post("/", async (req, res) => {
    const parsed = parseAskBody(req.body);
    if ("error" in parsed) {
      res.status(400).json({ error: parsed.error, message: parsed.message });
      return;
    }

    const wantsStream =
      Boolean(streamingAsk) &&
      (req.query.stream === "1" ||
        req.query.stream === "true" ||
        String(req.headers.accept ?? "").includes("text/event-stream"));

    const askInput = {
      query: parsed.query,
      scope: parsed.scope,
      ...(parsed.documentId ? { documentId: parsed.documentId } : {}),
      ...(parsed.language ? { language: parsed.language } : {}),
    };

    if (wantsStream && streamingAsk) {
      res.status(200);
      res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
      res.setHeader("Cache-Control", "no-cache, no-transform");
      res.setHeader("Connection", "keep-alive");
      res.flushHeaders?.();

      const write = (event: string, data: unknown): void => {
        res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      };

      try {
        await streamingAsk.askStream(askInput, (event) => {
          write(event.type, event);
        });
      } catch (err) {
        write("error", {
          type: "error",
          message: err instanceof Error ? err.message : String(err),
        });
      }
      res.end();
      return;
    }

    const result = await rag.ask(askInput);
    if (result.refused) {
      res.status(404).json({
        error:
          result.reason === "document_not_found"
            ? "DOCUMENT_NOT_FOUND"
            : result.reason === "document_required"
              ? "DOCUMENT_REQUIRED"
              : "NOT_ENOUGH_INFORMATION",
        refused: true,
        reason: result.reason ?? "not_enough_information",
        citations: result.citations,
        answer: "",
        scope: result.scope ?? parsed.scope,
        ...(parsed.documentId ? { documentId: parsed.documentId } : {}),
      });
      return;
    }

    res.json({
      ...result,
      scope: result.scope ?? parsed.scope,
      ...(parsed.documentId && parsed.scope === "contract" ? { documentId: parsed.documentId } : {}),
    });
  });

  return router;
}
