import type { ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import { copy } from "../copy";
import { useLocale } from "../locale";
import { ThemeToggle } from "./ThemeToggle";
import { BrandMark } from "./BrandMark";
import { pressable } from "./ui";

export function AppChrome({
  health,
  trailing,
}: {
  health: boolean | null;
  trailing?: ReactNode;
}) {
  const { locale, setLocale } = useLocale();
  const t = copy[locale];
  const statusLabel = health === true ? t.healthOk : health === false ? t.healthFail : "…";

  return (
    <header className="ws-header">
      <div className="ws-header-start">
        <Link to="/" className="ws-brand" aria-label={t.product}>
          <BrandMark size={34} />
          <span className="ws-brand-text">
            <span className="ws-brand-name">{t.product}</span>
            <span className="ws-brand-sub" dir={locale === "ar" ? "rtl" : "ltr"}>
              {locale === "ar" ? t.productEn : t.productAr}
            </span>
          </span>
        </Link>

        <nav className="ws-header-nav" aria-label={t.navLabel}>
          <NavLink
            to="/"
            end
            className={({ isActive }) => `ws-nav-link ${pressable} ${isActive ? "is-active" : ""}`}
          >
            {t.navHome}
          </NavLink>
          <NavLink
            to="/review/select"
            className={({ isActive }) => `ws-nav-link ${pressable} ${isActive ? "is-active" : ""}`}
          >
            {t.navReview}
          </NavLink>
        </nav>
      </div>

      <div className="ws-header-end">
        <span className="ws-status" aria-live="polite">
          <span
            className={`ws-status-dot ${
              health === true ? "is-ok" : health === false ? "is-bad" : "is-pending"
            }`}
          />
          {statusLabel}
        </span>

        <div className="ws-lang" role="group" aria-label={t.navLabel}>
          {(["en", "ar"] as const).map((lang) => (
            <button
              key={lang}
              type="button"
              aria-pressed={locale === lang}
              className={`ws-lang-btn ${pressable} ${locale === lang ? "is-active" : ""}`}
              onClick={() => setLocale(lang)}
            >
              {lang === "en" ? t.langEn : t.langAr}
            </button>
          ))}
        </div>

        <ThemeToggle toDarkLabel={t.themeToDark} toLightLabel={t.themeToLight} />
        {trailing ? <div className="ws-header-actions">{trailing}</div> : null}
      </div>
    </header>
  );
}
