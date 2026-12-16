import type { ReactNode } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { copy } from "../copy";
import { useLocale } from "../locale";
import { useAuth } from "../context/AuthContext";
import { ThemeToggle } from "./ThemeToggle";
import { BrandMark } from "./BrandMark";
import { headerAccentBtn, headerGhostBtn, pressable } from "./ui";

export function AppChrome({ trailing }: { trailing?: ReactNode }) {
  const { locale, setLocale } = useLocale();
  const t = copy[locale];
  const auth = useAuth();
  const navigate = useNavigate();

  return (
    <header className="ws-header">
      <div className="ws-header-start">
        <Link to="/" className="ws-brand" aria-label={t.product}>
          <BrandMark size={34} />
          <span className="ws-brand-text">
            <span className="ws-brand-name">
              Legal <span className="brand-accent">Copilot</span>
            </span>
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
            to={auth.user ? "/review/select" : "/login"}
            className={({ isActive }) => `ws-nav-link ${pressable} ${isActive ? "is-active" : ""}`}
          >
            {t.navReview}
          </NavLink>
          {auth.user ? (
            <NavLink
              to="/settings"
              className={({ isActive }) => `ws-nav-link ${pressable} ${isActive ? "is-active" : ""}`}
            >
              {t.navSettings}
            </NavLink>
          ) : null}
        </nav>
      </div>

      <div className="ws-header-end">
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

        {auth.user ? (
          <div className="ws-auth-chip">
            <Link to="/settings" className="ws-auth-name ws-auth-name-link" title={auth.user.email}>
              {auth.user.displayName}
            </Link>
            <span className="ws-auth-role">
              {auth.user.role === "admin"
                ? t.authRoleAdmin
                : auth.user.role === "counsel"
                  ? t.authRoleCounsel
                  : t.authRoleAnalyst}
            </span>
            <button
              type="button"
              className={headerGhostBtn}
              onClick={() => {
                auth.logout();
                navigate("/");
              }}
            >
              {t.navLogout}
            </button>
          </div>
        ) : (
          <div className="ws-auth-actions">
            <Link to="/login" className="ws-auth-link">
              {t.navLogin}
            </Link>
            <Link to="/signup" className={`${headerAccentBtn} ws-auth-cta`}>
              {t.navSignup}
            </Link>
          </div>
        )}

        {trailing ? <div className="ws-header-actions">{trailing}</div> : null}
      </div>
    </header>
  );
}
