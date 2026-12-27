import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { copy } from "../../copy";
import { useLocale } from "../../locale";
import { useReview } from "../../context/ReviewContext";
import { RiskBoard } from "../../components/RiskBoard";
import { AgentStepper } from "../../components/AgentStepper";
import { ClauseReviewTable } from "../../components/ClauseReviewTable";
import { StepPageHeader } from "../../components/StepPageHeader";
import { LayersIcon, ScaleIcon } from "../../components/Icons";
import { accentBtn, btnDisabled, secondaryBtn } from "../../components/ui";

type RisksView = "risks" | "clauses";

export function RisksPage() {
  const { locale } = useLocale();
  const t = copy[locale];
  const review = useReview();
  const [view, setView] = useState<RisksView>("risks");

  if (!review.selected) return <Navigate to="/review/select" replace />;
  if (!review.runId && review.liveFindings.length === 0) {
    return <Navigate to="/review/extract" replace />;
  }

  const canContinue =
    review.progress.risk === "done" ||
    review.progress.memo === "active" ||
    review.progress.memo === "done" ||
    review.progress.gate !== "idle" ||
    Boolean(review.snapshot?.memo);

  return (
    <div className="step-page">
      <StepPageHeader
        step={3}
        kicker={t.stepOf.replace("{n}", "3").replace("{total}", "5")}
        title={t.stepRisksTitle}
        lede={t.stepRisksLede}
        detail={t.stepRisksDetail}
        actions={
          <>
            <Link to="/review/extract" className={secondaryBtn}>
              {t.stepBack}
            </Link>
            <Link
              to="/review/memo"
              aria-disabled={!canContinue}
              tabIndex={canContinue ? undefined : -1}
              onClick={(e) => {
                if (!canContinue) e.preventDefault();
              }}
              className={`${accentBtn} ${canContinue ? "" : btnDisabled}`}
            >
              {t.stepContinue}
            </Link>
          </>
        }
      />

      <div className="step-pipeline">
        <AgentStepper
          t={t}
          progress={review.progress}
          tokens={review.tokens}
          busy={review.busy}
          canRun={Boolean(review.selected)}
          canCancel={Boolean(review.runId && review.streaming)}
          onRun={() => void review.handleRun()}
          onCancel={() => void review.handleCancel()}
        />
      </div>

      <div className="workspace-view-bar" role="tablist" aria-label={t.stepRisksTitle}>
        <div className="workspace-view-tabs">
          <button
            type="button"
            role="tab"
            aria-selected={view === "risks"}
            className={`workspace-view-tab ${view === "risks" ? "is-active" : ""}`}
            onClick={() => setView("risks")}
          >
            <ScaleIcon size={15} />
            <span>{t.workspaceTabRisks}</span>
            {review.liveFindings.length > 0 ? (
              <span className="workspace-view-count">{review.liveFindings.length}</span>
            ) : null}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === "clauses"}
            className={`workspace-view-tab ${view === "clauses" ? "is-active" : ""}`}
            onClick={() => setView("clauses")}
          >
            <LayersIcon size={15} />
            <span>{t.workspaceTabClauses}</span>
            {review.liveClauses.length > 0 ? (
              <span className="workspace-view-count">{review.liveClauses.length}</span>
            ) : null}
          </button>
        </div>

        <p className="workspace-view-doc" dir="auto" title={review.selected.title}>
          <span className="workspace-view-doc-lang">{review.selected.language.toUpperCase()}</span>
          <span className="truncate">{review.selected.title}</span>
        </p>
      </div>

      {view === "risks" ? (
        <div className="step-pane step-pane-fill step-pane-pad">
          <RiskBoard t={t} findings={review.liveFindings} loading={review.progress.risk === "active"} />
        </div>
      ) : (
        <div className="step-clause-board">
          <ClauseReviewTable
            t={t}
            locale={locale}
            clauses={review.liveClauses}
            findings={review.liveFindings}
            reviews={review.clauseReviews}
            progress={review.progress}
            onUpsertReview={review.upsertClauseReview}
            onQuickStatus={review.quickClauseStatus}
          />
        </div>
      )}
    </div>
  );
}
