import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { loginLocal } from "../api/authApi";
import type { LoginCredentials, LoginResponse } from "../types/auth";
import {
  AUTH_TOKEN_KEY,
  AUTH_USER_KEY,
  AuthContext,
  clearAuthSession,
  persistAuthSession,
  readAuthSession,
  subscribeAuthClear,
  type AuthContextValue,
  type AuthState,
} from "./authStorage";

export interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [authState, setAuthState] = useState<AuthState>(() => readAuthSession());

  useEffect(() => {
    const unsubscribeClear = subscribeAuthClear(() => {
      setAuthState({ token: null, user: null });
    });

    const handleStorage = (event: StorageEvent) => {
      if (
        event.key === null ||
        event.key === AUTH_TOKEN_KEY ||
        event.key === AUTH_USER_KEY
      ) {
        setAuthState(readAuthSession());
      }
    };

    window.addEventListener("storage", handleStorage);
    return () => {
      unsubscribeClear();
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  const login = useCallback(
    async (credentials: LoginCredentials): Promise<LoginResponse> => {
      const response = await loginLocal(credentials);
      const nextState = persistAuthSession(response);
      setAuthState(nextState);
      return response;
    },
    [],
  );

  const logout = useCallback(() => {
    clearAuthSession();
  }, []);

  const value = useMemo<AuthContextValue>(() => {
    const isAuthenticated = Boolean(authState.token && authState.user);
    return {
      user: authState.user,
      token: authState.token,
      isAuthenticated,
      login,
      logout,
    };
  }, [authState.token, authState.user, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
