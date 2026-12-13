import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import type { UserRole } from "../../types/auth";
import { ThemeToggle } from "../ui/ThemeToggle";
import { Sidebar } from "./Sidebar";
import "./AppLayout.css";

const ROLE_LABELS: Record<string, string> = {
  ROLE_ADMIN: "Administration",
  ROLE_GUEST: "Invité",
};

function formatRoleLabel(role: UserRole): string {
  return Object.hasOwn(ROLE_LABELS, role) ? ROLE_LABELS[role] : role;
}

const MOBILE_MEDIA_QUERY = "(max-width: 768px)";

function subscribeMobileQuery(onStoreChange: () => void): () => void {
  const mediaQuery = window.matchMedia(MOBILE_MEDIA_QUERY);
  mediaQuery.addEventListener("change", onStoreChange);
  return () => {
    mediaQuery.removeEventListener("change", onStoreChange);
  };
}

function getMobileSnapshot(): boolean {
  return window.matchMedia(MOBILE_MEDIA_QUERY).matches;
}

function getServerMobileSnapshot(): boolean {
  return false;
}

export function AppLayout() {
  const sidebarId = useId();
  const location = useLocation();
  const { user, logout } = useAuth();
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  const isMobile = useSyncExternalStore(
    subscribeMobileQuery,
    getMobileSnapshot,
    getServerMobileSnapshot,
  );
  const [openPathname, setOpenPathname] = useState<string | null>(null);
  const wasOpenRef = useRef(false);

  const isMobileDrawerActive = isMobile && openPathname === location.pathname;

  const openDrawer = useCallback(() => {
    setOpenPathname(location.pathname);
  }, [location.pathname]);

  const closeDrawer = useCallback(() => {
    setOpenPathname(null);
  }, []);

  useEffect(() => {
    if (!isMobileDrawerActive) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeDrawer();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isMobileDrawerActive, closeDrawer]);

  useEffect(() => {
    if (isMobileDrawerActive) {
      wasOpenRef.current = true;
      closeButtonRef.current?.focus();
    } else if (wasOpenRef.current) {
      wasOpenRef.current = false;
      if (isMobile) {
        menuButtonRef.current?.focus();
      }
    }
  }, [isMobile, isMobileDrawerActive]);

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Aller au contenu principal
      </a>

      <header className="app-header">
        <div className="app-header__start">
          <button
            ref={menuButtonRef}
            type="button"
            className="app-header__menu-btn"
            aria-expanded={isMobileDrawerActive}
            aria-controls={sidebarId}
            aria-label="Ouvrir le menu de navigation"
            onClick={openDrawer}
          >
            <svg
              viewBox="0 0 24 24"
              width="20"
              height="20"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <span className="app-header__title">Espace Administration</span>
        </div>
        <div className="app-header__end">
          <ThemeToggle />
          {user ? (
            <span
              className={
                user.role === "ROLE_ADMIN"
                  ? "app-header__role-badge app-header__role-badge--admin"
                  : "app-header__role-badge app-header__role-badge--guest"
              }
              title={`${user.fullName} (${user.email})`}
            >
              {formatRoleLabel(user.role)}
            </span>
          ) : null}
          <button
            type="button"
            className="app-header__logout"
            onClick={logout}
          >
            Déconnexion
          </button>
        </div>
      </header>

      <Sidebar
        id={sidebarId}
        isOpen={isMobileDrawerActive}
        onClose={closeDrawer}
        closeButtonRef={closeButtonRef}
      />

      {isMobileDrawerActive ? (
        <button
          type="button"
          className="sidebar-backdrop"
          aria-label="Fermer le menu"
          onClick={closeDrawer}
        />
      ) : null}

      <main
        id="main-content"
        className="app-main"
        inert={isMobileDrawerActive || undefined}
      >
        <svg
          className="app-main__watermark"
          viewBox="0 0 240 240"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          focusable="false"
        >
          <path d="M40 198V98a80 80 0 0 1 160 0v100" />
          <path d="M56 198V98a64 64 0 0 1 128 0v100" />
          <path d="M28 198h184" />
          <circle cx="120" cy="76" r="10" />
          <path d="M120 42v24M120 86l-32 58M120 86l32 58" />
          <path d="M96 122a32 32 0 0 0 48 0" />
          <path d="M72 152c16-8 34-6 48 4 14-10 32-12 48-4v32c-16-8-34-6-48 4-14-10-32-12-48-4z" />
          <path d="M120 156v32" />
          <path d="M84 166c10-4 20-3 28 2M156 166c-10-4-20-3-28 2" />
        </svg>
        <div className="app-main__inner">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
