import { Link, Navigate } from "react-router-dom";
import { copy } from "../../copy";
import { useLocale } from "../../locale";
import { useReview } from "../../context/ReviewContext";
import { RiskBoard } from "../../components/RiskBoard";
import { AgentStepper } from "../../components/AgentStepper";
import { ClauseReviewTable } from "../../components/ClauseReviewTable";
import { StepPageHeader } from "../../components/StepPageHeader";
import { accentBtn, btnDisabled, secondaryBtn } from "../../components/ui";

export function RisksPage() {
  const { locale } = useLocale();
  const t = copy[locale];
  const review = useReview();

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
        <AgentStepper t={t} progress={review.progress} lastEvent={review.lastEvent} tokens={review.tokens} />
      </div>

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

      <div className="step-pane step-pane-scroll step-pane-pad">
        <RiskBoard t={t} findings={review.liveFindings} loading={review.progress.risk === "active"} />
      </div>
    </div>
  );
}
