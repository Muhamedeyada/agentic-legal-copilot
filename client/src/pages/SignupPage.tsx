import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { AuthApiError, type UserRole } from "../api/auth";
import { copy } from "../copy";
import { useAuth } from "../context/AuthContext";
import { useAuthDurable } from "../hooks/useAuthDurable";
import { useLocale } from "../locale";
import { AppChrome } from "../components/AppChrome";
import { PasswordField } from "../components/PasswordField";
import { accentBtn } from "../components/ui";

export function SignupPage() {
  const { locale } = useLocale();
  const t = copy[locale];
  const auth = useAuth();
  const authDurable = useAuthDurable();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? "/review/select";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [role, setRole] = useState<UserRole>("analyst");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (auth.ready && auth.user) {
    return <Navigate to={from} replace />;
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await auth.register({ email, password, displayName, role });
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
          <p className="auth-visual-caption">{t.landTagline}</p>
        </aside>
        <section className="auth-main">
          <div className="auth-card">
            <header className="auth-brand">
              <h1 className="auth-title">{t.authSignupTitle}</h1>
              <p className="auth-lede">{t.authSignupLede}</p>
            </header>
            {authDurable === false ? (
              <p className="auth-ephemeral" role="status">
                {t.authEphemeralWarn}
              </p>
            ) : authDurable === true ? (
              <p className="auth-durable" role="status">
                {t.authDurableHint}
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
                      type="radio"
                      name="role"
                      value="analyst"
                      checked={role === "analyst"}
                      onChange={() => setRole("analyst")}
                    />
                    <span className="auth-role-name">{t.authRoleAnalyst}</span>
                    <span className="auth-role-caps">{t.authRoleAnalystCaps}</span>
                  </label>
                  <label className={`auth-role-option ${role === "counsel" ? "is-active" : ""}`}>
                    <input
                      type="radio"
                      name="role"
                      value="counsel"
                      checked={role === "counsel"}
                      onChange={() => setRole("counsel")}
                    />
                    <span className="auth-role-name">{t.authRoleCounsel}</span>
                    <span className="auth-role-caps">{t.authRoleCounselCaps}</span>
                  </label>
                </div>
                <p className="auth-role-hint">{t.authRoleHint}</p>
              </fieldset>
              {error ? (
                <p className="auth-error" role="alert">
                  {error}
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
