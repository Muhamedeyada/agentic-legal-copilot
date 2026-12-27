import { Link, Navigate } from "react-router-dom";
import { copy } from "../../copy";
import { useLocale } from "../../locale";
import { useAuth } from "../../context/AuthContext";
import { useReview } from "../../context/ReviewContext";
import { CounselGate } from "../../components/CounselGate";
import { ApprovalBar } from "../../components/ApprovalBar";
import { AgentStepper } from "../../components/AgentStepper";
import { TraceDrawer } from "../../components/TraceDrawer";
import { StepPageHeader } from "../../components/StepPageHeader";
import { accentBtn, secondaryBtn } from "../../components/ui";
import { canDecideMemo } from "../../lib/roles";

export function MemoPage() {
  const { locale } = useLocale();
  const t = copy[locale];
  const auth = useAuth();
  const review = useReview();
  const canDecide = canDecideMemo(auth.user?.role);

  if (!review.selected) return <Navigate to="/review/select" replace />;
  if (!review.runId && !review.snapshot?.memo) {
    return <Navigate to="/review/extract" replace />;
  }

  return (
    <div className="step-page memo-page">
      <StepPageHeader
        step={4}
        kicker={t.stepOf.replace("{n}", "4").replace("{total}", "5")}
        title={t.stepMemoTitle}
        lede={t.stepMemoLede}
        detail={t.stepMemoDetail}
        actions={
          <>
            <Link to="/review/risks" className={secondaryBtn}>
              {t.stepBack}
            </Link>
            <Link to="/review/research" className={accentBtn}>
              {t.stepToResearch}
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

      <div className="step-page-grid step-page-grid-memo">
        <section className="step-pane memo-pane" aria-label={t.memoTitle}>
          <CounselGate
            t={t}
            locale={locale}
            snapshot={review.snapshot}
            contractTitle={review.selected?.title ?? review.snapshot?.contractId ?? "contract"}
            findings={review.liveFindings}
            drafting={review.progress.memo === "active"}
            liveMemo={review.liveMemo}
            draft={review.memoDraft}
            onDraftChange={review.setMemoDraft}
            draftPulse={review.draftPulse}
            counselId={review.counselId}
            approval={{
              busy: review.deciding,
              canDecide,
              onApprove: () => void review.handleApprove(),
              onEditApprove: () => void review.handleEditApprove(),
            }}
          />
        </section>
        <aside className="step-pane memo-side" aria-label={t.trace}>
          <TraceDrawer t={t} snapshot={review.snapshot} liveTokens={review.liveTokens} inline />
        </aside>
      </div>

      {review.runId ? (
        <ApprovalBar
          t={t}
          snapshot={review.snapshot}
          busy={review.deciding}
          canDecide={canDecide}
          draft={review.memoDraft}
          reason={review.reason}
          onReasonChange={review.setReason}
          onApprove={() => void review.handleApprove()}
          onReject={() => void review.handleReject()}
          onEditApprove={() => void review.handleEditApprove()}
        />
      ) : null}
    </div>
  );
}
