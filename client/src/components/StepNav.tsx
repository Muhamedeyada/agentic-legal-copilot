import { NavLink } from "react-router-dom";
import type { copy, UiLocale } from "../copy";
import type { ReviewStepId } from "../context/ReviewContext";
import { pressable } from "./ui";

type T = (typeof copy)[UiLocale];

const STEPS: ReadonlyArray<{
  id: ReviewStepId;
  path: string;
  labelKey: "stepSelect" | "stepExtract" | "stepRisks" | "stepMemo" | "stepResearch";
  hintKey:
    | "stepSelectHintNav"
    | "stepExtractHintNav"
    | "stepRisksHintNav"
    | "stepMemoHintNav"
    | "stepResearchHintNav";
  num: string;
}> = [
  { id: "select", path: "/review/select", labelKey: "stepSelect", hintKey: "stepSelectHintNav", num: "1" },
  { id: "extract", path: "/review/extract", labelKey: "stepExtract", hintKey: "stepExtractHintNav", num: "2" },
  { id: "risks", path: "/review/risks", labelKey: "stepRisks", hintKey: "stepRisksHintNav", num: "3" },
  { id: "memo", path: "/review/memo", labelKey: "stepMemo", hintKey: "stepMemoHintNav", num: "4" },
  { id: "research", path: "/review/research", labelKey: "stepResearch", hintKey: "stepResearchHintNav", num: "5" },
];

export function StepNav({
  t,
  unlocked,
}: {
  t: T;
  unlocked: Record<ReviewStepId, boolean>;
}) {
  return (
    <nav className="step-rail" aria-label={t.stepNavLabel}>
      {STEPS.map((step) => {
        const enabled = unlocked[step.id];
        return (
          <NavLink
            key={step.id}
            to={step.path}
            title={`${t[step.labelKey]} — ${t[step.hintKey]}`}
            aria-disabled={!enabled}
            tabIndex={enabled ? undefined : -1}
            onClick={(e) => {
              if (!enabled) e.preventDefault();
            }}
            className={({ isActive }) =>
              `step-rail-item ${pressable} ${isActive ? "is-active" : ""} ${enabled ? "" : "is-locked"}`
            }
          >
            <span className="step-rail-num" aria-hidden="true">
              {step.num}
            </span>
            <span className="step-rail-text">
              <span className="step-rail-label">{t[step.labelKey]}</span>
              <span className="step-rail-hint">{t[step.hintKey]}</span>
            </span>
          </NavLink>
        );
      })}
    </nav>
  );
}

export { STEPS };
