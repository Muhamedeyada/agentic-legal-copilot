import { useEffect, useRef, useState } from "react";
import type { RagAnswer } from "../api/types";
import type { copy, UiLocale } from "../copy";
import { CitationBadge } from "./CitationBadge";
import { Skeleton } from "./Skeleton";
import { accentBtn, fieldClass } from "./ui";

type T = (typeof copy)[UiLocale];

export type AskScope = "contract" | "library";

export function RagChat({
  t,
  locale,
  documentId,
  documentTitle,
  onAsk,
  result,
  busy,
  streamText = "",
  streamPhase = "idle",
  compact = false,
  defaultScope = "contract",
}: {
  t: T;
  locale: UiLocale;
  documentId?: string;
  documentTitle?: string;
  onAsk: (query: string, scope: AskScope) => void;
  result: RagAnswer | null;
  busy: boolean;
  streamText?: string;
  streamPhase?: "idle" | "retrieving" | "generating";
  compact?: boolean;
  defaultScope?: AskScope;
}) {
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<AskScope>(() =>
    defaultScope === "library" || !documentId ? "library" : "contract",
  );
  const streamRef = useRef<HTMLPreElement>(null);

  const hasOpenContract = Boolean(documentId);
  const effectiveScope: AskScope =
    scope === "contract" && !hasOpenContract ? "library" : scope;
  const canAsk = query.trim().length > 0 && !busy && (effectiveScope === "library" || hasOpenContract);
  const showLive = busy && (streamPhase !== "idle" || streamText.length > 0);
  const liveBody = streamText.length > 0 ? streamText : result && !result.refused ? result.answer : "";

  useEffect(() => {
    const el = streamRef.current;
    if (el && busy) el.scrollTop = el.scrollHeight;
  }, [streamText, busy]);

  function submit(): void {
    if (!canAsk) return;
    onAsk(query.trim(), effectiveScope);
  }

  return (
    <div className={`ask-desk ${compact ? "is-compact" : ""} ${busy ? "is-streaming" : ""}`}>
      <header className="ask-desk-head">
        <div>
          <p className="ask-desk-kicker">
            <i className="fa fa-comments" aria-hidden="true" />
            {t.rag}
          </p>
          <h2 className="ask-desk-title">{t.stepResearchTitle}</h2>
          <p className="ask-desk-hint">{t.ragHint}</p>
        </div>
        {documentTitle ? (
          <p className="ask-desk-scope" title={documentId}>
            <i className="fa fa-file-text-o" aria-hidden="true" />
            <span dir="auto">{documentTitle}</span>
          </p>
        ) : documentId ? (
          <p className="ask-desk-scope">
            <i className="fa fa-file-text-o" aria-hidden="true" />
            <span>{documentId}</span>
          </p>
        ) : (
          <p className="ask-desk-scope is-muted">{t.stepResearchNoDoc}</p>
        )}
      </header>

      <div className="ask-scope-toggle" role="group" aria-label={t.askScopeLabel}>
        <button
          type="button"
          className={`ask-scope-btn ${effectiveScope === "contract" ? "is-active" : ""}`}
          disabled={!hasOpenContract || busy}
          onClick={() => setScope("contract")}
        >
          <i className="fa fa-lock" aria-hidden="true" />
          {t.askScopeContract}
        </button>
        <button
          type="button"
          className={`ask-scope-btn ${effectiveScope === "library" ? "is-active" : ""}`}
          disabled={busy}
          onClick={() => setScope("library")}
        >
          <i className="fa fa-files-o" aria-hidden="true" />
          {t.askScopeLibrary}
        </button>
      </div>
      <p className="ask-scope-note">
        {effectiveScope === "contract" ? t.askScopeContractHint : t.askScopeLibraryHint}
      </p>

      <form
        className="ask-desk-form"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <label className="ask-desk-input-wrap">
          <span className="sr-only">{t.rag}</span>
          <textarea
            className={`ask-desk-input ${fieldClass}`}
            value={query}
            rows={compact ? 2 : 3}
            dir={locale === "ar" ? "rtl" : "ltr"}
            placeholder={
              effectiveScope === "contract" && !hasOpenContract
                ? t.askNeedsDocument
                : t.askPlaceholder
            }
            disabled={busy || (effectiveScope === "contract" && !hasOpenContract)}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
          />
        </label>
        <button type="submit" disabled={!canAsk} className={`${accentBtn} ask-desk-submit`}>
          <i className="fa fa-paper-plane" aria-hidden="true" />
          {busy ? t.authBusy : t.ask}
        </button>
      </form>

      <div className="ask-desk-result" aria-live="polite">
        {showLive ? (
          <article className="ask-desk-answer is-live" aria-busy="true">
            <p className="ask-desk-answer-label ask-stream-status" role="status">
              <span className="ask-stream-pulse" aria-hidden="true" />
              {streamPhase === "retrieving"
                ? t.askStreamingRetrieve
                : streamPhase === "generating" || streamText.length > 0
                  ? t.askStreamingGenerate
                  : t.authBusy}
            </p>
            {streamText.length === 0 && streamPhase === "retrieving" ? (
              <div className="ask-desk-loading">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
                <Skeleton className="h-4 w-4/6" />
              </div>
            ) : (
              <pre
                ref={streamRef}
                className="ask-desk-answer-body ask-desk-stream-body"
                dir={locale === "ar" ? "rtl" : "ltr"}
              >
                {liveBody}
                <span className="typing-caret" aria-hidden="true" />
              </pre>
            )}
          </article>
        ) : null}

        {!busy && result?.refused ? <p className="ask-desk-refused">{t.refused}</p> : null}
        {!busy && result && !result.refused ? (
          <article className="ask-desk-answer">
            <p className="ask-desk-answer-label">{t.askAnswer}</p>
            <pre className="ask-desk-answer-body">{result.answer}</pre>
            {result.citations.length > 0 ? (
              <div className="ask-desk-answer-cites">
                {result.citations.map((c, i) => (
                  <CitationBadge
                    key={c.chunkId}
                    index={i + 1}
                    label={
                      c.source === "contract"
                        ? `${c.documentId} · ${c.locator || c.chunkId}`
                        : c.locator || c.chunkId
                    }
                    hint={c.excerpt.slice(0, 120)}
                    target={{
                      chunkId: c.chunkId,
                      documentId: c.documentId,
                      locator: c.locator,
                      excerpt: c.excerpt,
                      source: c.source,
                    }}
                  />
                ))}
              </div>
            ) : null}
          </article>
        ) : null}
        {!result && !busy ? (
          <div className="ask-desk-empty">
            <i className="fa fa-lightbulb-o" aria-hidden="true" />
            <p>{t.askEmptyHint}</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
