import type { ExtractedClause, RiskFinding, RiskSeverity } from "../api/types";

export type ClauseCounselStatus = "pending" | "approved" | "edited" | "rejected";

export interface ClauseReviewEntry {
  readonly status: ClauseCounselStatus;
  readonly editedTitle?: string;
  readonly editedText?: string;
  readonly note?: string;
  readonly updatedAt: string;
}

export type ClauseReviewMap = Readonly<Record<string, ClauseReviewEntry>>;

export type ClauseLivePhase = "streaming" | "flagged" | "clear" | "done";

function cleanClauseLabel(value: string): string {
  return value.replace(/^#+\s*/, "").trim();
}

export interface ClauseTableRow {
  readonly index: number;
  readonly clause: ExtractedClause;
  readonly displayTitle: string;
  readonly displayText: string;
  readonly counsel: ClauseCounselStatus;
  readonly live: ClauseLivePhase;
  readonly findingCount: number;
  readonly maxSeverity: RiskSeverity | null;
  readonly note: string;
}

const SEVERITY_RANK: Record<RiskSeverity, number> = {
  low: 1,
  medium: 2,
  high: 3,
  critical: 4,
};

export function buildClauseTableRows(
  clauses: readonly ExtractedClause[],
  findings: readonly RiskFinding[],
  reviews: ClauseReviewMap,
  extractActive: boolean,
): ClauseTableRow[] {
  const byClause = new Map<string, RiskFinding[]>();
  for (const finding of findings) {
    const list = byClause.get(finding.clauseId) ?? [];
    list.push(finding);
    byClause.set(finding.clauseId, list);
  }

  return clauses.map((clause, index) => {
    const entry = reviews[clause.id];
    const related = byClause.get(clause.id) ?? [];
    let maxSeverity: RiskSeverity | null = null;
    for (const finding of related) {
      if (!maxSeverity || SEVERITY_RANK[finding.severity] > SEVERITY_RANK[maxSeverity]) {
        maxSeverity = finding.severity;
      }
    }

    const counsel: ClauseCounselStatus = entry?.status ?? "pending";
    let live: ClauseLivePhase = "clear";
    if (extractActive && index === clauses.length - 1) {
      live = "streaming";
    } else if (related.length > 0) {
      live = "flagged";
    } else if (counsel !== "pending") {
      live = "done";
    }

    return {
      index: index + 1,
      clause,
      displayTitle: cleanClauseLabel(entry?.editedTitle?.trim() || clause.heading || clause.title),
      displayText: entry?.editedText?.trim() || clause.text,
      counsel,
      live,
      findingCount: related.length,
      maxSeverity,
      note: entry?.note ?? "",
    };
  });
}

export function clauseReviewCounts(rows: readonly ClauseTableRow[]): {
  total: number;
  pending: number;
  approved: number;
  edited: number;
  rejected: number;
  flagged: number;
} {
  const counts = {
    total: rows.length,
    pending: 0,
    approved: 0,
    edited: 0,
    rejected: 0,
    flagged: 0,
  };
  for (const row of rows) {
    counts[row.counsel] += 1;
    if (row.findingCount > 0) counts.flagged += 1;
  }
  return counts;
}
