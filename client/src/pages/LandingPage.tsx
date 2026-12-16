import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { copy } from "../copy";
import { useLocale } from "../locale";
import { useAuth } from "../context/AuthContext";
import { AppChrome } from "../components/AppChrome";
import { BrandMark } from "../components/BrandMark";
import {
  ArrowRightIcon,
  FileCheckIcon,
  FileTextIcon,
  GlobeIcon,
  ScaleIcon,
  SearchIcon,
  ShieldCheckIcon,
} from "../components/Icons";
import { accentBtn, secondaryBtn } from "../components/ui";

const FLOW = [
  { num: "01", titleKey: "landStep1Title" as const, bodyKey: "landStep1Body" as const, path: "/review/select" },
  { num: "02", titleKey: "landStep2Title" as const, bodyKey: "landStep2Body" as const, path: "/review/extract" },
  { num: "03", titleKey: "landStep3Title" as const, bodyKey: "landStep3Body" as const, path: "/review/risks" },
  { num: "04", titleKey: "landStep4Title" as const, bodyKey: "landStep4Body" as const, path: "/review/memo" },
  { num: "05", titleKey: "landStep5Title" as const, bodyKey: "landStep5Body" as const, path: "/review/research" },
] as const;

const AGENTS = [
  {
    step: "01",
    Icon: FileTextIcon,
    titleKey: "extract" as const,
    bodyKey: "landAgentExtract" as const,
    image: "/landing-review.jpg",
    altKey: "landImgReviewAlt" as const,
  },
  {
    step: "02",
    Icon: ScaleIcon,
    titleKey: "risk" as const,
    bodyKey: "landAgentRisk" as const,
    image: "/landing-welcome.jpg",
    altKey: "landImgWelcomeAlt" as const,
  },
  {
    step: "03",
    Icon: ShieldCheckIcon,
    titleKey: "memo" as const,
    bodyKey: "landAgentMemo" as const,
    image: "/landing-library.jpg",
    altKey: "landImgLibraryAlt" as const,
  },
] as const;

const SCOPE_ITEMS = [
  { key: "landPanel1" as const, Icon: FileCheckIcon },
  { key: "landPanel2" as const, Icon: GlobeIcon },
  { key: "landPanel3" as const, Icon: ShieldCheckIcon },
  { key: "landPanel4" as const, Icon: SearchIcon },
] as const;

