import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { AuthApiError } from "../api/auth";
import { copy } from "../copy";
import { useAuth } from "../context/AuthContext";
import { useLocale } from "../locale";
import { AppChrome } from "../components/AppChrome";
import { accentBtn } from "../components/ui";

export function LoginPage() {
  const { locale } = useLocale();
  const t = copy[locale];
  const auth = useAuth();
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
      <AppChrome health={null} />
      <main className="auth-split">
        <aside className="auth-visual" aria-hidden="true">
          <img src="/counsel-desk.jpg" alt="" className="auth-visual-media" />
          <div className="auth-visual-veil" />
          <p className="auth-visual-caption">{t.landTagline}</p>
        </aside>
        <section className="auth-main">
          <div className="auth-card">
            <header className="auth-brand">
              <h1 className="auth-title">{t.authLoginTitle}</h1>
              <p className="auth-lede">{t.authLoginLede}</p>
            </header>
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
              <label className="auth-field">
                <span>{t.authPassword}</span>
                <input
                  className="auth-input"
                  type="password"
                  autoComplete="current-password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
              {error ? (
                <p className="auth-error" role="alert">
                  {error}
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
