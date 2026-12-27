import { useEffect, useRef, useState, type ReactNode } from "react";
import type { RagAnswer } from "../api/types";
import type { copy, UiLocale } from "../copy";
import { CitationBadge } from "./CitationBadge";
import {
  FileTextIcon,
  LayersIcon,
  LockIcon,
  SearchIcon,
  SendIcon,
  SparklesIcon,
} from "./Icons";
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
            <SparklesIcon size={14} />
            <span>{t.rag}</span>
          </p>
          <h2 className="ask-desk-title">{t.stepResearchTitle}</h2>
          <p className="ask-desk-hint">{t.ragHint}</p>
        </div>
        {documentTitle ? (
          <p className="ask-desk-scope" title={documentId}>
            <FileTextIcon size={14} />
            <span dir="auto">{documentTitle}</span>
          </p>
        ) : documentId ? (
          <p className="ask-desk-scope">
            <FileTextIcon size={14} />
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
          aria-pressed={effectiveScope === "contract"}
          disabled={!hasOpenContract || busy}
          onClick={() => setScope("contract")}
        >
          <LockIcon size={13} />
          <span>{t.askScopeContract}</span>
        </button>
        <button
          type="button"
          className={`ask-scope-btn ${effectiveScope === "library" ? "is-active" : ""}`}
          aria-pressed={effectiveScope === "library"}
          disabled={busy}
          onClick={() => setScope("library")}
        >
          <LayersIcon size={13} />
          <span>{t.askScopeLibrary}</span>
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
          <SendIcon size={15} className="rtl-flip" />
          <span>{busy ? t.authBusy : t.ask}</span>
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
            <div className="ask-answer-prose" dir={detectAnswerDir(result.answer, locale)}>
              <FormattedAnswer text={result.answer} />
            </div>
            {result.citations.length > 0 ? (
              <div className="ask-desk-answer-cites">
                {result.citations.map((c, i) => {
                  const showDocId =
                    c.source === "contract" && !/^upload-[0-9a-f-]{8,}$/i.test(c.documentId);
                  return (
                    <CitationBadge
                      key={c.chunkId}
                      index={i + 1}
                      label={
                        showDocId
                          ? `${c.documentId} · ${c.locator || c.chunkId}`
                          : c.locator || c.chunkId
                      }
                      hint={c.excerpt.slice(0, 140)}
                      target={{
                        chunkId: c.chunkId,
                        documentId: c.documentId,
                        locator: c.locator,
                        excerpt: c.excerpt,
                        source: c.source,
                      }}
                    />
                  );
                })}
              </div>
            ) : null}
          </article>
        ) : null}
        {!result && !busy ? (
          <div className="ask-desk-empty">
            <SearchIcon size={20} />
            <p>{t.askEmptyHint}</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function detectAnswerDir(text: string, fallback: UiLocale): "rtl" | "ltr" {
  const ar = (text.match(/[\u0600-\u06FF]/g) ?? []).length;
  const en = (text.match(/[A-Za-z]/g) ?? []).length;
  if (ar === 0 && en === 0) return fallback === "ar" ? "rtl" : "ltr";
  return ar >= en ? "rtl" : "ltr";
}

function renderInline(line: string): ReactNode[] {
  const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code key={idx} className="memo-inline-code">
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function FormattedAnswer({ text }: { text: string }) {
  const lines = text.trim().split(/\r?\n/);
  const blocks: ReactNode[] = [];
  let items: string[] = [];

  function flush(prefix: string): void {
    if (items.length === 0) return;
    blocks.push(
      <ul key={`${prefix}-ul`} className="ask-answer-list">
        {items.map((item, idx) => (
          <li key={idx}>{renderInline(item)}</li>
        ))}
      </ul>,
    );
    items = [];
  }

  lines.forEach((raw, idx) => {
    const line = raw.trim();
    if (!line) {
      flush(`b-${idx}`);
      return;
    }
    const bullet = /^[-*•]\s+(.+)$/.exec(line);
    if (bullet) {
      items.push(bullet[1]!);
      return;
    }
    flush(`p-${idx}`);
    blocks.push(
      <p key={`p-${idx}`} className="ask-answer-p">
        {renderInline(line.replace(/^#+\s*/, ""))}
      </p>,
    );
  });

  flush("end");
  return <>{blocks}</>;
}
