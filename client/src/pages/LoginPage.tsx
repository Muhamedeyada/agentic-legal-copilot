import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { AuthApiError } from "../api/auth";
import { copy } from "../copy";
import { useAuth } from "../context/AuthContext";
import { useAuthDurable } from "../hooks/useAuthDurable";
import { useLocale } from "../locale";
import { AppChrome } from "../components/AppChrome";
import { BrandMark } from "../components/BrandMark";
import { AlertCircleIcon, CheckIcon, ShieldCheckIcon } from "../components/Icons";
import { PasswordField } from "../components/PasswordField";
import { accentBtn } from "../components/ui";

export function LoginPage() {
  const { locale } = useLocale();
  const t = copy[locale];
  const auth = useAuth();
  const authDurable = useAuthDurable();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? "/review/select";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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
      await auth.login(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof AuthApiError ? err.message : t.authFailed);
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
                <span>{t.landPanel2}</span>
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
          <div className="auth-card">
            <header className="auth-brand">
              <span className="auth-badge">
                <ShieldCheckIcon size={16} />
                <span>{t.counselDesk}</span>
              </span>
              <h1 className="auth-title">{t.authLoginTitle}</h1>
              <p className="auth-lede">{t.authLoginLede}</p>
            </header>

            {authDurable === false ? (
              <p className="auth-ephemeral" role="status">
                {t.authEphemeralWarn}
              </p>
            ) : null}

            <form className="auth-form" onSubmit={onSubmit}>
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
                autoComplete="current-password"
                showLabel={t.authShowPassword}
                hideLabel={t.authHidePassword}
              />

              {error ? (
                <p className="auth-error" role="alert">
                  <AlertCircleIcon size={16} />
                  <span>{error}</span>
                </p>
              ) : null}

              <button type="submit" className={`${accentBtn} auth-submit`} disabled={busy}>
                {busy ? t.authBusy : t.authSubmitLogin}
              </button>
            </form>

            <p className="auth-switch">
              <span>{t.authNeedAccount}</span>
              <Link to="/signup" state={{ from }} className="auth-switch-link">
                {t.authGoSignup}
              </Link>
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
