import { useCallback, useEffect, useSyncExternalStore } from "react";

export type Theme = "light" | "dark";

export interface UseThemeResult {
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
}

const THEME_STORAGE_KEY = "app-theme";
const listeners = new Set<() => void>();

function normalizeTheme(value: string | null): Theme {
  return value === "dark" ? "dark" : "light";
}

function getThemeSnapshot(): Theme {
  if (typeof window === "undefined") {
    return "light";
  }

  try {
    return normalizeTheme(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return "light";
  }
}

function getServerThemeSnapshot(): Theme {
  return "light";
}

function applyThemeAttribute(theme: Theme): void {
  if (typeof document !== "undefined") {
    document.documentElement.setAttribute("data-theme", theme);
  }
}

function notifyThemeChange(): void {
  for (const listener of listeners) {
    listener();
  }
}

function subscribeTheme(onStoreChange: () => void): () => void {
  listeners.add(onStoreChange);

  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === THEME_STORAGE_KEY) {
      applyThemeAttribute(getThemeSnapshot());
      onStoreChange();
    }
  };

  window.addEventListener("storage", handleStorage);

  return () => {
    listeners.delete(onStoreChange);
    window.removeEventListener("storage", handleStorage);
  };
}

function persistTheme(nextTheme: Theme): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
  } catch {
    // Ignore storage quota / privacy mode errors; attribute still updates.
  }
  applyThemeAttribute(nextTheme);
  notifyThemeChange();
}

export function useTheme(): UseThemeResult {
  const theme = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot,
  );

  useEffect(() => {
    applyThemeAttribute(theme);
  }, [theme]);

  const setTheme = useCallback((nextTheme: Theme) => {
    persistTheme(nextTheme);
  }, []);

  const toggleTheme = useCallback(() => {
    const current = getThemeSnapshot();
    persistTheme(current === "dark" ? "light" : "dark");
  }, []);

  return { theme, toggleTheme, setTheme };
}
