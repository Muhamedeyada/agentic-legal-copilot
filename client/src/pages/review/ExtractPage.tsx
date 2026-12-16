import { Link, Navigate } from "react-router-dom";
import { copy } from "../../copy";
import { useLocale } from "../../locale";
import { useReview } from "../../context/ReviewContext";
import { DocumentCanvas } from "../../components/DocumentCanvas";
import { AgentStepper } from "../../components/AgentStepper";
import { ClauseReviewTable } from "../../components/ClauseReviewTable";
import { DocumentNavigator } from "../../components/DocumentNavigator";
import { StepPageHeader } from "../../components/StepPageHeader";
import { accentBtn, btnDisabled, secondaryBtn } from "../../components/ui";

export function ExtractPage() {
  const { locale } = useLocale();
  const t = copy[locale];
  const review = useReview();

  if (!review.selected) return <Navigate to="/review/select" replace />;

  const canContinue =
    review.liveClauses.length > 0 || review.progress.extract === "done" || Boolean(review.snapshot);

  return (
    <div className="step-page">
      <StepPageHeader
        step={2}
        kicker={t.stepOf.replace("{n}", "2").replace("{total}", "5")}
        title={t.stepExtractTitle}
        lede={t.stepExtractLede}
        detail={t.stepExtractDetail}
        actions={
          <>
            <Link to="/review/select" className={secondaryBtn}>
              {t.stepBack}
            </Link>
            <Link
              to="/review/risks"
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

      <div className="step-page-grid step-page-grid-extract">
        <aside className="step-pane hidden lg:flex" aria-label={t.explorer}>
          <DocumentNavigator
            t={t}
            items={review.items}
            selected={review.selected}
            clauses={review.liveClauses}
            findings={review.liveFindings}
            loadingList={false}
            loadingClauses={review.progress.extract === "active" && review.liveClauses.length === 0}
            onSelect={(id) => void review.handleSelect(id)}
            onUpload={(file) => void review.handleUpload(file)}
          />
        </aside>
        <main className="step-pane" aria-label={t.documentView}>
          <DocumentCanvas
            t={t}
            locale={locale}
            selected={review.selected}
            clauses={review.liveClauses}
            findings={review.liveFindings}
            streaming={review.streaming}
          />
        </main>
      </div>
    </div>
  );
}
