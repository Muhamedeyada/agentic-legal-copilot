import type { LiveProgress } from "../hooks/useWorkflowStream";
import type { copy, UiLocale } from "../copy";

type T = (typeof copy)[UiLocale];

const steps = [
  { key: "extract", field: "extract" as const, icon: "fa-file-text-o" },
  { key: "risk", field: "risk" as const, icon: "fa-balance-scale" },
  { key: "memo", field: "memo" as const, icon: "fa-pencil-square-o" },
  { key: "gate", field: "gate" as const, icon: "fa-gavel" },
] as const;

function labelFor(t: T, key: (typeof steps)[number]["key"]): string {
  if (key === "extract") return t.extract;
  if (key === "risk") return t.risk;
  if (key === "memo") return t.memo;
  return t.gate;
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
  lastEvent,
  tokens = 0,
}: {
  t: T;
  progress: LiveProgress;
  lastEvent: string | null;
  tokens?: number;
}) {
  const streaming = progress.extract === "active" || progress.risk === "active" || progress.memo === "active";

  return (
    <div className="agent-stepper" aria-live="polite" aria-busy={streaming}>
      <div className="agent-stepper-head">
        <h2 className="agent-stepper-title">
          <i className="fa fa-sitemap" aria-hidden="true" />
          {t.pipeline}
        </h2>
        <div className="agent-stepper-meta">
          {lastEvent ? <span className="agent-stepper-event">{lastEvent}</span> : null}
          {tokens > 0 ? (
            <span className="token-pill" title={t.tokens}>
              <i className="fa fa-database" aria-hidden="true" />
              {tokens.toLocaleString()} {t.tokens}
            </span>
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
                    <i className="fa fa-check" />
                  ) : tone === "active" || tone === "gate" ? (
                    <i className={`fa ${step.icon}`} />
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
