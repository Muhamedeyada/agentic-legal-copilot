import type { LiveProgress } from "../hooks/useWorkflowStream";
import type { copy, UiLocale } from "../copy";
import {
  BookOpenIcon,
  CheckIcon,
  FileTextIcon,
  LayersIcon,
  PlayIcon,
  ScaleIcon,
  ShieldCheckIcon,
  SparklesIcon,
  XIcon,
} from "./Icons";
import { accentBtn, secondaryBtn } from "./ui";

type T = (typeof copy)[UiLocale];

const steps = [
  { key: "extract", field: "extract" as const },
  { key: "risk", field: "risk" as const },
  { key: "memo", field: "memo" as const },
  { key: "gate", field: "gate" as const },
] as const;

function labelFor(t: T, key: (typeof steps)[number]["key"]): string {
  if (key === "extract") return t.extract;
  if (key === "risk") return t.risk;
  if (key === "memo") return t.memo;
  return t.gate;
}

function StepIcon({ stepKey }: { stepKey: (typeof steps)[number]["key"] }) {
  if (stepKey === "extract") return <FileTextIcon size={14} />;
  if (stepKey === "risk") return <ScaleIcon size={14} />;
  if (stepKey === "memo") return <BookOpenIcon size={14} />;
  return <ShieldCheckIcon size={14} />;
}

function statusLabel(t: T, status: string): string {
  if (status === "active") return t.active;
  if (status === "done") return t.done;
  if (status === "waiting") return t.waiting;
  return t.idle;
}

type StepTone = "idle" | "active" | "done" | "gate";

function stepTone(status: string): StepTone {
  if (status === "done") return "done";
  if (status === "waiting") return "gate";
  if (status === "active") return "active";
  return "idle";
}

export function AgentStepper({
  t,
  progress,
  tokens = 0,
  busy = false,
  canRun = false,
  canCancel = false,
  onRun,
  onCancel,
}: {
  t: T;
  progress: LiveProgress;
  tokens?: number;
  busy?: boolean;
  canRun?: boolean;
  canCancel?: boolean;
  onRun?: () => void;
  onCancel?: () => void;
}) {
  const streaming = progress.extract === "active" || progress.risk === "active" || progress.memo === "active";

  return (
    <div className="agent-stepper" aria-live="polite" aria-busy={streaming}>
      <div className="agent-stepper-head">
        <h2 className="agent-stepper-title">
          <LayersIcon size={14} />
          {t.pipeline}
        </h2>
        <div className="agent-stepper-meta">
          {tokens > 0 ? (
            <span className="token-pill" title={t.tokens}>
              <SparklesIcon size={12} />
              {tokens.toLocaleString()} {t.tokens}
            </span>
          ) : null}
          {canCancel && onCancel ? (
            <button type="button" className={`${secondaryBtn} agent-stepper-btn`} onClick={onCancel}>
              <XIcon size={14} />
              <span>{t.cancel}</span>
            </button>
          ) : null}
          {onRun ? (
            <button
              type="button"
              disabled={!canRun || busy || streaming}
              className={`${accentBtn} agent-stepper-btn`}
              onClick={onRun}
            >
              <PlayIcon size={12} className="rtl-flip" />
              <span>{busy || streaming ? t.running : t.runReview}</span>
            </button>
          ) : null}
        </div>
      </div>

      {streaming ? (
        <div className="skeleton-bar agent-stepper-bar" aria-hidden="true">
          <span className="skeleton-bar-fill" />
        </div>
      ) : null}

      <ol className="agent-step-track">
        {steps.map((step, index) => {
          const status = progress[step.field];
          const tone = stepTone(status);
          const prevDone = index > 0 && stepTone(progress[steps[index - 1]!.field]) === "done";
          return (
            <li key={step.key} className={`agent-step is-${tone}`} data-status={status}>
              {index > 0 ? (
                <span className={`agent-step-rail ${prevDone || tone !== "idle" ? "is-lit" : ""}`} aria-hidden="true" />
              ) : null}
              <div className="agent-step-node">
                <span className="agent-step-marker" aria-hidden="true">
                  {tone === "done" ? (
                    <CheckIcon size={14} />
                  ) : tone === "active" || tone === "gate" ? (
                    <StepIcon stepKey={step.key} />
                  ) : (
                    <span className="agent-step-num">{index + 1}</span>
                  )}
                </span>
                <div className="agent-step-copy">
                  <p className="agent-step-label">{labelFor(t, step.key)}</p>
                  <p className="agent-step-status">{statusLabel(t, status)}</p>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
