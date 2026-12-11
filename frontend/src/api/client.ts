import axios from "axios";
import {
  clearAuthSession,
  getStoredToken,
  hasAuthClearListeners,
} from "../context/authStorage";
import { ApiError, isProblemDetail, toApiError } from "../types/problemDetail";

export const apiClient = axios.create({
  baseURL: "http://localhost:8888",
  headers: {
    "Content-Type": "application/json",
  },
});

function isLoginRequest(url?: string): boolean {
  if (!url) {
    return false;
  }

  try {
    const base = apiClient.defaults.baseURL ?? "http://localhost:8888";
    const { pathname } = new URL(url, base);
    return pathname.replace(/\/+$/, "") === "/auth/login";
  } catch {
    return url.replace(/\/+$/, "") === "/auth/login";
  }
}

apiClient.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers.setAuthorization(`Bearer ${token}`);
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isCancel(error)) {
      return Promise.reject(error);
    }

    if (axios.isAxiosError(error)) {
      if (!error.response) {
        return Promise.reject(
          new ApiError({
            message:
              "Impossible de joindre la passerelle API (http://localhost:8888).",
            status: 0,
            title: "Passerelle inaccessible",
            detail:
              "Impossible de joindre la passerelle API. Vérifiez que le service gateway est démarré sur http://localhost:8888.",
          }),
        );
      }

      const { status, statusText, data } = error.response;

      if (status === 401 && !isLoginRequest(error.config?.url)) {
        clearAuthSession();
        if (
          !hasAuthClearListeners() &&
          typeof window !== "undefined" &&
          window.location.pathname !== "/login"
        ) {
          window.location.replace("/login");
        }
      }

      const fallbackTitle = statusText || `Erreur HTTP ${status}`;

      if (isProblemDetail(data)) {
        const title = data.title ?? fallbackTitle;
        const detail =
          data.detail ?? data.title ?? (statusText || error.message);

        return Promise.reject(
          new ApiError({
            message: detail,
            status: data.status ?? status,
            title,
            detail,
            type: data.type,
            instance: data.instance,
            errors: data.errors,
          }),
        );
      }

      const detail = statusText || error.message;
      return Promise.reject(
        new ApiError({
          message: detail,
          status,
          title: fallbackTitle,
          detail,
        }),
      );
    }

    return Promise.reject(toApiError(error));
  },
);
