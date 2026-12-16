import type { WorkflowSnapshot } from "../api/types";
import type { copy, UiLocale } from "../copy";
import { CheckIcon, EditIcon, XIcon } from "./Icons";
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
      <div className="approval-bar-top">
        <div className="approval-bar-status">
          <p className="approval-bar-kicker">{t.gate}</p>
          {approved ? (
            <span className={`approval-bar-badge ${approvedBadge}`}>
              <CheckIcon size={13} />
              <span>{t.completed}</span>
            </span>
          ) : rejected ? (
            <span className={`approval-bar-badge ${tone.danger.box} ${tone.danger.text}`}>{t.rejected}</span>
          ) : failed ? (
            <span className={`approval-bar-badge ${tone.danger.box} ${tone.danger.text}`}>{t.failed}</span>
          ) : awaiting ? (
            <span className={`approval-bar-badge gate-glow ${tone.warning.box} ${tone.warning.text}`}>
              <span className="status-pulse inline-block h-1.5 w-1.5 rounded-full bg-amber-500" />
              <span>{t.waiting}</span>
            </span>
          ) : null}
          {awaiting && !canDecide ? (
            <p className="approval-bar-note">{t.authCounselOnly}</p>
          ) : !awaiting && !approved && !rejected && !failed ? (
            <p className="approval-bar-note">{t.gateLocked}</p>
          ) : null}
        </div>

        <div className="approval-bar-controls">
          {unlocked ? (
            <label className="approval-bar-reason">
              <span className="sr-only">{t.rejectReason}</span>
              <input
                className={`${fieldClass} approval-bar-input`}
                value={reason}
                placeholder={t.rejectReason}
                onChange={(e) => onReasonChange(e.target.value)}
              />
            </label>
          ) : null}

          <div className="approval-bar-actions">
            <button type="button" disabled={!unlocked || busy} className={`${approveTone} approval-bar-btn`} onClick={onApprove}>
              <CheckIcon size={14} />
              <span>{t.approve}</span>
            </button>
            <button
              type="button"
              disabled={!unlocked || busy || reason.trim().length === 0}
              title={unlocked && reason.trim().length === 0 ? t.rejectReason : undefined}
              className={`${rejectTone} approval-bar-btn`}
              onClick={onReject}
            >
              <XIcon size={14} />
              <span>{t.reject}</span>
            </button>
            <button
              type="button"
              disabled={!unlocked || busy || draft.trim().length === 0}
              className={`${primaryTone} approval-bar-btn`}
              onClick={onEditApprove}
            >
              <EditIcon size={14} />
              <span>{t.editApprove}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
