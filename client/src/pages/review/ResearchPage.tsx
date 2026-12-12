import { Link } from "react-router-dom";
import { copy } from "../../copy";
import { useLocale } from "../../locale";
import { useReview } from "../../context/ReviewContext";
import { RagChat } from "../../components/RagChat";
import { CitationsPanel } from "../../components/CitationsPanel";
import { StepPageHeader } from "../../components/StepPageHeader";
import { secondaryBtn } from "../../components/ui";

export function ResearchPage() {
  const { locale } = useLocale();
  const t = copy[locale];
  const review = useReview();

  const memoCitations = review.snapshot?.memo?.citations ?? [];
  const ragCitations = review.rag?.citations ?? [];

  return (
    <div className="step-page research-page">
      <StepPageHeader
        step={5}
        kicker={t.stepOf.replace("{n}", "5").replace("{total}", "5")}
        title={t.stepResearchTitle}
        lede={t.stepResearchLede}
        detail={t.stepResearchDetail}
        actions={
          <Link to="/review/memo" className={secondaryBtn}>
            {t.stepBack}
          </Link>
        }
      />

      <div className="step-page-grid step-page-grid-research">
        <section className="step-pane research-main" aria-label={t.rag}>
          <RagChat
            t={t}
            locale={locale}
            {...(review.selected
              ? { documentId: review.selected.id, documentTitle: review.selected.title }
              : {})}
            result={review.rag}
            busy={review.ragBusy}
            streamText={review.ragStreamText}
            streamPhase={review.ragStreamPhase}
            onAsk={review.handleAsk}
          />
        </section>
        <aside className="step-pane research-side" aria-label={t.citations}>
          <div className="research-side-stack">
            <CitationsPanel t={t} memoCitations={memoCitations} ragCitations={ragCitations} />
            <p className="research-scope-note">
              {review.selected
                ? t.stepResearchScoped.replace("{title}", review.selected.title)
                : t.stepResearchNoDoc}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
