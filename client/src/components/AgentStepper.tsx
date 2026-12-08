import type { LiveProgress } from "../hooks/useWorkflowStream";
import type { copy, UiLocale } from "../copy";

type T = (typeof copy)[UiLocale];

const steps = [
  { key: "extract", field: "extract" as const },
  { key: "risk",    field: "risk"    as const },
  { key: "memo",    field: "memo"    as const },
  { key: "gate",    field: "gate"    as const },
] as const;

function labelFor(t: T, key: (typeof steps)[number]["key"]): string {
  if (key === "extract") return t.extract;
  if (key === "risk")    return t.risk;
  if (key === "memo")    return t.memo;
  return t.gate;
}

function statusLabel(t: T, status: string): string {
  if (status === "active")  return t.active;
  if (status === "done")    return t.done;
  if (status === "waiting") return t.waiting;
  return t.idle;
}

type StepTone = "idle" | "active" | "done" | "gate";

function stepTone(status: string): StepTone {
  if (status === "done")    return "done";
  if (status === "waiting") return "gate";
  if (status === "active")  return "active";
  return "idle";
}

const dotClass: Record<StepTone, string> = {
  idle:   "bg-surface-sunken text-muted",
  active: "step-pulse bg-[var(--color-forest)] text-[#f7f5f1] ring-2 ring-[color-mix(in_oklab,var(--color-forest)_25%,transparent)]",
  done:   "bg-[var(--color-forest-soft)] text-[var(--color-forest-deep)] ring-1 ring-[color-mix(in_oklab,var(--color-forest)_25%,transparent)] dark:bg-[color-mix(in_oklab,#1a4337_55%,transparent)] dark:text-[#b5d6c6]",
  gate:   "bg-amber-50 text-amber-800 ring-1 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:ring-amber-800/60",
};

const connectorClass: Record<StepTone, string> = {
  idle:   "bg-line",
  active: "bg-[color-mix(in_oklab,var(--color-forest)_45%,var(--line))]",
  done:   "bg-[color-mix(in_oklab,var(--color-forest)_35%,var(--line))]",
  gate:   "bg-amber-300 dark:bg-amber-800",
};

const labelClass: Record<StepTone, string> = {
  idle:   "text-muted",
  active: "font-semibold text-[var(--color-forest)] dark:text-[#7eb59d]",
  done:   "text-[var(--color-forest-deep)] dark:text-[#b5d6c6]",
  gate:   "font-semibold text-amber-800 dark:text-amber-300",
};

function CheckIcon() {
  return (
    <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  );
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
    <div className="p-3" aria-live="polite" aria-busy={streaming}>
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <h2 className="type-kicker text-muted">{t.pipeline}</h2>
        <span className="flex min-w-0 items-center gap-2">
          {lastEvent ? <span className="type-caption max-w-[10rem] truncate text-muted">{lastEvent}</span> : null}
          {tokens > 0 ? (
            <span className="token-pill tabular-nums" title={t.tokens}>
              {tokens.toLocaleString()} {t.tokens}
            </span>
          ) : null}
        </span>
      </div>

      {streaming ? (
        <div className="skeleton-bar mb-3" aria-hidden="true">
          <span className="skeleton-bar-fill" />
        </div>
      ) : null}

      <ol className="flex items-start gap-0.5">
        {steps.map((step, index) => {
          const status = progress[step.field];
          const tone = stepTone(status);
          return (
            <li key={step.key} className="flex min-w-0 flex-1 items-start">
              {index > 0 ? (
                <div className={`mt-3 h-px flex-1 ${connectorClass[tone]}`} />
              ) : null}
              <div className="min-w-0 flex-none text-center px-0.5">
                <span className={`type-caption mx-auto grid h-7 w-7 place-items-center rounded-full font-bold transition-colors duration-300 ${dotClass[tone]}`}>
                  {tone === "done" ? <CheckIcon /> : String(index + 1)}
                </span>
                <p className="type-caption mt-1.5 font-semibold leading-tight text-ink px-0.5 whitespace-nowrap">{labelFor(t, step.key)}</p>
                <p className={`type-caption mt-0.5 leading-tight ${labelClass[tone]}`}>{statusLabel(t, status)}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}