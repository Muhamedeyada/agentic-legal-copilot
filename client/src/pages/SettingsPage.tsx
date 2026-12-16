import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AuthApiError,
  listManagedUsers,
  updateManagedUserRole,
  type AuthUser,
  type UserRole,
} from "../api/auth";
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

  const [inviteCode, setInviteCode] = useState("");
  const [inviteBusy, setInviteBusy] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteSuccess, setInviteSuccess] = useState<string | null>(null);

  const [teamUsers, setTeamUsers] = useState<AuthUser[]>([]);
  const [teamBusyId, setTeamBusyId] = useState<string | null>(null);
  const [teamError, setTeamError] = useState<string | null>(null);
  const [teamStatus, setTeamStatus] = useState<string | null>(null);

  const canManageRoles = Boolean(auth.permissions.manageRoles);

  useEffect(() => {
    if (!canManageRoles || !auth.token) {
      return;
    }
    let cancelled = false;
    void listManagedUsers(auth.token)
      .then((users) => {
        if (!cancelled) {
          setTeamUsers(users);
          setTeamError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setTeamError(err instanceof AuthApiError ? err.message : "Failed to load team accounts.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [canManageRoles, auth.token]);

  function saveReviewLang(next: ReviewLanguagePref) {
    setReviewLang(next);
    setReviewLanguagePref(next);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1600);
  }

  async function onUnlockCounsel(e: FormEvent) {
    e.preventDefault();
    if (!inviteCode.trim()) {
      return;
    }
    setInviteBusy(true);
    setInviteError(null);
    setInviteSuccess(null);
    try {
      await auth.redeemCounselCode(inviteCode.trim());
      setInviteCode("");
      setInviteSuccess(t.settingsUnlockSuccess);
    } catch (err) {
      setInviteError(err instanceof AuthApiError ? err.message : t.authFailed);
    } finally {
      setInviteBusy(false);
    }
  }

  async function onChangeUserRole(userId: string, nextRole: UserRole) {
    if (!auth.token) {
      return;
    }
    setTeamBusyId(userId);
    setTeamError(null);
    setTeamStatus(null);
    try {
      const updated = await updateManagedUserRole(auth.token, userId, nextRole);
      setTeamUsers((prev) => prev.map((u) => (u.id === userId ? updated.user : u)));
      if (userId === auth.user?.id) {
        await auth.refreshProfile();
      }
      setTeamStatus(t.settingsTeamUpdated);
      window.setTimeout(() => setTeamStatus(null), 1800);
    } catch (err) {
      setTeamError(err instanceof AuthApiError ? err.message : "Failed to update role.");
    } finally {
      setTeamBusyId(null);
    }
  }

  function labelForRole(role: UserRole | undefined) {
    if (role === "admin") return t.authRoleAdmin;
    if (role === "counsel") return t.authRoleCounsel;
    return t.authRoleAnalyst;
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
              <p className="settings-identity-role">{labelForRole(auth.user?.role)}</p>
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

          {auth.user?.role === "analyst" ? (
            <form className="auth-form mt-4" onSubmit={onUnlockCounsel}>
              <p className="settings-label">{t.settingsUnlockTitle}</p>
              <p className="settings-hint">{t.settingsUnlockHint}</p>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  className="auth-input flex-1 min-w-[200px]"
                  type="password"
                  autoComplete="off"
                  placeholder={t.settingsUnlockPlaceholder}
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                />
                <button
                  type="submit"
                  className={accentBtn}
                  disabled={inviteBusy || inviteCode.trim().length === 0}
                >
                  {inviteBusy ? t.authBusy : t.settingsUnlockSubmit}
                </button>
              </div>
              {inviteError ? (
                <p className="auth-error" role="alert">
                  {inviteError}
                </p>
              ) : null}
              {inviteSuccess ? (
                <p className="settings-saved" role="status">
                  {inviteSuccess}
                </p>
              ) : null}
            </form>
          ) : null}
        </section>

        {canManageRoles ? (
          <section className="settings-panel" aria-labelledby="settings-team">
            <h2 id="settings-team" className="settings-section-title">
              {t.settingsTeamTitle}
            </h2>
            <p className="settings-hint settings-hint-block">{t.settingsTeamHint}</p>
            {teamError ? (
              <p className="auth-error" role="alert">
                {teamError}
              </p>
            ) : null}
            {teamStatus ? (
              <p className="settings-saved" role="status">
                {teamStatus}
              </p>
            ) : null}
            {teamUsers.length === 0 ? (
              <p className="settings-note">{t.settingsTeamEmpty}</p>
            ) : (
              <div className="space-y-3">
                {teamUsers.map((member) => (
                  <div key={member.id} className="settings-row">
                    <div>
                      <p className="settings-label">{member.displayName}</p>
                      <p className="settings-hint">{member.email}</p>
                    </div>
                    <div className="settings-choice" role="group" aria-label={member.email}>
                      {(["analyst", "counsel", "admin"] as const).map((r) => (
                        <button
                          key={r}
                          type="button"
                          disabled={teamBusyId === member.id}
                          className={`settings-chip ${member.role === r ? "is-active" : ""}`}
                          aria-pressed={member.role === r}
                          onClick={() => void onChangeUserRole(member.id, r)}
                        >
                          {labelForRole(r)}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        ) : null}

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
