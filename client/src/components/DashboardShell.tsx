import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { copy } from "../copy";
import { useLocale } from "../locale";
import { useAuth } from "../context/AuthContext";
import { useReview, type ReviewStepId } from "../context/ReviewContext";
import { CitationFocusProvider } from "../citation-focus";
import { PlaybookInspectorHost } from "./PlaybookInspectorHost";
import { StepNav } from "./StepNav";
import { ThemeToggle } from "./ThemeToggle";
import { Toast } from "./Toast";
import { BrandMark } from "./BrandMark";
import { AskBotFab } from "./AskBotFab";
import { accentBtn, ghostBtn, pressable, secondaryBtn } from "./ui";

export function DashboardShell() {
  const { locale, setLocale } = useLocale();
  const t = copy[locale];
  const auth = useAuth();
  const navigate = useNavigate();
  const review = useReview();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const unlocked: Record<ReviewStepId, boolean> = {
    select: true,
    extract: Boolean(review.selected),
    risks: Boolean(review.runId || review.liveFindings.length),
    memo: Boolean(review.runId || review.snapshot?.memo),
    research: true,
  };

  function closeSidebar() {
    setSidebarOpen(false);
  }

  return (
    <CitationFocusProvider clauses={review.liveClauses}>
      <PlaybookInspectorHost
        t={t}
        locale={locale}
        clauses={review.liveClauses}
        onApplyToMemo={review.applyPlaybookToMemo}
      >
        <div className={`dash-shell print:hidden ${sidebarOpen ? "is-sidebar-open" : ""}`}>
          <aside id="dash-sidebar" className="dash-sidebar" aria-label={t.counselDesk}>
            <div className="dash-sidebar-top">
              <Link to="/" className="dash-brand" onClick={closeSidebar}>
                <BrandMark size={32} />
                <span className="dash-brand-text">
                  <span className="dash-brand-name">
                    Legal <span className="brand-accent">Copilot</span>
                  </span>
                  <span className="dash-brand-sub">{t.counselDesk}</span>
                </span>
              </Link>
              <button
                type="button"
                className="dash-sidebar-close"
                aria-label={t.dashCloseMenu}
                onClick={closeSidebar}
              >
                ×
              </button>
            </div>

            <StepNav t={t} unlocked={unlocked} onNavigate={closeSidebar} />

            <div className="dash-sidebar-footer">
              <NavLink
                to="/settings"
                onClick={closeSidebar}
                className={({ isActive }) => `dash-side-link ${pressable} ${isActive ? "is-active" : ""}`}
              >
                {t.navSettings}
              </NavLink>
              <div className="dash-user">
                <p className="dash-user-name">{auth.user?.displayName}</p>
                <p className="dash-user-meta">
                  {auth.user?.role === "admin"
                    ? t.authRoleAdmin
                    : auth.user?.role === "counsel"
                      ? t.authRoleCounsel
                      : t.authRoleAnalyst}
                </p>
              </div>
              <button
                type="button"
                className={`${ghostBtn} dash-logout`}
                onClick={() => {
                  auth.logout();
                  navigate("/");
                }}
              >
                {t.navLogout}
              </button>
            </div>
          </aside>

          {sidebarOpen ? (
            <button type="button" className="dash-backdrop" aria-label="Close" onClick={closeSidebar} />
          ) : null}

          <div className="dash-main">
            <header className="dash-topbar">
              <button
                type="button"
                className="dash-menu-btn"
                aria-expanded={sidebarOpen}
                aria-label={t.dashOpenMenu}
                onClick={() => setSidebarOpen(true)}
              >
                <span className="dash-menu-icon" aria-hidden="true" />
                {t.pipeline}
              </button>

              <div className="dash-topbar-meta">
                <p className="dash-topbar-kicker">{t.variant}</p>
                <p className="dash-topbar-contract">
                  {review.selected?.title ?? t.noContract}
                </p>
              </div>

              <div className="dash-topbar-actions">
                <div className="dash-lang" role="group" aria-label={t.settingsLanguage}>
                  {(["en", "ar"] as const).map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      aria-pressed={locale === lang}
                      className={`dash-lang-btn ${pressable} ${locale === lang ? "is-active" : ""}`}
                      onClick={() => setLocale(lang)}
                    >
                      {lang === "en" ? t.langEn : t.langAr}
                    </button>
                  ))}
                </div>
                <ThemeToggle toDarkLabel={t.themeToDark} toLightLabel={t.themeToLight} />
                <button
                  type="button"
                  disabled={!review.selected || review.busy}
                  className={accentBtn}
                  onClick={() => void review.handleRun()}
                >
                  {review.busy ? t.running : t.runReview}
                </button>
                {review.runId && review.streaming ? (
                  <button type="button" className={secondaryBtn} onClick={() => void review.handleCancel()}>
                    {t.cancel}
                  </button>
                ) : null}
              </div>
            </header>

            <div className="dash-content">
              <Outlet />
            </div>
          </div>
          <AskBotFab />
        </div>
        {review.toast ? <Toast message={review.toast} onDone={() => review.setToast(null)} /> : null}
      </PlaybookInspectorHost>
    </CitationFocusProvider>
  );
}
