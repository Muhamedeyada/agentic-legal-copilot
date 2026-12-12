import { useState } from "react";
import type { RagAnswer } from "../api/types";
import type { copy, UiLocale } from "../copy";
import { CitationBadge } from "./CitationBadge";
import { Skeleton } from "./Skeleton";
import { accentBtn, fieldClass } from "./ui";

type T = (typeof copy)[UiLocale];

export function RagChat({
  t,
  locale,
  documentId,
  documentTitle,
  onAsk,
  result,
  busy,
  compact = false,
}: {
  t: T;
  locale: UiLocale;
  documentId?: string;
  documentTitle?: string;
  onAsk: (query: string) => void;
  result: RagAnswer | null;
  busy: boolean;
  compact?: boolean;
}) {
  const [query, setQuery] = useState("");

  function submit(): void {
    if (!query.trim() || busy) return;
    onAsk(query.trim());
  }

  return (
    <div className={`ask-desk ${compact ? "is-compact" : ""}`}>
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
          <p className="ask-desk-scope">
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
            placeholder={t.askPlaceholder}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
          />
        </label>
        <button type="submit" disabled={busy || query.trim().length === 0} className={`${accentBtn} ask-desk-submit`}>
          <i className="fa fa-paper-plane" aria-hidden="true" />
          {busy ? t.authBusy : t.ask}
        </button>
      </form>

      <div className="ask-desk-result" aria-live="polite">
        {busy ? (
          <div className="ask-desk-loading">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="h-4 w-4/6" />
          </div>
        ) : null}
        {result?.refused ? <p className="ask-desk-refused">{t.refused}</p> : null}
        {result && !result.refused && !busy ? (
          <article className="ask-desk-answer">
            <p className="ask-desk-answer-label">{t.askAnswer}</p>
            <pre className="ask-desk-answer-body">{result.answer}</pre>
            {result.citations.length > 0 ? (
              <div className="ask-desk-answer-cites">
                {result.citations.map((c, i) => (
                  <CitationBadge
                    key={c.chunkId}
                    index={i + 1}
                    label={c.locator || c.chunkId}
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
