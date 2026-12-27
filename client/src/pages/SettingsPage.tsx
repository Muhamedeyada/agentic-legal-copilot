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
import { useAuthHealth } from "../hooks/useAuthDurable";
import { useLocale } from "../locale";
import {
  getReviewLanguagePref,
  setReviewLanguagePref,
  type ReviewLanguagePref,
} from "../lib/preferences";
import {
  AlertCircleIcon,
  ArrowRightIcon,
  CheckIcon,
  FileTextIcon,
  GlobeIcon,
  KeyIcon,
  LockIcon,
  LogOutIcon,
  MoonIcon,
  ScaleIcon,
  ShieldCheckIcon,
  SlidersIcon,
  SunIcon,
  UsersIcon,
} from "../components/Icons";
import { accentBtn, secondaryBtn } from "../components/ui";

export function SettingsPage() {
  const { locale, setLocale } = useLocale();
  const t = copy[locale];
  const auth = useAuth();
  const authHealth = useAuthHealth();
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
  const showUnlockCard = auth.user?.role === "analyst" && authHealth?.counselInviteEnabled !== false;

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

  function roleIcon(role: UserRole | undefined) {
    if (role === "admin") return <ShieldCheckIcon size={14} />;
    if (role === "counsel") return <ScaleIcon size={14} />;
    return <FileTextIcon size={14} />;
  }

  const initials = (auth.user?.displayName ?? "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  const permissionItems = [
    { allowed: auth.permissions.runReview, label: t.settingsPermRun },
    { allowed: auth.permissions.uploadContract, label: t.settingsPermUpload },
    { allowed: auth.permissions.researchChat, label: t.settingsPermResearch },
    {
      allowed: auth.permissions.approveMemo,
      label: auth.permissions.approveMemo ? t.settingsPermApprove : t.settingsPermApproveDenied,
    },
  ];

  return (
    <div className="settings-page">
      <div className="settings-container">
        <header className="settings-head">
          <p className="settings-kicker">{t.navSettings}</p>
          <h1 className="settings-title">{t.settingsTitle}</h1>
          <p className="settings-lede">{t.settingsLede}</p>
        </header>

        <div className="settings-stack">
          <section className="settings-panel settings-hero-panel" aria-labelledby="settings-account">
            <div className="settings-hero-top">
              <div className="settings-identity">
                <div className="settings-identity-mark" aria-hidden="true">
                  {initials || "?"}
                </div>
                <div className="settings-identity-copy">
                  <div className="settings-identity-row">
                    <h2 id="settings-account" className="settings-identity-name">
                      {auth.user?.displayName}
                    </h2>
                    <span className={`settings-role-pill is-${auth.user?.role ?? "analyst"}`}>
                      {roleIcon(auth.user?.role)}
                      <span>{labelForRole(auth.user?.role)}</span>
                    </span>
                  </div>
                  <p className="settings-identity-email">{auth.user?.email}</p>
                </div>
              </div>
              <p className="settings-note">{t.settingsAccountNote}</p>
            </div>

            <div className="settings-perms">
              <p className="settings-label">{t.settingsPermissions}</p>
              <ul className="settings-perm-list">
                {permissionItems.map((item) => (
                  <li key={item.label} className={item.allowed ? "is-allowed" : "is-denied"}>
                    <span className="settings-perm-icon" aria-hidden="true">
                      {item.allowed ? <CheckIcon size={14} /> : <LockIcon size={14} />}
                    </span>
                    <span>{item.label}</span>
                  </li>
                ))}
              </ul>
            </div>

            {showUnlockCard ? (
              <form className="settings-subcard" onSubmit={onUnlockCounsel}>
                <div className="settings-subcard-head">
                  <span className="settings-subcard-icon" aria-hidden="true">
                    <KeyIcon size={16} />
                  </span>
                  <div>
                    <p className="settings-label">{t.settingsUnlockTitle}</p>
                    <p className="settings-hint">{t.settingsUnlockHint}</p>
                  </div>
                </div>
                <div className="settings-unlock-row">
                  <input
                    className="auth-input"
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
                    <AlertCircleIcon size={15} />
                    <span>{inviteError}</span>
                  </p>
                ) : null}
                {inviteSuccess ? (
                  <p className="settings-saved" role="status">
                    <CheckIcon size={14} />
                    <span>{inviteSuccess}</span>
                  </p>
                ) : null}
              </form>
            ) : null}
          </section>

          {canManageRoles ? (
            <section className="settings-panel" aria-labelledby="settings-team">
              <div className="settings-section-head">
                <h2 id="settings-team" className="settings-section-title">
                  <UsersIcon size={16} />
                  <span>{t.settingsTeamTitle}</span>
                </h2>
                <span className="settings-count-pill">{teamUsers.length}</span>
              </div>
              <p className="settings-hint settings-hint-block">{t.settingsTeamHint}</p>
              {teamError ? (
                <p className="auth-error" role="alert">
                  <AlertCircleIcon size={15} />
                  <span>{teamError}</span>
                </p>
              ) : null}
              {teamStatus ? (
                <p className="settings-saved" role="status">
                  <CheckIcon size={14} />
                  <span>{teamStatus}</span>
                </p>
              ) : null}
              {teamUsers.length === 0 ? (
                <p className="settings-note">{t.settingsTeamEmpty}</p>
              ) : (
                <div className="settings-team-list">
                  {teamUsers.map((member) => (
                    <div key={member.id} className="settings-team-row">
                      <div className="settings-team-user">
                        <span className="settings-team-avatar" aria-hidden="true">
                          {(member.displayName || "?").slice(0, 1).toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <p className="settings-team-name">{member.displayName}</p>
                          <p className="settings-team-email">{member.email}</p>
                        </div>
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

          <div className="settings-pref-grid">
            <section className="settings-panel" aria-labelledby="settings-appearance">
              <h2 id="settings-appearance" className="settings-section-title">
                <SunIcon size={16} />
                <span>{t.settingsAppearance}</span>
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
                    <SunIcon size={14} />
                    <span>{t.settingsThemeLight}</span>
                  </button>
                  <button
                    type="button"
                    className={`settings-chip ${theme === "dark" ? "is-active" : ""}`}
                    aria-pressed={theme === "dark"}
                    onClick={() => setTheme("dark")}
                  >
                    <MoonIcon size={14} />
                    <span>{t.settingsThemeDark}</span>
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
                    <GlobeIcon size={14} />
                    <span>{t.langEn}</span>
                  </button>
                  <button
                    type="button"
                    className={`settings-chip ${locale === "ar" ? "is-active" : ""}`}
                    aria-pressed={locale === "ar"}
                    onClick={() => setLocale("ar")}
                  >
                    <GlobeIcon size={14} />
                    <span>{t.langAr}</span>
                  </button>
                </div>
              </div>
            </section>

            <section className="settings-panel" aria-labelledby="settings-review">
              <div className="settings-section-head">
                <h2 id="settings-review" className="settings-section-title">
                  <SlidersIcon size={16} />
                  <span>{t.settingsReview}</span>
                </h2>
                {saved ? (
                  <span className="settings-saved-pill" role="status">
                    <CheckIcon size={13} />
                    <span>{t.settingsSaved}</span>
                  </span>
                ) : null}
              </div>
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
            </section>
          </div>

          <section className="settings-panel settings-session-panel" aria-labelledby="settings-session">
            <div>
              <h2 id="settings-session" className="settings-section-title settings-section-title-inline">
                {t.settingsSession}
              </h2>
              <p className="settings-hint settings-hint-block">{t.settingsSessionHint}</p>
            </div>
            <div className="settings-actions">
              <Link to="/review/select" className={secondaryBtn}>
                <span>{t.navReview}</span>
                <ArrowRightIcon size={15} className="rtl-flip" />
              </Link>
              <button
                type="button"
                className={accentBtn}
                onClick={() => {
                  auth.logout();
                  navigate("/");
                }}
              >
                <LogOutIcon size={15} />
                <span>{t.navLogout}</span>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
