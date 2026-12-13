export interface ProblemDetail {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  errors?: Record<string, string>;
}

export interface ApiErrorOptions {
  message: string;
  status: number;
  title?: string;
  detail?: string;
  type?: string;
  instance?: string;
  errors?: Record<string, string>;
}

export class ApiError extends Error {
  status: number;
  title: string;
  detail: string;
  type?: string;
  instance?: string;
  errors?: Record<string, string>;

  constructor(options: ApiErrorOptions) {
    super(options.message);
    this.name = "ApiError";
    this.status = options.status;
    this.title = options.title ?? "Erreur API";
    this.detail = options.detail ?? options.message;
    this.type = options.type;
    this.instance = options.instance;
    this.errors = options.errors;
  }
}

export function isProblemDetail(value: unknown): value is ProblemDetail {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.detail === "string" ||
    typeof candidate.title === "string" ||
    typeof candidate.status === "number" ||
    typeof candidate.type === "string"
  );
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) {
    return error;
  }
  if (error instanceof Error) {
    return new ApiError({
      message: error.message,
      status: 0,
      title: "Erreur inattendue",
      detail: error.message,
    });
  }
  return new ApiError({
    message: "Une erreur inconnue est survenue.",
    status: 0,
    title: "Erreur inconnue",
    detail: "Une erreur inconnue est survenue.",
  });
}
