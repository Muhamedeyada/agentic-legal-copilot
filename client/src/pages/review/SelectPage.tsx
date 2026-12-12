import { Link } from "react-router-dom";
import { copy } from "../../copy";
import { useLocale } from "../../locale";
import { useReview } from "../../context/ReviewContext";
import { DocumentNavigator } from "../../components/DocumentNavigator";
import { StepPageHeader } from "../../components/StepPageHeader";
import { accentBtn, btnDisabled } from "../../components/ui";

export function SelectPage() {
  const { locale } = useLocale();
  const t = copy[locale];
  const review = useReview();

  return (
    <div className="step-page">
      <StepPageHeader
        step={1}
        kicker={t.stepOf.replace("{n}", "1").replace("{total}", "5")}
        title={t.stepSelectTitle}
        lede={t.stepSelectLede}
        detail={t.stepSelectDetail}
        actions={
          <Link
            to="/review/extract"
            aria-disabled={!review.selected}
            tabIndex={review.selected ? undefined : -1}
            onClick={(e) => {
              if (!review.selected) e.preventDefault();
            }}
            className={`${accentBtn} ${review.selected ? "" : btnDisabled}`}
          >
            {t.stepContinue}
          </Link>
        }
      />

      <div className="step-page-grid step-page-grid-select">
        <aside className="step-pane" aria-label={t.explorer}>
          <DocumentNavigator
            t={t}
            variant="picker"
            items={review.items}
            selected={review.selected}
            clauses={[]}
            findings={[]}
            loadingList={review.health === null && review.items.length === 0}
            loadingClauses={false}
            onSelect={(id) => void review.handleSelect(id)}
            onUpload={(file) => void review.handleUpload(file)}
          />
        </aside>
        <section className="step-pane step-pane-pad">
          {review.selected ? (
            <div className="step-preview">
              <div className="step-preview-meta">
                <h2 className="step-preview-title">{review.selected.title}</h2>
                <p className="step-preview-sub">
                  {review.selected.id} · {review.selected.language.toUpperCase()} · {review.selected.source}
                </p>
              </div>
              <pre className="contract-body step-preview-body">
                {review.selected.text.slice(0, 2400)}
                {review.selected.text.length > 2400 ? "…" : ""}
              </pre>
              <p className="step-preview-hint">{t.stepSelectHint}</p>
            </div>
          ) : (
            <div className="step-empty">
              <p className="step-empty-kicker">{t.explorer}</p>
              <p className="step-empty-title">{t.stepSelectEmptyTitle}</p>
              <p className="step-empty-body">{t.stepSelectEmptyBody}</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
