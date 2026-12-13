import type { ApiError } from "../../types/problemDetail";
import "./ErrorBanner.css";

export interface ErrorBannerProps {
  error: ApiError;
  onRetry?: () => void;
  retryLabel?: string;
}

export function ErrorBanner({
  error,
  onRetry,
  retryLabel = "Réessayer",
}: ErrorBannerProps) {
  const statusLabel = error.status > 0 ? `HTTP ${error.status}` : "Hors ligne";
  const fieldErrors = error.errors ? Object.entries(error.errors) : [];

  return (
    <div className="error-banner" role="alert">
      <div className="error-banner__content">
        <div className="error-banner__header">
          <span className="error-banner__title">{error.title}</span>
          <span className="error-banner__badge">{statusLabel}</span>
        </div>
        <p className="error-banner__detail">{error.detail}</p>
        {fieldErrors.length > 0 ? (
          <ul className="error-banner__errors">
            {fieldErrors.map(([field, message]) => (
              <li key={field} className="error-banner__error-item">
                <strong className="error-banner__error-field">{field}</strong>:{" "}
                {message}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      {onRetry ? (
        <button
          type="button"
          className="error-banner__retry"
          onClick={onRetry}
        >
          {retryLabel}
        </button>
      ) : null}
    </div>
  );
}
