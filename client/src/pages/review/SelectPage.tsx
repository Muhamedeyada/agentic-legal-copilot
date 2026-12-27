import { Link, useNavigate } from "react-router-dom";
import { copy } from "../../copy";
import { useLocale } from "../../locale";
import { useReview } from "../../context/ReviewContext";
import { DocumentNavigator } from "../../components/DocumentNavigator";
import { StepPageHeader } from "../../components/StepPageHeader";
import { FileTextIcon, PlayIcon } from "../../components/Icons";
import { accentBtn, btnDisabled, secondaryBtn } from "../../components/ui";

export function SelectPage() {
  const { locale } = useLocale();
  const t = copy[locale];
  const review = useReview();
  const navigate = useNavigate();

  function startAndOpenReview(): void {
    if (!review.selected || review.busy) return;
    void review.handleRun();
    navigate("/review/extract");
  }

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
            className={`${secondaryBtn} ${review.selected ? "" : btnDisabled}`}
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
        <section className="step-pane step-pane-pad step-preview-pane">
          {review.selected ? (
            <div className="step-preview">
              <div className="step-preview-head">
                <div className="step-preview-meta">
                  <h2 className="step-preview-title" dir="auto">
                    {review.selected.title}
                  </h2>
                  <div className="step-preview-chips">
                    {review.selected.contractType ? (
                      <span className="meta-chip">{review.selected.contractType}</span>
                    ) : null}
                    <span className="meta-chip">
                      {review.selected.language === "ar" ? "AR · RTL" : "EN · LTR"}
                    </span>
                    <span className="meta-chip">{review.selected.source}</span>
                    <span className="step-preview-id">{review.selected.id}</span>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={review.busy}
                  className={`${accentBtn} step-preview-run`}
                  onClick={startAndOpenReview}
                >
                  <PlayIcon size={12} className="rtl-flip" />
                  <span>{review.busy ? t.running : t.runReview}</span>
                </button>
              </div>
              <pre
                className="contract-body step-preview-body"
                dir={review.selected.language === "ar" ? "rtl" : "ltr"}
                lang={review.selected.language}
              >
                {review.selected.text.slice(0, 2400)}
                {review.selected.text.length > 2400 ? "…" : ""}
              </pre>
              <p className="step-preview-hint">{t.stepSelectHint}</p>
            </div>
          ) : (
            <div className="step-empty">
              <span className="step-empty-icon" aria-hidden="true">
                <FileTextIcon size={22} />
              </span>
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
