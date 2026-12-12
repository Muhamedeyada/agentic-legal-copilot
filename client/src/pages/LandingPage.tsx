import { Link } from "react-router-dom";
import { copy } from "../copy";
import { useLocale } from "../locale";
import { useAuth } from "../context/AuthContext";
import { AppChrome } from "../components/AppChrome";
import { BrandMark } from "../components/BrandMark";
import { accentBtn, primaryBtn, secondaryBtn } from "../components/ui";

const FLOW = [
  { num: "1", titleKey: "landStep1Title" as const, bodyKey: "landStep1Body" as const, path: "/review/select" },
  { num: "2", titleKey: "landStep2Title" as const, bodyKey: "landStep2Body" as const, path: "/review/extract" },
  { num: "3", titleKey: "landStep3Title" as const, bodyKey: "landStep3Body" as const, path: "/review/risks" },
  { num: "4", titleKey: "landStep4Title" as const, bodyKey: "landStep4Body" as const, path: "/review/memo" },
  { num: "5", titleKey: "landStep5Title" as const, bodyKey: "landStep5Body" as const, path: "/review/research" },
] as const;

const AGENTS = [
  {
    step: "01",
    icon: "fa-file-text-o",
    titleKey: "extract" as const,
    bodyKey: "landAgentExtract" as const,
    image: "/landing-review.jpg",
    altKey: "landImgReviewAlt" as const,
  },
  {
    step: "02",
    icon: "fa-balance-scale",
    titleKey: "risk" as const,
    bodyKey: "landAgentRisk" as const,
    image: "/landing-welcome.jpg",
    altKey: "landImgWelcomeAlt" as const,
  },
  {
    step: "03",
    icon: "fa-gavel",
    titleKey: "memo" as const,
    bodyKey: "landAgentMemo" as const,
    image: "/landing-library.jpg",
    altKey: "landImgLibraryAlt" as const,
  },
] as const;

export function LandingPage() {
  const { locale } = useLocale();
  const t = copy[locale];
  const auth = useAuth();
  const startPath = auth.user ? "/review/select" : "/signup";

  return (
    <div className="app-shell landing-shell print:hidden">
      <AppChrome />

      <section className="landing-hero-bleed" aria-label={t.landTitle}>
        <img
          className="landing-hero-media"
          src="/counsel-desk.jpg"
          alt={t.landHeroAlt}
          width={1600}
          height={900}
        />
        <div className="landing-hero-veil" aria-hidden="true" />
        <div className="landing-hero-content">
          <div className="landing-hero-brand">
            <BrandMark size={48} />
            <div>
              <p className="landing-kicker">{t.variant}</p>
              <h1 className="landing-title">{t.landTitle}</h1>
            </div>
          </div>
          <p className="landing-tagline">{t.landTagline}</p>
          <p className="landing-lede">{t.landLede}</p>
          <div className="landing-cta-row">
            <Link to={startPath} className={`${accentBtn} landing-cta-primary`}>
              {auth.user ? t.landCtaStart : t.navSignup}
            </Link>
            {!auth.user ? (
              <Link to="/login" className={`${secondaryBtn} landing-cta-secondary`}>
                {t.navLogin}
              </Link>
            ) : (
              <a href="#how-it-works" className={`${secondaryBtn} landing-cta-secondary`}>
                {t.landCtaHow}
              </a>
            )}
          </div>
          <p className="landing-disclaimer">{t.landDisclaimer}</p>
        </div>
      </section>

      <main className="landing-main">
        <section className="landing-welcome" aria-label={t.landPanelLabel}>
          <div className="landing-welcome-visual" aria-hidden="false">
            <img
              className="landing-welcome-img landing-welcome-img-back"
              src="/landing-review.jpg"
              alt={t.landImgReviewAlt}
              width={800}
              height={600}
              loading="lazy"
            />
            <img
              className="landing-welcome-img landing-welcome-img-front"
              src="/landing-welcome.jpg"
              alt={t.landImgWelcomeAlt}
              width={960}
              height={540}
              loading="lazy"
            />
          </div>
          <div className="landing-welcome-copy">
            <p className="landing-welcome-kicker">{t.landWelcomeKicker}</p>
            <h2 className="landing-section-title">{t.landPanelTitle}</h2>
            <ul className="landing-scope-list">
              <li>{t.landPanel1}</li>
              <li>{t.landPanel2}</li>
              <li>{t.landPanel3}</li>
              <li>{t.landPanel4}</li>
            </ul>
          </div>
        </section>

        <section id="how-it-works" className="landing-section">
          <div className="landing-section-head">
            <h2 className="landing-section-title">{t.landHowTitle}</h2>
            <p className="landing-section-lede">{t.landHowLede}</p>
          </div>
          <ol className="landing-flow">
            {FLOW.map((step) => (
              <li key={step.num} className="landing-flow-item">
                <span className="landing-flow-num" aria-hidden="true">
                  {step.num}
                </span>
                <div className="landing-flow-copy">
                  <h3 className="landing-flow-title">{t[step.titleKey]}</h3>
                  <p className="landing-flow-body">{t[step.bodyKey]}</p>
                </div>
                <Link
                  to={auth.user ? step.path : "/login"}
                  state={auth.user ? undefined : { from: step.path }}
                  className={`${secondaryBtn} landing-flow-cta`}
                >
                  {t.landOpenStep} {step.num}
                </Link>
              </li>
            ))}
          </ol>
        </section>

        <section className="landing-section landing-pipeline" aria-labelledby="landing-pipeline-title">
          <div className="landing-section-head">
            <h2 id="landing-pipeline-title" className="landing-section-title">
              {t.landAgentsTitle}
            </h2>
            <p className="landing-section-lede">{t.landAgentsLede}</p>
          </div>
          <ol className="landing-pipeline-track">
            {AGENTS.map((agent, index) => (
              <li key={agent.titleKey} className="landing-pipeline-step">
                {index > 0 ? (
                  <span className="landing-pipeline-rail" aria-hidden="true">
                    <i className="fa fa-long-arrow-right" />
                  </span>
                ) : null}
                <article className="landing-pipeline-card">
                  <div className="landing-pipeline-media">
                    <img src={agent.image} alt={t[agent.altKey]} width={640} height={480} loading="lazy" />
                    <span className="landing-pipeline-badge">{agent.step}</span>
                  </div>
                  <div className="landing-pipeline-body">
                    <span className="landing-pipeline-icon" aria-hidden="true">
                      <i className={`fa ${agent.icon}`} />
                    </span>
                    <h3 className="landing-pipeline-title">{t[agent.titleKey]}</h3>
                    <p className="landing-pipeline-copy">{t[agent.bodyKey]}</p>
                  </div>
                </article>
              </li>
            ))}
          </ol>
        </section>

        <section className="landing-footer-cta landing-footer-band">
          <img
            className="landing-footer-media"
            src="/landing-library.jpg"
            alt=""
            width={800}
            height={600}
            loading="lazy"
            aria-hidden="true"
          />
          <div className="landing-footer-veil" aria-hidden="true" />
          <div className="landing-footer-copy">
            <h2 className="landing-section-title">{t.landReadyTitle}</h2>
            <p className="landing-section-lede">{t.landReadyLede}</p>
            <Link to={startPath} className={`${primaryBtn} landing-footer-btn`}>
              {auth.user ? t.landCtaStart : t.navSignup}
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
