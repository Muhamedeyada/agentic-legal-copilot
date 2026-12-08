import { Link } from "react-router-dom";
import { copy } from "../copy";
import { useLocale } from "../locale";
import { useAuth } from "../context/AuthContext";
import { AppChrome } from "../components/AppChrome";
import { useEffect, useState } from "react";
import { fetchHealth } from "../api/client";
import { accentBtn, primaryBtn, secondaryBtn } from "../components/ui";

const FLOW = [
  { num: "1", titleKey: "landStep1Title" as const, bodyKey: "landStep1Body" as const, path: "/review/select" },
  { num: "2", titleKey: "landStep2Title" as const, bodyKey: "landStep2Body" as const, path: "/review/extract" },
  { num: "3", titleKey: "landStep3Title" as const, bodyKey: "landStep3Body" as const, path: "/review/risks" },
  { num: "4", titleKey: "landStep4Title" as const, bodyKey: "landStep4Body" as const, path: "/review/memo" },
  { num: "5", titleKey: "landStep5Title" as const, bodyKey: "landStep5Body" as const, path: "/review/research" },
] as const;

export function LandingPage() {
  const { locale } = useLocale();
  const t = copy[locale];
  const auth = useAuth();
  const startPath = auth.user ? "/review/select" : "/signup";
  const [health, setHealth] = useState<boolean | null>(null);

  useEffect(() => {
    void fetchHealth().then(setHealth).catch(() => setHealth(false));
  }, []);

  return (
    <div className="app-shell landing-shell print:hidden">
      <AppChrome health={health} />
      <main className="landing-main">
        <section className="landing-hero">
          <div className="landing-hero-copy">
            <p className="landing-kicker">{t.variant}</p>
            <h1 className="landing-title">{t.landTitle}</h1>
            <p className="landing-tagline">{t.landTagline}</p>
            <p className="landing-lede">{t.landLede}</p>
            <div className="landing-cta-row">
              <Link to={startPath} className={accentBtn}>
                {auth.user ? t.landCtaStart : t.navSignup}
              </Link>
              {!auth.user ? (
                <Link to="/login" className={secondaryBtn}>
                  {t.navLogin}
                </Link>
              ) : (
                <a href="#how-it-works" className={secondaryBtn}>
                  {t.landCtaHow}
                </a>
              )}
            </div>
            <p className="landing-disclaimer">{t.landDisclaimer}</p>
          </div>
          <aside className="landing-hero-panel" aria-label={t.landPanelLabel}>
            <p className="landing-panel-title">{t.landPanelTitle}</p>
            <ul className="landing-panel-list">
              <li>{t.landPanel1}</li>
              <li>{t.landPanel2}</li>
              <li>{t.landPanel3}</li>
              <li>{t.landPanel4}</li>
            </ul>
          </aside>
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

        <section className="landing-section">
          <div className="landing-section-head">
            <h2 className="landing-section-title">{t.landAgentsTitle}</h2>
            <p className="landing-section-lede">{t.landAgentsLede}</p>
          </div>
          <div className="landing-agents">
            <article className="landing-agent">
              <h3>{t.extract}</h3>
              <p>{t.landAgentExtract}</p>
            </article>
            <article className="landing-agent">
              <h3>{t.risk}</h3>
              <p>{t.landAgentRisk}</p>
            </article>
            <article className="landing-agent">
              <h3>{t.memo}</h3>
              <p>{t.landAgentMemo}</p>
            </article>
          </div>
        </section>

        <section className="landing-footer-cta">
          <h2 className="landing-section-title">{t.landReadyTitle}</h2>
          <p className="landing-section-lede">{t.landReadyLede}</p>
          <Link to={startPath} className={`${primaryBtn} landing-footer-btn`}>
            {auth.user ? t.landCtaStart : t.navSignup}
          </Link>
        </section>
      </main>
    </div>
  );
}
