import { Outlet } from "react-router-dom";
import { copy } from "../copy";
import { useLocale } from "../locale";
import { useReview, type ReviewStepId } from "../context/ReviewContext";
import { CitationFocusProvider } from "../citation-focus";
import { PlaybookInspectorHost } from "./PlaybookInspectorHost";
import { AppChrome } from "./AppChrome";
import { StepNav } from "./StepNav";
import { Toast } from "./Toast";
import { headerAccentBtn, headerGhostBtn } from "./ui";

export function ReviewShell() {
  const { locale } = useLocale();
  const t = copy[locale];
  const review = useReview();

  const unlocked: Record<ReviewStepId, boolean> = {
    select: true,
    extract: Boolean(review.selected),
    risks: Boolean(review.runId || review.liveFindings.length),
    memo: Boolean(review.runId || review.snapshot?.memo),
    research: true,
  };

  return (
    <CitationFocusProvider clauses={review.liveClauses}>
      <PlaybookInspectorHost
        t={t}
        locale={locale}
        clauses={review.liveClauses}
        onApplyToMemo={review.applyPlaybookToMemo}
      >
        <div className="app-shell print:hidden">
          <AppChrome
            health={review.health}
            trailing={
              <>
                <button
                  type="button"
                  disabled={!review.selected || review.busy}
                  className={headerAccentBtn}
                  onClick={() => void review.handleRun()}
                >
                  {review.busy ? t.running : t.runReview}
                </button>
                {review.runId && review.streaming ? (
                  <button type="button" className={headerGhostBtn} onClick={() => void review.handleCancel()}>
                    {t.cancel}
                  </button>
                ) : null}
              </>
            }
          />
          <div className="step-rail-wrap">
            <StepNav t={t} unlocked={unlocked} />
          </div>
          <div className="ws-body-single">
            <Outlet />
          </div>
        </div>
        {review.toast ? <Toast message={review.toast} onDone={() => review.setToast(null)} /> : null}
      </PlaybookInspectorHost>
    </CitationFocusProvider>
  );
}
