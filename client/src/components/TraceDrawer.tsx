import { useState } from "react";
import { ActivityIcon, ChevronDownIcon } from "./Icons";
import { focusRing } from "./ui";
import type { WorkflowSnapshot } from "../api/types";
import type { copy, UiLocale } from "../copy";

type T = (typeof copy)[UiLocale];

export function TraceDrawer({
  t,
  snapshot,
  liveTokens = 0,
  inline = false,
}: {
  t: T;
  snapshot: WorkflowSnapshot | null;
  liveTokens?: number;
  inline?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const traces = snapshot?.traces ?? [];
  const tools = traces.filter((tr) => tr.toolName);
  const latency = traces.reduce((sum, tr) => sum + tr.latencyMs, 0);
  const tokens = snapshot
    ? snapshot.tokenUsage.promptTokens + snapshot.tokenUsage.completionTokens
    : liveTokens;

  if (inline) {
    return (
      <div className="run-summary">
        <header className="run-summary-head">
          <h2 className="run-summary-title">
            <ActivityIcon size={15} />
            <span>{t.trace}</span>
          </h2>
          <p className="run-summary-hint">{t.traceHint}</p>
        </header>

        <div className="run-summary-stats">
          <div className="run-stat">
            <span className="run-stat-label">{t.tokens}</span>
            <span className="run-stat-value">{tokens.toLocaleString()}</span>
          </div>
          <div className="run-stat">
            <span className="run-stat-label">{t.tools}</span>
            <span className="run-stat-value">{tools.length}</span>
          </div>
          <div className="run-stat">
            <span className="run-stat-label">{t.latency}</span>
            <span className="run-stat-value">{latency > 999 ? `${(latency / 1000).toFixed(1)}s` : `${latency}ms`}</span>
          </div>
          <div className="run-stat run-stat-wide">
            <span className="run-stat-label">{t.runId}</span>
            <span className="run-stat-value run-stat-mono" title={snapshot?.runId}>
              {snapshot?.runId ? truncateId(snapshot.runId) : "—"}
            </span>
          </div>
        </div>

        <button
          type="button"
          className={`run-log-toggle ${focusRing}`}
          aria-expanded={logOpen}
          onClick={() => setLogOpen((v) => !v)}
        >
          <span className="run-log-toggle-label">
            <ChevronDownIcon size={15} className={`run-log-chevron ${logOpen ? "is-open" : ""}`} />
            <span>{logOpen ? t.traceHideLog : t.traceShowLog}</span>
          </span>
          <span className="run-log-count">{traces.length}</span>
        </button>

        {logOpen ? (
          traces.length === 0 ? (
            <p className="run-log-empty">{t.traceHint}</p>
          ) : (
            <ol className="run-log-list">
              {traces.map((tr, i) => (
                <li key={`${tr.at}-${i}`} className="run-log-item">
                  <div className="run-log-top">
                    <span className="run-log-step">{tr.step}</span>
                    <span className="run-log-ms">{tr.latencyMs}ms</span>
                  </div>
                  <p className="run-log-detail">
                    {tr.agentId ? <span>{tr.agentId}</span> : null}
                    {tr.toolName ? <span className="run-log-tool">{tr.toolName}</span> : null}
                    {tr.tokenUsage ? (
                      <span>
                        {tr.tokenUsage.promptTokens}+{tr.tokenUsage.completionTokens} {t.tokens}
                      </span>
                    ) : null}
                  </p>
                  {tr.error ? <p className="run-log-error">{tr.error}</p> : null}
                </li>
              ))}
            </ol>
          )
        ) : null}
      </div>
    );
  }

  return (
    <footer className="z-20 shrink-0 border-t border-line bg-surface/95 shadow-[0_-8px_24px_-16px_rgba(15,23,42,0.25)] backdrop-blur">
      <button
        type="button"
        className={`flex w-full items-center justify-between gap-3 px-4 py-2.5 text-start select-none hover:bg-surface-muted focus-visible:ring-inset ${focusRing}`}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="type-label text-ink">{t.trace}</span>
        <span className="type-caption flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-muted">
          <span>
            {t.runId}: {snapshot?.runId ?? "—"}
          </span>
          <span>
            {t.tokens}: {tokens}
          </span>
          <span>
            {t.tools}: {tools.length}
          </span>
          <span>
            {t.latency}: {latency}ms
          </span>
        </span>
      </button>
      {open ? (
        <div className="type-ui max-h-52 overflow-y-auto border-t border-line px-4 py-3">
          <ol className="type-caption space-y-2 font-mono text-body">
            {traces.length === 0 ? (
              <li>{t.traceHint}</li>
            ) : (
              traces.map((tr, i) => (
                <li key={`${tr.at}-${i}`} className="rounded-sm border border-line bg-surface-muted px-2.5 py-2">
                  {tr.at} · {tr.step}
                  {tr.agentId ? ` · ${tr.agentId}` : ""}
                  {tr.toolName ? ` · ${tr.toolName}` : ""} · {tr.latencyMs}ms
                  {tr.tokenUsage ? ` · ${tr.tokenUsage.promptTokens}+${tr.tokenUsage.completionTokens} ${t.tokens}` : ""}
                  {tr.error ? ` · ${tr.error}` : ""}
                </li>
              ))
            )}
          </ol>
        </div>
      ) : null}
    </footer>
  );
}

function truncateId(id: string): string {
  if (id.length <= 18) return id;
  return `${id.slice(0, 8)}…${id.slice(-6)}`;
}
