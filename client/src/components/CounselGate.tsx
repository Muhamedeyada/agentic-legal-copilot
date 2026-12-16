import { useEffect, useRef, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import { createPortal } from "react-dom";
import type { LiveMemo, ReviewMemo, RiskFinding, WorkflowSnapshot } from "../api/types";
import type { copy, UiLocale } from "../copy";
import { useAuth } from "../context/AuthContext";
import { buildMemoMarkdown, downloadTextFile } from "../lib/export-memo";
import { mergeMemoWithInserts } from "../lib/playbook-insert";
import { canDecideMemo } from "../lib/roles";
import { CopyButton } from "./CopyButton";
import { PrintMemo } from "./PrintMemo";
import { CitationBadge } from "./CitationBadge";
import { Skeleton } from "./Skeleton";
import { ghostBtn, tone } from "./ui";

type T = (typeof copy)[UiLocale];

interface Props {
  t: T;
  locale: UiLocale;
  snapshot: WorkflowSnapshot | null;
  contractTitle: string;
  findings: RiskFinding[];
  drafting: boolean;
  liveMemo: LiveMemo;
  draft: string;
  onDraftChange: Dispatch<SetStateAction<string>>;
  draftPulse: number;
  counselId: string;
}

export function CounselGate({
  t,
  locale,
  snapshot,
  contractTitle,
  findings,
  drafting,
  liveMemo,
  draft,
  onDraftChange,
  draftPulse,
  counselId,
}: Props) {
  const auth = useAuth();
  const [draftFlash, setDraftFlash] = useState(false);
  const awaiting = snapshot?.state === "AWAITING_APPROVAL";
  const memo = snapshot?.memo;
  const approved = Boolean(snapshot?.state === "COMPLETED" && memo?.approvedByCounsel);
  const isCounsel = canDecideMemo(auth.user?.role);

  useEffect(() => {
    if (!memo) {
      return;
    }
    const next = locale === "ar" ? (memo.bodyAr ?? memo.bodyEn ?? "") : (memo.bodyEn ?? memo.bodyAr ?? "");
    onDraftChange((prev) => mergeMemoWithInserts(next, prev, t.redlineInsertHeading));
  }, [memo, locale, onDraftChange, t.redlineInsertHeading]);

  useEffect(() => {
    if (draftPulse === 0) {
      return;
    }
    setDraftFlash(true);
    const id = window.setTimeout(() => setDraftFlash(false), 1100);
    return () => window.clearTimeout(id);
  }, [draftPulse]);

  function exportMemo(): void {
    if (!snapshot || !memo || !memo.approvedByCounsel) {
      return;
    }
    const exportedAt = new Date().toISOString();
    const markdown = buildMemoMarkdown({
      snapshot,
      memo,
      contractTitle,
      counselId,
      exportedAt,
    });
    const safeId = snapshot.contractId.replace(/[^\w.-]+/g, "_");
    downloadTextFile(`${safeId}-approved-memo.md`, markdown);
  }

  return (
    <>
      <div className="memo-desk">
        <header className="memo-desk-toolbar">
          <div>
            <p className="memo-desk-kicker">{t.memoTitle}</p>
            <h2 className="memo-desk-title">{contractTitle}</h2>
          </div>
          <div className="memo-desk-actions">
            <CopyButton text={draft} label={t.copyMemo} copiedLabel={t.copied} />
            <button type="button" disabled={!memo} className={ghostBtn} onClick={() => window.print()}>
              <i className="fa fa-print" aria-hidden="true" /> {t.printPdf}
            </button>
            <button type="button" disabled={!approved} className={ghostBtn} onClick={exportMemo}>
              <i className="fa fa-download" aria-hidden="true" /> {t.exportMemo}
            </button>
          </div>
        </header>

        {awaiting ? (
          <p className={`memo-desk-banner ${tone.warning.box} ${tone.warning.text}`}>{t.awaitingHelp}</p>
        ) : approved ? (
          <p className={`memo-desk-banner ${tone.success.box} ${tone.success.text}`}>{t.completed}</p>
        ) : snapshot?.rejectionReason ? (
          <p className={`memo-desk-banner ${tone.danger.box} ${tone.danger.text}`}>
            {t.rejected}: {snapshot.rejectionReason}
          </p>
        ) : null}

        {drafting && !memo ? (
          <div className="skeleton-bar" aria-hidden="true">
            <span className="skeleton-bar-fill" />
          </div>
        ) : null}

        <MemoBody memo={memo} />

        <div className="memo-desk-editor">
          {drafting && !memo ? (
            <LiveDraft t={t} locale={locale} liveMemo={liveMemo} />
          ) : (
            <label className="memo-desk-field">
              <span className="memo-desk-field-label">
                {t.editBody}
                {!isCounsel ? <span className="memo-desk-field-note">{t.authAnalystDraftHint}</span> : null}
              </span>
              <textarea
                id="counsel-memo-draft"
                className={`memo-desk-textarea ${draftFlash ? "clause-flash" : ""}`}
                dir={locale === "ar" ? "rtl" : "ltr"}
                value={draft}
                readOnly={!isCounsel}
                onChange={(e) => {
                  if (isCounsel) onDraftChange(e.target.value);
                }}
                placeholder={memo?.bodyEn ?? memo?.bodyAr ?? ""}
              />
            </label>
          )}
        </div>

        <footer className="memo-desk-footer">
          <div className="memo-desk-signer">
            <span className="memo-desk-field-label">{t.counselId}</span>
            {isCounsel ? (
              <p className="memo-desk-signer-name">{counselId || auth.user?.displayName || ""}</p>
            ) : (
              <p className="memo-desk-field-note">{t.authCounselOnly}</p>
            )}
          </div>
        </footer>
      </div>

      {typeof document !== "undefined"
        ? createPortal(
            <PrintMemo
              t={t}
              locale={locale}
              snapshot={snapshot}
              contractTitle={contractTitle}
              counselId={counselId}
              findings={findings}
            />,
            document.body,
          )
        : null}
    </>
  );
}

function LiveDraft({ t, locale, liveMemo }: { t: T; locale: UiLocale; liveMemo: LiveMemo }) {
  const scroller = useRef<HTMLDivElement>(null);
  const preferAr = locale === "ar" ? liveMemo.bodyAr.length > 0 : liveMemo.bodyEn.length === 0;
  const text = preferAr ? liveMemo.bodyAr : liveMemo.bodyEn;

  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [text]);

  if (text.length === 0) {
    return (
      <div className="memo-desk-streaming space-y-2">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-11/12" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }
  return (
    <div className="memo-desk-streaming" aria-busy="true">
      <p role="status" className="memo-desk-kicker">
        {t.memoStreaming}
      </p>
      <div
        ref={scroller}
        dir={preferAr ? "rtl" : "ltr"}
        className="memo-desk-stream-body"
      >
        {text}
        <span className="typing-caret" aria-hidden="true" />
      </div>
    </div>
  );
}

function MemoBody({ memo }: { memo?: ReviewMemo }) {
  if (!memo || memo.citations.length === 0) {
    return null;
  }
  return (
    <div className="memo-desk-citations">
      {memo.citations.map((c, i) => (
        <CitationBadge
          key={c.id}
          index={i + 1}
          label={c.locator || c.id}
          hint={c.excerpt.slice(0, 120)}
          target={{ id: c.id, locator: c.locator, excerpt: c.excerpt, source: c.source }}
        />
      ))}
    </div>
  );
}
