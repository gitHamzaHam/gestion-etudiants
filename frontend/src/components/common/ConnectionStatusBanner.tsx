import type { UseApiResourceResult } from "../../hooks/useApiResource";
import { ErrorBanner } from "../ui/ErrorBanner";
import "./ConnectionStatusBanner.css";

interface ConnectionStatusBannerProps {
  label: string;
  state: UseApiResourceResult<readonly unknown[]>;
}

export function ConnectionStatusBanner({
  label,
  state,
}: ConnectionStatusBannerProps) {
  if (state.isLoading) {
    return (
      <div
        className="status-banner status-banner--loading"
        aria-live="polite"
      >
        <div className="status-banner__content">
          <div className="status-banner__header">
            <span>{label}</span>
          </div>
          <p className="status-banner__detail">
            Vérification de la connexion au service…
          </p>
        </div>
      </div>
    );
  }

  if (state.error !== null) {
    return <ErrorBanner error={state.error} onRetry={state.refetch} />;
  }

  const count = Array.isArray(state.data) ? state.data.length : 0;
  return (
    <div
      className="status-banner status-banner--success"
      aria-live="polite"
    >
      <div className="status-banner__content">
        <div className="status-banner__header">
          <span>{label}</span>
          <span className="status-banner__badge">Connecté</span>
        </div>
        <p className="status-banner__detail">
          {count} élément(s) récupéré(s)
        </p>
      </div>
    </div>
  );
}
