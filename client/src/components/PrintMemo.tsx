import type { ReactNode } from "react";
import type { RiskFinding, WorkflowSnapshot } from "../api/types";
import type { copy, UiLocale } from "../copy";
import { cleanContractDisplayName } from "../lib/export-memo";

type T = (typeof copy)[UiLocale];

function detectDir(text: string, fallback: UiLocale): "rtl" | "ltr" {
  const ar = (text.match(/[\u0600-\u06FF]/g) ?? []).length;
  const en = (text.match(/[A-Za-z]/g) ?? []).length;
  if (ar === 0 && en === 0) return fallback === "ar" ? "rtl" : "ltr";
  return ar > en ? "rtl" : "ltr";
}

function formatDate(iso: string | undefined, locale: UiLocale): string {
  const date = iso ? new Date(iso) : new Date();
  if (Number.isNaN(date.getTime())) return new Date().toLocaleDateString();
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(date);
}

function renderInline(line: string): ReactNode[] {
  const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return <code key={idx}>{part.slice(1, -1)}</code>;
    }
    return <span key={idx}>{part}</span>;
  });
}

function PrintFormattedBody({ text }: { text: string }) {
  const lines = text.trim().split(/\r?\n/);
  const blocks: ReactNode[] = [];
  let items: string[] = [];

  function flush(key: string): void {
    if (items.length === 0) return;
    blocks.push(
      <ul key={`${key}-ul`} className="print-list">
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
    if (/^[-*_]{3,}$/.test(line)) {
      flush(`hr-${idx}`);
      blocks.push(<hr key={`hr-${idx}`} className="print-hr" />);
      return;
    }
    const heading = /^(#{1,3})\s+(.+)$/.exec(line);
    if (heading) {
      flush(`h-${idx}`);
      const level = heading[1]!.length;
      const content = renderInline(heading[2]!);
      if (level === 1) {
        blocks.push(
          <h3 key={`h-${idx}`} className="print-h1">
            {content}
          </h3>,
        );
      } else {
        blocks.push(
          <h4 key={`h-${idx}`} className="print-h2">
            {content}
          </h4>,
        );
      }
      return;
    }
    const bullet = /^[-*•]\s+(.+)$/.exec(line);
    if (bullet) {
      items.push(bullet[1]!);
      return;
    }
    flush(`p-${idx}`);
    blocks.push(
      <p key={`p-${idx}`} className="print-p">
        {renderInline(line)}
      </p>,
    );
  });

  flush("end");
  return <div className="print-body">{blocks}</div>;
}

export function PrintMemo({
  t,
  locale,
  snapshot,
  contractTitle,
  counselId,
  findings,
  draft,
}: {
  t: T;
  locale: UiLocale;
  snapshot: WorkflowSnapshot | null;
  contractTitle: string;
  counselId: string;
  findings: readonly RiskFinding[];
  draft?: string;
}) {
  const memo = snapshot?.memo;
  if (!snapshot || !memo) {
    return null;
  }

  const approved = snapshot.state === "COMPLETED" && Boolean(memo.approvedByCounsel);
  const rejected = snapshot.state === "COMPLETED" && Boolean(snapshot.rejectionReason);
  const statusText = approved ? t.completed : rejected ? t.rejected : t.waiting;
  const statusClass = approved ? "is-approved" : rejected ? "is-rejected" : "is-pending";

  const cleanTitle = cleanContractDisplayName(contractTitle);
  const showRefId = !/^upload-[0-9a-f-]{8,}$/i.test(snapshot.contractId);

  const primaryBody =
    draft && draft.trim().length > 0
      ? draft
      : locale === "ar"
        ? (memo.bodyAr ?? memo.bodyEn ?? "")
        : (memo.bodyEn ?? memo.bodyAr ?? "");
  const primaryDir = detectDir(primaryBody, locale);

  const secondaryBody =
    memo.bodyEn && memo.bodyAr
      ? primaryDir === "rtl"
        ? memo.bodyEn
        : memo.bodyAr
      : "";
  const secondaryLabel = primaryDir === "rtl" ? "English Version" : "النسخة العربية";
  const secondaryDir = primaryDir === "rtl" ? "ltr" : "rtl";
  const showSecondary =
    secondaryBody.trim().length > 0 && secondaryBody.trim() !== primaryBody.trim();

  const critical = findings.filter((f) => f.severity === "critical").length;
  const high = findings.filter((f) => f.severity === "high").length;
  const omitted = findings.filter((f) => f.omitted).length;
  const formattedDate = formatDate(snapshot.updatedAt, locale);

  return (
    <article
      id="print-report"
      lang={locale}
      dir={locale === "ar" ? "rtl" : "ltr"}
      aria-hidden="true"
    >
      <header className="print-brand">
        <div className="print-brand-top">
          <div>
            <p className="print-kicker">{t.product} · {t.counselDesk}</p>
            <h1 className="print-title">{t.printTitle}</h1>
            <p className="print-sub" dir="auto">{cleanTitle}</p>
          </div>
          <span className={`print-status-pill ${statusClass}`}>{statusText}</span>
        </div>
      </header>

      <table className="print-meta">
        <tbody>
          <tr>
            <th>{t.selectContract}</th>
            <td dir="auto">
              {cleanTitle}
              {showRefId ? ` (${snapshot.contractId})` : ""}
            </td>
          </tr>
          <tr>
            <th>{t.printStatus}</th>
            <td>{statusText}</td>
          </tr>
          <tr>
            <th>{t.counselId}</th>
            <td>{counselId || "—"}</td>
          </tr>
          <tr>
            <th>{t.risks}</th>
            <td>
              {t.severity.critical}: {critical} · {t.severity.high}: {high} · {t.omission}: {omitted}
            </td>
          </tr>
          <tr>
            <th>{t.printDate}</th>
            <td>{formattedDate}</td>
          </tr>
        </tbody>
      </table>

      <section className="print-section" dir={primaryDir} lang={primaryDir === "rtl" ? "ar" : "en"}>
        <h2 className="print-section-title">{t.memoTitle}</h2>
        <PrintFormattedBody text={primaryBody} />
      </section>

      {showSecondary ? (
        <section className="print-section" dir={secondaryDir} lang={secondaryDir === "rtl" ? "ar" : "en"}>
          <h2 className="print-section-title">{secondaryLabel}</h2>
          <PrintFormattedBody text={secondaryBody} />
        </section>
      ) : null}

      {memo.citations.length > 0 ? (
        <section className="print-section">
          <h2 className="print-section-title">{t.citations}</h2>
          <ol className="print-citations">
            {memo.citations.map((c) => (
              <li key={c.id} className="print-citation-item">
                <p className="print-citation-title">{c.locator || c.id}</p>
                <p className="print-citation-excerpt" dir="auto">{c.excerpt}</p>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <footer className="print-sign">
        <div>
          <p className="print-sign-label">{t.printSignature}</p>
          <p className="print-sign-value">{approved && counselId ? counselId : ""}</p>
          <p className="print-line" />
        </div>
        <div>
          <p className="print-sign-label">{t.printDate}</p>
          <p className="print-sign-value">{approved ? formattedDate : ""}</p>
          <p className="print-line" />
        </div>
      </footer>

      <p className="print-disclaimer">{t.printDisclaimer}</p>
    </article>
  );
}
