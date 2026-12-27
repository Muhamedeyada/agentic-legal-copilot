import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { copy } from "../../copy";
import { useLocale } from "../../locale";
import { useReview } from "../../context/ReviewContext";
import { useCitationFocus } from "../../citation-focus";
import { DocumentCanvas } from "../../components/DocumentCanvas";
import { AgentStepper } from "../../components/AgentStepper";
import { ClauseReviewTable } from "../../components/ClauseReviewTable";
import { DocumentNavigator } from "../../components/DocumentNavigator";
import { StepPageHeader } from "../../components/StepPageHeader";
import { FileTextIcon, LayersIcon } from "../../components/Icons";
import { accentBtn, btnDisabled, secondaryBtn } from "../../components/ui";

type ExtractView = "clauses" | "document";

export function ExtractPage() {
  const { locale } = useLocale();
  const t = copy[locale];
  const review = useReview();
  const { focusedClauseId, flash, focusClauseId } = useCitationFocus();
  const [view, setView] = useState<ExtractView>("clauses");

  useEffect(() => {
    if (focusedClauseId && flash > 0) {
      setView("document");
    }
  }, [focusedClauseId, flash]);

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

      <div className="workspace-view-bar" role="tablist" aria-label={t.stepExtractTitle}>
        <div className="workspace-view-tabs">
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
          <button
            type="button"
            role="tab"
            aria-selected={view === "document"}
            className={`workspace-view-tab ${view === "document" ? "is-active" : ""}`}
            onClick={() => setView("document")}
          >
            <FileTextIcon size={15} />
            <span>{t.workspaceTabDocument}</span>
          </button>
        </div>

        <p className="workspace-view-doc" dir="auto" title={review.selected.title}>
          <span className="workspace-view-doc-lang">{review.selected.language.toUpperCase()}</span>
          <span className="truncate">{review.selected.title}</span>
        </p>
      </div>

      {view === "clauses" ? (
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
            onInspectClause={(clauseId) => {
              setView("document");
              focusClauseId(clauseId);
            }}
          />
        </div>
      ) : (
        <div className="step-page-grid step-page-grid-extract">
          <aside className="step-pane" aria-label={t.explorer}>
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
      )}
    </div>
  );
}
