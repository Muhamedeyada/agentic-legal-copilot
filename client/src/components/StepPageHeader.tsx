import type { ReactNode } from "react";

export function StepPageHeader({
  step,
  total = 5,
  kicker,
  title,
  lede,
  detail,
  actions,
}: {
  step?: number;
  total?: number;
  kicker: string;
  title: string;
  lede: string;
  detail?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="step-page-head">
      <div className="step-page-head-copy">
        <div className="step-page-meta">
          {typeof step === "number" ? (
            <span className="step-page-badge" aria-hidden="true">
              {step}/{total}
            </span>
          ) : null}
          <p className="step-page-kicker">{kicker}</p>
        </div>
        <h1 className="step-page-title">{title}</h1>
        <p className="step-page-lede">{lede}</p>
        {detail ? <p className="step-page-detail">{detail}</p> : null}
      </div>
      {actions ? <div className="step-page-actions">{actions}</div> : null}
    </header>
  );
}
