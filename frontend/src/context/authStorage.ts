import { createContext } from "react";
import type {
  AuthUser,
  LoginCredentials,
  LoginResponse,
} from "../types/auth";

export const AUTH_TOKEN_KEY = "auth_token";
export const AUTH_USER_KEY = "auth_user";

export interface AuthState {
  token: string | null;
  user: AuthUser | null;
}

export interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (credentials: LoginCredentials) => Promise<LoginResponse>;
  logout: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

const EMPTY_AUTH_STATE: AuthState = {
  token: null,
  user: null,
};

const authClearListeners = new Set<() => void>();

function isValidAuthUser(value: unknown): value is AuthUser {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.email === "string" &&
    candidate.email.length > 0 &&
    typeof candidate.fullName === "string" &&
    typeof candidate.role === "string" &&
    candidate.role.length > 0
  );
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const token = window.localStorage.getItem(AUTH_TOKEN_KEY);
    return token && token.trim().length > 0 ? token : null;
  } catch {
    return null;
  }
}

export function readAuthSession(): AuthState {
  if (typeof window === "undefined") {
    return EMPTY_AUTH_STATE;
  }

  try {
    const token = getStoredToken();
    const rawUser = window.localStorage.getItem(AUTH_USER_KEY);

    if (!token || !rawUser) {
      return EMPTY_AUTH_STATE;
    }

    const parsedUser: unknown = JSON.parse(rawUser);
    if (!isValidAuthUser(parsedUser)) {
      return EMPTY_AUTH_STATE;
    }

    return {
      token,
      user: parsedUser,
    };
  } catch {
    return EMPTY_AUTH_STATE;
  }
}

export function persistAuthSession(response: LoginResponse): AuthState {
  const user: AuthUser = {
    email: response.email,
    fullName: response.fullName,
    role: response.role,
  };

  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(AUTH_TOKEN_KEY, response.token);
      window.localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
    } catch {
      // Ignore storage quota / privacy mode errors; in-memory state still updates.
    }
  }

  return {
    token: response.token,
    user,
  };
}

export function subscribeAuthClear(listener: () => void): () => void {
  authClearListeners.add(listener);
  return () => {
    authClearListeners.delete(listener);
  };
}

export function hasAuthClearListeners(): boolean {
  return authClearListeners.size > 0;
}

export function clearAuthSession(): void {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(AUTH_TOKEN_KEY);
      window.localStorage.removeItem(AUTH_USER_KEY);
    } catch {
      // Ignore storage errors when clearing session.
    }
  }

  for (const listener of authClearListeners) {
    listener();
  }
}
