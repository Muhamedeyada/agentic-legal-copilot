import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { AuthApiError } from "../api/auth";
import { copy } from "../copy";
import { useAuth } from "../context/AuthContext";
import { useAuthHealth } from "../hooks/useAuthDurable";
import { useLocale } from "../locale";
import { AppChrome } from "../components/AppChrome";
import { BrandMark } from "../components/BrandMark";
import {
  AlertCircleIcon,
  CheckIcon,
  ScaleIcon,
  SearchIcon,
  ShieldCheckIcon,
} from "../components/Icons";
import { PasswordField } from "../components/PasswordField";
import { accentBtn } from "../components/ui";

export function SignupPage() {
  const { locale } = useLocale();
  const t = copy[locale];
  const auth = useAuth();
  const authHealth = useAuthHealth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? "/review/select";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [role, setRole] = useState<"analyst" | "counsel">("analyst");
  const [counselInviteCode, setCounselInviteCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (auth.ready && auth.user) {
    return <Navigate to={from} replace />;
  }

  const requiresInviteCode = role === "counsel" && Boolean(authHealth?.counselInviteEnabled);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await auth.register({
        email,
        password,
        displayName,
        role,
        ...(requiresInviteCode && counselInviteCode.trim().length > 0
          ? { counselInviteCode: counselInviteCode.trim() }
          : {}),
      });
      if (result.needsEmailConfirmation) {
        setNotice(t.authConfirmEmailNotice);
        return;
      }
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof AuthApiError ? err.message : t.authSignupFailed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="app-shell landing-shell print:hidden">
      <AppChrome />
      <main className="auth-split">
        <aside className="auth-visual" aria-hidden="true">
          <img src="/counsel-desk.jpg" alt="" className="auth-visual-media" />
          <div className="auth-visual-veil" />
          <div className="auth-visual-overlay">
            <div className="auth-visual-brand">
              <BrandMark size={40} />
              <span>{t.product}</span>
            </div>
            <p className="auth-visual-caption">{t.landTagline}</p>
            <ul className="auth-visual-points">
              <li>
                <CheckIcon size={15} />
                <span>{t.landPanel1}</span>
              </li>
              <li>
                <CheckIcon size={15} />
                <span>{t.landPanel3}</span>
              </li>
              <li>
                <CheckIcon size={15} />
                <span>{t.landPanel4}</span>
              </li>
            </ul>
          </div>
        </aside>

        <section className="auth-main">
          <div className="auth-card auth-card-wide">
            <header className="auth-brand">
              <span className="auth-badge">
                <ShieldCheckIcon size={16} />
                <span>{t.counselDesk}</span>
              </span>
              <h1 className="auth-title">{t.authSignupTitle}</h1>
              <p className="auth-lede">{t.authSignupLede}</p>
            </header>

            {authHealth?.authDurable === false ? (
              <p className="auth-ephemeral" role="status">
                {t.authEphemeralWarn}
              </p>
            ) : null}

            <form className="auth-form" onSubmit={onSubmit}>
              <label className="auth-field">
                <span>{t.authDisplayName}</span>
                <input
                  className="auth-input"
                  type="text"
                  autoComplete="name"
                  required
                  minLength={2}
                  maxLength={80}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </label>

              <label className="auth-field">
                <span>{t.authEmail}</span>
                <input
                  className="auth-input"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>

              <PasswordField
                label={t.authPassword}
                value={password}
                onChange={setPassword}
                autoComplete="new-password"
                showLabel={t.authShowPassword}
                hideLabel={t.authHidePassword}
              />

              <fieldset className="auth-role">
                <legend>{t.authRole}</legend>
                <div className="auth-role-grid">
                  <label className={`auth-role-option ${role === "analyst" ? "is-active" : ""}`}>
                    <input
                      className="sr-only"
                      type="radio"
                      name="role"
                      value="analyst"
                      checked={role === "analyst"}
                      onChange={() => setRole("analyst")}
                    />
                    <span className="auth-role-top">
                      <span className="auth-role-icon" aria-hidden="true">
                        <SearchIcon size={17} />
                      </span>
                      <span className="auth-role-check" aria-hidden="true">
                        {role === "analyst" ? <CheckIcon size={13} /> : null}
                      </span>
                    </span>
                    <span className="auth-role-name">{t.authRoleAnalyst}</span>
                    <span className="auth-role-caps">{t.authRoleAnalystCaps}</span>
                  </label>

                  <label className={`auth-role-option ${role === "counsel" ? "is-active" : ""}`}>
                    <input
                      className="sr-only"
                      type="radio"
                      name="role"
                      value="counsel"
                      checked={role === "counsel"}
                      onChange={() => setRole("counsel")}
                    />
                    <span className="auth-role-top">
                      <span className="auth-role-icon" aria-hidden="true">
                        <ScaleIcon size={17} />
                      </span>
                      <span className="auth-role-check" aria-hidden="true">
                        {role === "counsel" ? <CheckIcon size={13} /> : null}
                      </span>
                    </span>
                    <span className="auth-role-name">{t.authRoleCounsel}</span>
                    <span className="auth-role-caps">{t.authRoleCounselCaps}</span>
                  </label>
                </div>
                <p className="auth-role-hint">{t.authRoleHint}</p>
              </fieldset>

              {requiresInviteCode ? (
                <label className="auth-field">
                  <span>{t.authInviteLabel}</span>
                  <input
                    className="auth-input"
                    type="password"
                    autoComplete="off"
                    required
                    placeholder={t.authInvitePlaceholder}
                    value={counselInviteCode}
                    onChange={(e) => setCounselInviteCode(e.target.value)}
                  />
                </label>
              ) : null}

              {notice ? (
                <p className="auth-durable" role="status">
                  {notice}
                </p>
              ) : null}

              {error ? (
                <p className="auth-error" role="alert">
                  <AlertCircleIcon size={16} />
                  <span>{error}</span>
                </p>
              ) : null}

              <button type="submit" className={`${accentBtn} auth-submit`} disabled={busy}>
                {busy ? t.authBusy : t.authSubmitSignup}
              </button>
            </form>

            <p className="auth-switch">
              <span>{t.authHaveAccount}</span>
              <Link to="/login" state={{ from }} className="auth-switch-link">
                {t.authGoLogin}
              </Link>
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
