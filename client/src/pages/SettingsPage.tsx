import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { copy } from "../copy";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { useLocale } from "../locale";
import {
  getReviewLanguagePref,
  setReviewLanguagePref,
  type ReviewLanguagePref,
} from "../lib/preferences";
import { accentBtn, secondaryBtn } from "../components/ui";

export function SettingsPage() {
  const { locale, setLocale } = useLocale();
  const t = copy[locale];
  const auth = useAuth();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();
  const [reviewLang, setReviewLang] = useState<ReviewLanguagePref>(() => getReviewLanguagePref());
  const [saved, setSaved] = useState(false);

  function saveReviewLang(next: ReviewLanguagePref) {
    setReviewLang(next);
    setReviewLanguagePref(next);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1600);
  }

  return (
    <div className="settings-page">
      <header className="settings-head">
        <p className="settings-kicker">{t.navSettings}</p>
        <h1 className="settings-title">{t.settingsTitle}</h1>
        <p className="settings-lede">{t.settingsLede}</p>
      </header>

      <div className="settings-stack">
        <section className="settings-panel" aria-labelledby="settings-account">
          <h2 id="settings-account" className="settings-section-title">
            {t.settingsAccount}
          </h2>
          <div className="settings-identity">
            <div className="settings-identity-mark" aria-hidden="true">
              {(auth.user?.displayName ?? "?").slice(0, 1).toUpperCase()}
            </div>
            <div className="settings-identity-copy">
              <p className="settings-identity-name">{auth.user?.displayName}</p>
              <p className="settings-identity-email">{auth.user?.email}</p>
              <p className="settings-identity-role">
                {auth.user?.role === "counsel" ? t.authRoleCounsel : t.authRoleAnalyst}
              </p>
            </div>
          </div>
          <p className="settings-note">{t.settingsAccountNote}</p>
          <div className="settings-perms">
            <p className="settings-label">{t.settingsPermissions}</p>
            <ul className="settings-perm-list">
              <li className={auth.permissions.runReview ? "is-allowed" : "is-denied"}>{t.settingsPermRun}</li>
              <li className={auth.permissions.uploadContract ? "is-allowed" : "is-denied"}>
                {t.settingsPermUpload}
              </li>
              <li className={auth.permissions.researchChat ? "is-allowed" : "is-denied"}>
                {t.settingsPermResearch}
              </li>
              <li className={auth.permissions.approveMemo ? "is-allowed" : "is-denied"}>
                {auth.permissions.approveMemo ? t.settingsPermApprove : t.settingsPermApproveDenied}
              </li>
            </ul>
          </div>
        </section>

        <section className="settings-panel" aria-labelledby="settings-appearance">
          <h2 id="settings-appearance" className="settings-section-title">
            {t.settingsAppearance}
          </h2>
          <div className="settings-row">
            <div>
              <p className="settings-label">{t.settingsTheme}</p>
              <p className="settings-hint">{t.settingsThemeHint}</p>
            </div>
            <div className="settings-choice" role="group" aria-label={t.settingsTheme}>
              <button
                type="button"
                className={`settings-chip ${theme === "light" ? "is-active" : ""}`}
                aria-pressed={theme === "light"}
                onClick={() => setTheme("light")}
              >
                {t.settingsThemeLight}
              </button>
              <button
                type="button"
                className={`settings-chip ${theme === "dark" ? "is-active" : ""}`}
                aria-pressed={theme === "dark"}
                onClick={() => setTheme("dark")}
              >
                {t.settingsThemeDark}
              </button>
            </div>
          </div>
          <div className="settings-row">
            <div>
              <p className="settings-label">{t.settingsLanguage}</p>
              <p className="settings-hint">{t.settingsLanguageHint}</p>
            </div>
            <div className="settings-choice" role="group" aria-label={t.settingsLanguage}>
              <button
                type="button"
                className={`settings-chip ${locale === "en" ? "is-active" : ""}`}
                aria-pressed={locale === "en"}
                onClick={() => setLocale("en")}
              >
                {t.langEn}
              </button>
              <button
                type="button"
                className={`settings-chip ${locale === "ar" ? "is-active" : ""}`}
                aria-pressed={locale === "ar"}
                onClick={() => setLocale("ar")}
              >
                {t.langAr}
              </button>
            </div>
          </div>
        </section>

        <section className="settings-panel" aria-labelledby="settings-review">
          <h2 id="settings-review" className="settings-section-title">
            {t.settingsReview}
          </h2>
          <div className="settings-row">
            <div>
              <p className="settings-label">{t.settingsReviewLang}</p>
              <p className="settings-hint">{t.settingsReviewLangHint}</p>
            </div>
            <div className="settings-choice" role="group" aria-label={t.settingsReviewLang}>
              {(
                [
                  ["en", t.settingsReviewLangEn],
                  ["ar", t.settingsReviewLangAr],
                  ["both", t.settingsReviewLangBoth],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={`settings-chip ${reviewLang === value ? "is-active" : ""}`}
                  aria-pressed={reviewLang === value}
                  onClick={() => saveReviewLang(value)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          {saved ? <p className="settings-saved">{t.settingsSaved}</p> : null}
        </section>

        <section className="settings-panel" aria-labelledby="settings-session">
          <h2 id="settings-session" className="settings-section-title">
            {t.settingsSession}
          </h2>
          <p className="settings-hint settings-hint-block">{t.settingsSessionHint}</p>
          <div className="settings-actions">
            <Link to="/review/select" className={secondaryBtn}>
              {t.navReview}
            </Link>
            <button
              type="button"
              className={accentBtn}
              onClick={() => {
                auth.logout();
                navigate("/");
              }}
            >
              {t.navLogout}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
