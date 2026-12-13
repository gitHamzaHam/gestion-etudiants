import { useId, useState, type FormEvent } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { ErrorBanner } from "../components/ui/ErrorBanner";
import { ThemeToggle } from "../components/ui/ThemeToggle";
import { useApiMutation } from "../hooks/useApiMutation";
import { useAuth } from "../hooks/useAuth";
import "./LoginPage.css";

interface LocationState {
  from?: {
    pathname?: string;
    search?: string;
    hash?: string;
  };
}

function resolveRedirectTarget(state: unknown): string {
  if (typeof state !== "object" || state === null) {
    return "/";
  }

  const { from } = state as LocationState;
  if (!from?.pathname || from.pathname === "/login") {
    return "/";
  }

  return `${from.pathname}${from.search ?? ""}${from.hash ?? ""}`;
}

export function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const location = useLocation();
  const emailId = useId();
  const passwordId = useId();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const { mutate, isSubmitting, error, resetError } = useApiMutation(login);

  if (isAuthenticated) {
    return <Navigate to={resolveRedirectTarget(location.state)} replace />;
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await mutate({
      email: email.trim(),
      password,
    });
  };

  const applyDemoCredentials = (demoEmail: string, demoPassword: string) => {
    resetError();
    setEmail(demoEmail);
    setPassword(demoPassword);
  };

  return (
    <div className="login-page">
      <header className="login-page__topbar">
        <ThemeToggle />
      </header>

      <main className="login-page__main">
        <section className="login-card" aria-labelledby="login-card-title">
          <div className="login-card__header">
            <span className="login-card__badge">Gestion École</span>
            <h1 id="login-card-title" className="login-card__title">
              Espace Administration
            </h1>
            <p className="login-card__subtitle">
              Connectez-vous avec votre compte interne pour accéder à la
              plateforme.
            </p>
          </div>

          {error ? <ErrorBanner error={error} /> : null}

          <form className="login-form" onSubmit={handleSubmit}>
            <div className="login-form__field">
              <label className="login-form__label" htmlFor={emailId}>
                Adresse e-mail
              </label>
              <input
                id={emailId}
                className="login-form__input"
                type="email"
                name="email"
                autoComplete="username"
                spellCheck={false}
                enterKeyHint="next"
                required
                placeholder="admin@ecole.ma"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (error) {
                    resetError();
                  }
                }}
              />
            </div>

            <div className="login-form__field">
              <label className="login-form__label" htmlFor={passwordId}>
                Mot de passe
              </label>
              <div className="login-form__password-wrap">
                <input
                  id={passwordId}
                  className="login-form__input login-form__input--password"
                  type={showPassword ? "text" : "password"}
                  name="password"
                  autoComplete="current-password"
                  enterKeyHint="done"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    if (error) {
                      resetError();
                    }
                  }}
                />
                <button
                  type="button"
                  className="login-form__toggle-pw"
                  aria-pressed={showPassword}
                  aria-label={
                    showPassword
                      ? "Masquer le mot de passe"
                      : "Afficher le mot de passe"
                  }
                  onClick={() => setShowPassword((prev) => !prev)}
                >
                  {showPassword ? "Masquer" : "Afficher"}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="login-form__submit"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Connexion en cours…" : "Se connecter"}
            </button>
          </form>

          <div className="login-demo">
            <p className="login-demo__label">
              Accès rapide (environnement local)
            </p>
            <div className="login-demo__actions">
              <button
                type="button"
                className="login-demo__btn"
                disabled={isSubmitting}
                onClick={() =>
                  applyDemoCredentials("admin@ecole.ma", "Admin123!")
                }
              >
                Compte Admin (Démo)
              </button>
              <button
                type="button"
                className="login-demo__btn"
                disabled={isSubmitting}
                onClick={() =>
                  applyDemoCredentials("invite@ecole.ma", "Invite123!")
                }
              >
                Compte Invité (Test 403)
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
