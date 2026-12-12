import { useMemo, useState } from "react";
import type { ExtractedClause, RiskFinding } from "../api/types";
import {
  buildClauseTableRows,
  clauseReviewCounts,
  type ClauseCounselStatus,
  type ClauseReviewMap,
  type ClauseTableRow,
} from "../lib/clause-review";
import type { LiveProgress } from "../hooks/useWorkflowStream";
import type { copy, UiLocale } from "../copy";
import { ClauseEditModal } from "./ClauseEditModal";

type T = (typeof copy)[UiLocale];

function statusLabel(t: T, status: ClauseCounselStatus): string {
  switch (status) {
    case "approved":
      return t.clauseStatusApproved;
    case "edited":
      return t.clauseStatusEdited;
    case "rejected":
      return t.clauseStatusRejected;
    default:
      return t.clauseStatusPending;
  }
}

function riskLabel(t: T, row: ClauseTableRow): string {
  if (row.findingCount <= 0 || !row.maxSeverity) return t.clauseRiskNone;
  return `${row.findingCount} · ${row.maxSeverity}`;
}

export function ClauseReviewTable({
  t,
  locale,
  clauses,
  findings,
  reviews,
  progress,
  onUpsertReview,
  onQuickStatus,
}: {
  t: T;
  locale: UiLocale;
  clauses: readonly ExtractedClause[];
  findings: readonly RiskFinding[];
  reviews: ClauseReviewMap;
  progress: LiveProgress;
  onUpsertReview: (
    clauseId: string,
    input: {
      status: ClauseCounselStatus;
      editedTitle?: string;
      editedText?: string;
      note?: string;
    },
  ) => void;
  onQuickStatus: (clauseId: string, status: ClauseCounselStatus) => void;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | ClauseCounselStatus | "flagged">("all");

  const rows = useMemo(
    () => buildClauseTableRows(clauses, findings, reviews, progress.extract === "active"),
    [clauses, findings, reviews, progress.extract],
  );
  const counts = useMemo(() => clauseReviewCounts(rows), [rows]);
  const visible = useMemo(() => {
    if (filter === "all") return rows;
    if (filter === "flagged") return rows.filter((r) => r.findingCount > 0);
    return rows.filter((r) => r.counsel === filter);
  }, [rows, filter]);

  const editingRow = editingId ? rows.find((r) => r.clause.id === editingId) : undefined;

  return (
    <section className="clause-review" aria-label={t.clauseReviewTitle}>
      <header className="clause-review-toolbar">
        <div className="clause-review-brand">
          <h2 className="clause-review-title">{t.clauseReviewTitle}</h2>
          <p className="clause-review-counts" aria-live="polite">
            <span>{t.clauseCountTotal.replace("{n}", String(counts.total))}</span>
            <span>{t.clauseCountPending.replace("{n}", String(counts.pending))}</span>
            <span>{t.clauseCountFlagged.replace("{n}", String(counts.flagged))}</span>
          </p>
        </div>

        <div className="clause-review-filters" role="toolbar" aria-label={t.clauseFilterLabel}>
          {(
            [
              ["all", t.filterAll],
              ["pending", t.clauseStatusPending],
              ["flagged", t.clauseFilterFlagged],
              ["edited", t.clauseStatusEdited],
              ["approved", t.clauseStatusApproved],
              ["rejected", t.clauseStatusRejected],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={`clause-filter-chip ${filter === value ? "is-active" : ""}`}
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      {rows.length === 0 ? (
        <p className="clause-review-empty">
          {progress.extract === "active" ? t.clauseReviewStreamingEmpty : t.clauseReviewEmpty}
        </p>
      ) : (
        <div className="clause-review-table-wrap">
          <table className="clause-review-table">
            <thead>
              <tr>
                <th scope="col" className="clause-col-index">
                  {t.clauseColIndex}
                </th>
                <th scope="col" className="clause-col-clause">
                  {t.clauseColClause}
                </th>
                <th scope="col" className="clause-col-status">
                  {t.clauseColStatus}
                </th>
                <th scope="col" className="clause-col-actions">
                  {t.clauseColActions}
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <tr
                  key={row.clause.id}
                  className={`clause-review-row is-${row.counsel}${row.live === "streaming" ? " is-streaming" : ""}${row.findingCount > 0 ? " is-flagged" : ""}`}
                >
                  <td className="clause-col-index">
                    <span className="clause-index-pill">{String(row.index).padStart(2, "0")}</span>
                  </td>
                  <td className="clause-col-clause">
                    <p className="clause-row-title" dir="auto">
                      {row.displayTitle}
                    </p>
                    <p className="clause-row-meta">
                      <span>{row.clause.category}</span>
                      <span className={`clause-risk-tone is-${row.maxSeverity ?? "none"}`}>
                        {riskLabel(t, row)}
                      </span>
                      {row.live === "streaming" ? (
                        <span className="clause-live-tone">{t.clauseLiveStreaming}</span>
                      ) : null}
                    </p>
                    <p className="clause-row-excerpt" dir="auto">
                      {row.displayText.slice(0, 160)}
                      {row.displayText.length > 160 ? "…" : ""}
                    </p>
                  </td>
                  <td className="clause-col-status">
                    <span className={`clause-status-pill is-${row.counsel}`}>{statusLabel(t, row.counsel)}</span>
                  </td>
                  <td className="clause-col-actions">
                    <div className="clause-row-actions">
                      <button
                        type="button"
                        className="clause-action-btn is-edit"
                        onClick={() => setEditingId(row.clause.id)}
                      >
                        {t.clauseActionEdit}
                      </button>
                      <button
                        type="button"
                        className="clause-action-btn is-approve"
                        disabled={row.counsel === "approved"}
                        onClick={() => onQuickStatus(row.clause.id, "approved")}
                      >
                        {t.clauseActionApprove}
                      </button>
                      <button
                        type="button"
                        className="clause-action-btn is-reject"
                        disabled={row.counsel === "rejected"}
                        onClick={() => onQuickStatus(row.clause.id, "rejected")}
                      >
                        {t.clauseActionReject}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {visible.length === 0 ? <p className="clause-review-empty">{t.noFilterMatches}</p> : null}
        </div>
      )}

      {editingRow ? (
        <ClauseEditModal
          t={t}
          locale={locale}
          row={editingRow}
          onClose={() => setEditingId(null)}
          onSave={(input) => {
            onUpsertReview(editingRow.clause.id, {
              status: input.status,
              editedTitle: input.title,
              editedText: input.text,
              note: input.note,
            });
            setEditingId(null);
          }}
        />
      ) : null}
    </section>
  );
}
