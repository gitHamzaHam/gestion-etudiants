import axios from "axios";
import { ApiError, isProblemDetail, toApiError } from "../types/problemDetail";

export const apiClient = axios.create({
  baseURL: "http://localhost:8888",
  headers: {
    "Content-Type": "application/json",
  },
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
