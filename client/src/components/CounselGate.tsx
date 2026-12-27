import { useEffect, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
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
import {
  BookOpenIcon,
  CheckIcon,
  DownloadIcon,
  EditIcon,
  MaximizeIcon,
  PrinterIcon,
  ShieldCheckIcon,
  XIcon,
} from "./Icons";
import { approveTone, approvedBadge, ghostBtn, primaryTone, tone } from "./ui";

type T = (typeof copy)[UiLocale];
type ViewMode = "read" | "edit";

export interface MemoApprovalControls {
  busy: boolean;
  canDecide: boolean;
  onApprove: () => void;
  onEditApprove: () => void;
}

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
  approval?: MemoApprovalControls;
}

function detectMemoDirection(text: string, fallback: UiLocale): { dir: "rtl" | "ltr"; lang: UiLocale } {
  const ar = (text.match(/[\u0600-\u06FF]/g) ?? []).length;
  const en = (text.match(/[A-Za-z]/g) ?? []).length;
  if (ar === 0 && en === 0) {
    return { dir: fallback === "ar" ? "rtl" : "ltr", lang: fallback };
  }
  return ar > en ? { dir: "rtl", lang: "ar" } : { dir: "ltr", lang: "en" };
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
  approval,
}: Props) {
  const auth = useAuth();
  const [draftFlash, setDraftFlash] = useState(false);
  const [mode, setMode] = useState<ViewMode>("read");
  const [modalOpen, setModalOpen] = useState(false);
  const awaiting = snapshot?.state === "AWAITING_APPROVAL";
  const memo = snapshot?.memo;
  const approved = Boolean(snapshot?.state === "COMPLETED" && memo?.approvedByCounsel);
  const rejected = Boolean(snapshot?.state === "COMPLETED" && snapshot.rejectionReason);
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

  useEffect(() => {
    if (!modalOpen) return;
    function onKeyDown(e: KeyboardEvent): void {
      if (e.key === "Escape") setModalOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalOpen]);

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

  const displayBody = draft || memo?.bodyEn || memo?.bodyAr || "";
  const { dir, lang: memoLang } = detectMemoDirection(displayBody, locale);
  const signerName = counselId || auth.user?.displayName || "";

  return (
    <>
      <div className="memo-desk">
        <header className="memo-desk-toolbar">
          <div className="memo-desk-heading">
            <p className="memo-desk-kicker">
              <BookOpenIcon size={13} />
              <span>{t.memoTitle}</span>
            </p>
            <h2 className="memo-desk-title" dir="auto">
              {contractTitle}
            </h2>
          </div>

          <div className="memo-desk-actions">
            {isCounsel && !drafting ? (
              <div className="memo-mode-switch" role="tablist" aria-label={t.memoTitle}>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "read"}
                  className={`memo-mode-btn ${mode === "read" ? "is-active" : ""}`}
                  onClick={() => setMode("read")}
                >
                  {t.memoModeRead}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "edit"}
                  className={`memo-mode-btn ${mode === "edit" ? "is-active" : ""}`}
                  onClick={() => setMode("edit")}
                >
                  {t.memoModeEdit}
                </button>
              </div>
            ) : null}

            <button
              type="button"
              disabled={!displayBody && !drafting}
              className="memo-expand-btn"
              onClick={() => setModalOpen(true)}
            >
              <MaximizeIcon size={14} />
              <span>{t.memoOpenPopup}</span>
            </button>

            <CopyButton text={displayBody} label={t.copyMemo} copiedLabel={t.copied} />

            <button type="button" disabled={!memo} className={ghostBtn} onClick={() => window.print()}>
              <PrinterIcon size={14} />
              <span>{t.printPdf}</span>
            </button>

            <button type="button" disabled={!approved} className={ghostBtn} onClick={exportMemo}>
              <DownloadIcon size={14} />
              <span>{t.exportMemo}</span>
            </button>
          </div>
        </header>

        <div className="memo-desk-scroll">
          {awaiting ? (
            <p className={`memo-desk-banner ${tone.warning.box} ${tone.warning.text}`}>{t.awaitingHelp}</p>
          ) : approved ? (
            <p className={`memo-desk-banner ${tone.success.box} ${tone.success.text}`}>{t.completed}</p>
          ) : rejected && snapshot?.rejectionReason ? (
            <p className={`memo-desk-banner ${tone.danger.box} ${tone.danger.text}`}>
              {t.rejected}: {snapshot.rejectionReason}
            </p>
          ) : null}

          {drafting && !memo ? (
            <div className="px-5 pt-3">
              <div className="skeleton-bar" aria-hidden="true">
                <span className="skeleton-bar-fill" />
              </div>
            </div>
          ) : null}

          <MemoCitations memo={memo} />

          <div className="memo-desk-editor">
            {drafting && !memo ? (
              <LiveDraft t={t} locale={locale} liveMemo={liveMemo} />
            ) : mode === "edit" && isCounsel ? (
              <label className="memo-desk-field">
                <span className="memo-desk-field-label">{t.editBody}</span>
                <textarea
                  id="counsel-memo-draft"
                  className={`memo-desk-textarea ${draftFlash ? "clause-flash" : ""}`}
                  dir={dir}
                  value={draft}
                  onChange={(e) => onDraftChange(e.target.value)}
                  placeholder={memo?.bodyEn ?? memo?.bodyAr ?? ""}
                />
              </label>
            ) : (
              <article
                className={`memo-sheet ${draftFlash ? "clause-flash" : ""}`}
                dir={dir}
                lang={memoLang}
              >
                <div className="memo-sheet-head">
                  <span className="memo-sheet-meta">
                    <ShieldCheckIcon size={14} />
                    <span>{isCounsel ? signerName || t.counselDesk : t.authAnalystDraftHint}</span>
                  </span>
                  <button
                    type="button"
                    className="memo-sheet-open-link"
                    onClick={() => setModalOpen(true)}
                  >
                    <MaximizeIcon size={13} />
                    <span>{t.memoOpenPopup}</span>
                  </button>
                </div>
                <FormattedMemo text={displayBody} emptyLabel={t.memoStreaming} />
              </article>
            )}
          </div>
        </div>
      </div>

      {modalOpen && typeof document !== "undefined"
        ? createPortal(
            <div
              className="memo-modal-backdrop"
              role="presentation"
              onClick={(e) => {
                if (e.target === e.currentTarget) setModalOpen(false);
              }}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="memo-modal-title"
                className="memo-modal-dialog"
              >
                <header className="memo-modal-head">
                  <div className="memo-modal-head-copy">
                    <div className="memo-modal-badges">
                      <span className="memo-desk-kicker">
                        <BookOpenIcon size={13} />
                        <span>{t.memoTitle}</span>
                      </span>
                      {approved ? (
                        <span className={`memo-modal-status ${approvedBadge}`}>
                          <CheckIcon size={12} />
                          <span>{t.completed}</span>
                        </span>
                      ) : awaiting ? (
                        <span className={`memo-modal-status ${tone.warning.box} ${tone.warning.text}`}>
                          {t.waiting}
                        </span>
                      ) : rejected ? (
                        <span className={`memo-modal-status ${tone.danger.box} ${tone.danger.text}`}>
                          {t.rejected}
                        </span>
                      ) : null}
                    </div>
                    <h2 id="memo-modal-title" className="memo-modal-title" dir="auto">
                      {contractTitle}
                    </h2>
                  </div>

                  <div className="memo-modal-head-actions">
                    {isCounsel && !drafting ? (
                      <div className="memo-mode-switch" role="tablist" aria-label={t.memoTitle}>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={mode === "read"}
                          className={`memo-mode-btn ${mode === "read" ? "is-active" : ""}`}
                          onClick={() => setMode("read")}
                        >
                          {t.memoModeRead}
                        </button>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={mode === "edit"}
                          className={`memo-mode-btn ${mode === "edit" ? "is-active" : ""}`}
                          onClick={() => setMode("edit")}
                        >
                          {t.memoModeEdit}
                        </button>
                      </div>
                    ) : null}

                    <CopyButton text={displayBody} label={t.copyMemo} copiedLabel={t.copied} />

                    <button type="button" disabled={!memo} className={ghostBtn} onClick={() => window.print()}>
                      <PrinterIcon size={14} />
                      <span>{t.printPdf}</span>
                    </button>

                    <button type="button" disabled={!approved} className={ghostBtn} onClick={exportMemo}>
                      <DownloadIcon size={14} />
                      <span>{t.exportMemo}</span>
                    </button>

                    <button
                      type="button"
                      className="memo-modal-close"
                      aria-label={t.memoClosePopup}
                      onClick={() => setModalOpen(false)}
                    >
                      <XIcon size={18} />
                    </button>
                  </div>
                </header>

                <div className="memo-modal-body">
                  <MemoCitations memo={memo} />

                  {drafting && !memo ? (
                    <LiveDraft t={t} locale={locale} liveMemo={liveMemo} />
                  ) : mode === "edit" && isCounsel ? (
                    <textarea
                      className="memo-modal-textarea"
                      dir={dir}
                      value={draft}
                      onChange={(e) => onDraftChange(e.target.value)}
                      placeholder={memo?.bodyEn ?? memo?.bodyAr ?? ""}
                    />
                  ) : (
                    <article className="memo-modal-article" dir={dir} lang={memoLang}>
                      <FormattedMemo text={displayBody} emptyLabel={t.memoStreaming} />
                    </article>
                  )}
                </div>

                <footer className="memo-modal-foot">
                  <div className="memo-modal-signer">
                    <span className="memo-desk-field-label">{t.counselId}</span>
                    <span className="memo-modal-signer-val">
                      {isCounsel ? signerName || t.counselDesk : t.authCounselOnly}
                    </span>
                  </div>

                  <div className="memo-modal-foot-actions">
                    {awaiting && approval?.canDecide ? (
                      <>
                        <button
                          type="button"
                          disabled={approval.busy || draft.trim().length === 0}
                          className={`${primaryTone} memo-modal-action-btn`}
                          onClick={() => {
                            approval.onEditApprove();
                            setModalOpen(false);
                          }}
                        >
                          <EditIcon size={14} />
                          <span>{t.editApprove}</span>
                        </button>
                        <button
                          type="button"
                          disabled={approval.busy}
                          className={`${approveTone} memo-modal-action-btn`}
                          onClick={() => {
                            approval.onApprove();
                            setModalOpen(false);
                          }}
                        >
                          <CheckIcon size={14} />
                          <span>{t.approve}</span>
                        </button>
                      </>
                    ) : null}
                    <button type="button" className={ghostBtn} onClick={() => setModalOpen(false)}>
                      {t.memoClosePopup}
                    </button>
                  </div>
                </footer>
              </div>
            </div>,
            document.body,
          )
        : null}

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

function FormattedMemo({ text, emptyLabel }: { text: string; emptyLabel: string }) {
  const trimmed = text.trim();
  if (!trimmed) {
    return <p className="memo-prose-empty">{emptyLabel}</p>;
  }

  const lines = trimmed.split(/\r?\n/);
  const blocks: ReactNode[] = [];
  let listItems: string[] = [];

  function flushList(keyPrefix: string): void {
    if (listItems.length === 0) return;
    blocks.push(
      <ul key={`${keyPrefix}-list`} className="memo-prose-list">
        {listItems.map((item, idx) => (
          <li key={idx}>{renderInline(item)}</li>
        ))}
      </ul>,
    );
    listItems = [];
  }

  lines.forEach((raw, idx) => {
    const line = raw.trim();
    if (!line) {
      flushList(`b-${idx}`);
      return;
    }
    if (/^[-*_]{3,}$/.test(line)) {
      flushList(`hr-${idx}`);
      blocks.push(<hr key={`hr-${idx}`} className="memo-prose-hr" />);
      return;
    }
    const hMatch = /^(#{1,3})\s+(.+)$/.exec(line);
    if (hMatch) {
      flushList(`h-${idx}`);
      const level = hMatch[1]!.length;
      const content = renderInline(hMatch[2]!);
      if (level === 1) {
        blocks.push(
          <h3 key={`h-${idx}`} className="memo-prose-h1">
            {content}
          </h3>,
        );
      } else if (level === 2) {
        blocks.push(
          <h4 key={`h-${idx}`} className="memo-prose-h2">
            {content}
          </h4>,
        );
      } else {
        blocks.push(
          <h5 key={`h-${idx}`} className="memo-prose-h3">
            {content}
          </h5>,
        );
      }
      return;
    }
    const bulletMatch = /^[-*•]\s+(.+)$/.exec(line);
    if (bulletMatch) {
      listItems.push(bulletMatch[1]!);
      return;
    }
    flushList(`p-${idx}`);
    blocks.push(
      <p key={`p-${idx}`} className="memo-prose-p">
        {renderInline(line)}
      </p>,
    );
  });

  flushList("end");

  return <div className="memo-prose">{blocks}</div>;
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
      <div ref={scroller} dir={preferAr ? "rtl" : "ltr"} className="memo-desk-stream-body">
        {text}
        <span className="typing-caret" aria-hidden="true" />
      </div>
    </div>
  );
}

function MemoCitations({ memo }: { memo?: ReviewMemo }) {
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