export function LandingPage() {
  const { locale } = useLocale();
  const t = copy[locale];
  const auth = useAuth();
  const shellRef = useRef<HTMLDivElement>(null);
  const startPath = auth.user ? "/review/select" : "/signup";

  useEffect(() => {
    const root = shellRef.current;
    if (!root) return;
    const targets = Array.from(root.querySelectorAll<HTMLElement>("[data-reveal]"));
    if (targets.length === 0) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion || typeof IntersectionObserver === "undefined") {
      targets.forEach((el) => el.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        }
      },
      { root, rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
    );

    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={shellRef} className="app-shell landing-shell print:hidden">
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
          <div className="landing-trust-pill landing-enter landing-enter-1">
            <ScaleIcon size={15} />
            <span>{t.variant}</span>
          </div>

          <div className="landing-hero-brand landing-enter landing-enter-2">
            <BrandMark size={52} />
            <div>
              <h1 className="landing-title">{t.landTitle}</h1>
              <p className="landing-tagline">{t.landTagline}</p>
            </div>
          </div>

          <p className="landing-lede landing-enter landing-enter-3">{t.landLede}</p>

          <div className="landing-cta-row landing-enter landing-enter-4">
            <Link to={startPath} className={`${accentBtn} landing-cta-primary`}>
              <span>{auth.user ? t.landCtaStart : t.navSignup}</span>
              <ArrowRightIcon size={16} className="rtl-flip landing-arrow" />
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

          <p className="landing-disclaimer landing-enter landing-enter-4">{t.landDisclaimer}</p>

          <div className="landing-trust-bar landing-enter landing-enter-5" aria-label={t.landPanelLabel}>
            <div className="landing-trust-metric">
              <span className="landing-trust-value">03</span>
              <span className="landing-trust-label">{t.landAgentsTitle}</span>
            </div>
            <div className="landing-trust-metric">
              <span className="landing-trust-value">AR · EN</span>
              <span className="landing-trust-label">{t.langAr} / {t.langEn}</span>
            </div>
            <div className="landing-trust-metric">
              <span className="landing-trust-value">HITL</span>
              <span className="landing-trust-label">{t.gate}</span>
            </div>
            <div className="landing-trust-metric">
              <span className="landing-trust-value">100%</span>
              <span className="landing-trust-label">{t.citations}</span>
            </div>
          </div>
        </div>
      </section>

      <main className="landing-main">
        <section className="landing-welcome landing-reveal" data-reveal aria-label={t.landPanelLabel}>
          <div className="landing-welcome-visual">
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
              {SCOPE_ITEMS.map(({ key, Icon }, idx) => (
                <li
                  key={key}
                  className="landing-scope-card landing-stagger"
                  style={{ transitionDelay: `${idx * 70}ms` }}
                >
                  <span className="landing-scope-icon" aria-hidden="true">
                    <Icon size={18} />
                  </span>
                  <span>{t[key]}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="how-it-works" className="landing-section landing-reveal" data-reveal>
          <div className="landing-section-head">
            <h2 className="landing-section-title">{t.landHowTitle}</h2>
            <p className="landing-section-lede">{t.landHowLede}</p>
          </div>
          <ol className="landing-flow">
            {FLOW.map((step, idx) => (
              <li
                key={step.num}
                className="landing-flow-item landing-stagger"
                style={{ transitionDelay: `${idx * 65}ms` }}
              >
                <div className="landing-flow-top">
                  <span className="landing-flow-num" aria-hidden="true">
                    {step.num}
                  </span>
                  <Link
                    to={auth.user ? step.path : "/login"}
                    state={auth.user ? undefined : { from: step.path }}
                    className="landing-flow-link"
                  >
                    <span>{t.landOpenStep}</span>
                    <ArrowRightIcon size={14} className="rtl-flip landing-arrow" />
                  </Link>
                </div>
                <div className="landing-flow-copy">
                  <h3 className="landing-flow-title">{t[step.titleKey]}</h3>
                  <p className="landing-flow-body">{t[step.bodyKey]}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section
          className="landing-section landing-pipeline landing-reveal"
          data-reveal
          aria-labelledby="landing-pipeline-title"
        >
          <div className="landing-section-head">
            <h2 id="landing-pipeline-title" className="landing-section-title">
              {t.landAgentsTitle}
            </h2>
            <p className="landing-section-lede">{t.landAgentsLede}</p>
          </div>
          <ol className="landing-pipeline-track">
            {AGENTS.map(({ step, Icon, titleKey, bodyKey, image, altKey }, index) => (
              <li
                key={titleKey}
                className="landing-pipeline-step landing-stagger"
                style={{ transitionDelay: `${index * 90}ms` }}
              >
                {index > 0 ? (
                  <span className="landing-pipeline-rail" aria-hidden="true">
                    <ArrowRightIcon size={16} className="rtl-flip" />
                  </span>
                ) : null}
                <article className="landing-pipeline-card">
                  <div className="landing-pipeline-media">
                    <img src={image} alt={t[altKey]} width={640} height={480} loading="lazy" />
                    <span className="landing-pipeline-badge">{step}</span>
                  </div>
                  <div className="landing-pipeline-body">
                    <span className="landing-pipeline-icon" aria-hidden="true">
                      <Icon size={18} />
                    </span>
                    <h3 className="landing-pipeline-title">{t[titleKey]}</h3>
                    <p className="landing-pipeline-copy">{t[bodyKey]}</p>
                  </div>
                </article>
              </li>
            ))}
          </ol>
        </section>

        <section className="landing-footer-band landing-reveal" data-reveal>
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
            <div>
              <h2 className="landing-section-title">{t.landReadyTitle}</h2>
              <p className="landing-section-lede">{t.landReadyLede}</p>
            </div>
            <Link to={startPath} className={`${accentBtn} landing-footer-btn`}>
              <span>{auth.user ? t.landCtaStart : t.navSignup}</span>
              <ArrowRightIcon size={16} className="rtl-flip landing-arrow" />
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
