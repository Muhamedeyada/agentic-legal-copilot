import type { WorkflowSnapshot } from "../api/types";
import type { copy, UiLocale } from "../copy";
import { approveTone, approvedBadge, fieldClass, primaryTone, rejectTone, tone } from "./ui";

type T = (typeof copy)[UiLocale];

export function ApprovalBar({
  t,
  snapshot,
  busy,
  canDecide,
  draft,
  reason,
  onReasonChange,
  onApprove,
  onReject,
  onEditApprove,
}: {
  t: T;
  snapshot: WorkflowSnapshot | null;
  busy: boolean;
  canDecide: boolean;
  draft: string;
  reason: string;
  onReasonChange: (value: string) => void;
  onApprove: () => void;
  onReject: () => void;
  onEditApprove: () => void;
}) {
  const awaiting = snapshot?.state === "AWAITING_APPROVAL";
  const approved = snapshot?.state === "COMPLETED" && Boolean(snapshot.memo?.approvedByCounsel);
  const rejected = snapshot?.state === "COMPLETED" && Boolean(snapshot.rejectionReason);
  const failed = snapshot?.state === "FAILED";
  const unlocked = awaiting && canDecide;

  return (
    <div className="approval-bar" aria-label={t.gate}>
      <div className="approval-bar-status">
        <div>
          <p className="approval-bar-kicker">{t.gate}</p>
          {awaiting && !canDecide ? (
            <p className="approval-bar-note">{t.authCounselOnly}</p>
          ) : !awaiting && !approved && !rejected && !failed ? (
            <p className="approval-bar-note">{t.gateLocked}</p>
          ) : null}
        </div>
        {approved ? (
          <span className={`approval-bar-badge ${approvedBadge}`}>
            <i className="fa fa-check" aria-hidden="true" />
            {t.completed}
          </span>
        ) : rejected ? (
          <span className={`approval-bar-badge ${tone.danger.box} ${tone.danger.text}`}>{t.rejected}</span>
        ) : failed ? (
          <span className={`approval-bar-badge ${tone.danger.box} ${tone.danger.text}`}>{t.failed}</span>
        ) : awaiting ? (
          <span className={`approval-bar-badge gate-glow ${tone.warning.box} ${tone.warning.text}`}>
            <span className="status-pulse inline-block h-1.5 w-1.5 rounded-full bg-amber-500" />
            {t.waiting}
          </span>
        ) : null}
      </div>

      {unlocked ? (
        <label className="approval-bar-reason">
          <span className="sr-only">{t.rejectReason}</span>
          <input
            className={`${fieldClass} mt-0`}
            value={reason}
            placeholder={t.rejectReason}
            onChange={(e) => onReasonChange(e.target.value)}
          />
        </label>
      ) : null}

      <div className="approval-bar-actions">
        <button type="button" disabled={!unlocked || busy} className={`${approveTone} approval-bar-btn`} onClick={onApprove}>
          <i className="fa fa-check" aria-hidden="true" />
          {t.approve}
        </button>
        <button
          type="button"
          disabled={!unlocked || busy || reason.trim().length === 0}
          title={unlocked && reason.trim().length === 0 ? t.rejectReason : undefined}
          className={`${rejectTone} approval-bar-btn`}
          onClick={onReject}
        >
          <i className="fa fa-times" aria-hidden="true" />
          {t.reject}
        </button>
        <button
          type="button"
          disabled={!unlocked || busy || draft.trim().length === 0}
          className={`${primaryTone} approval-bar-btn`}
          onClick={onEditApprove}
        >
          <i className="fa fa-pencil" aria-hidden="true" />
          {t.editApprove}
        </button>
      </div>
    </div>
  );
}
