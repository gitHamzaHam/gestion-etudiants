import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import type { AuthUser, UserRole } from "../../types/auth";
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

function getUserInitials(user: AuthUser | null): string {
  if (!user) {
    return "AD";
  }
  const words = user.fullName
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0);

  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  if (words.length === 1 && words[0].length >= 2) {
    return words[0].slice(0, 2).toUpperCase();
  }
  if (words.length === 1 && words[0].length === 1) {
    return words[0].toUpperCase();
  }
  return user.role === "ROLE_ADMIN" ? "AD" : "IN";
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
  const profileMenuId = useId();
  const location = useLocation();
  const { user, logout } = useAuth();
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const profileContainerRef = useRef<HTMLDivElement | null>(null);
  const profileButtonRef = useRef<HTMLButtonElement | null>(null);
  const mainRef = useRef<HTMLElement | null>(null);
  const backToTopRef = useRef<HTMLButtonElement | null>(null);
  const prevPathnameRef = useRef<string>(location.pathname);
  const wasBackToTopShownRef = useRef(false);

  const [showBackToTop, setShowBackToTop] = useState(false);

  const [profileOpenPathname, setProfileOpenPathname] = useState<string | null>(
    null,
  );
  const isProfileOpen = profileOpenPathname === location.pathname;

  const toggleProfileMenu = useCallback(() => {
    setProfileOpenPathname((prev) =>
      prev === location.pathname ? null : location.pathname,
    );
  }, [location.pathname]);

  const closeProfileMenu = useCallback(() => {
    setProfileOpenPathname(null);
  }, []);

  useEffect(() => {
    if (!isProfileOpen) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (
        profileContainerRef.current &&
        event.target instanceof Node &&
        !profileContainerRef.current.contains(event.target)
      ) {
        closeProfileMenu();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeProfileMenu();
        profileButtonRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isProfileOpen, closeProfileMenu]);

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

  useEffect(() => {
    const mainEl = mainRef.current;
    if (!mainEl) {
      return;
    }

    const handleScroll = () => {
      setShowBackToTop(mainEl.scrollTop > 300);
    };

    handleScroll();
    mainEl.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      mainEl.removeEventListener("scroll", handleScroll);
    };
  }, []);

  useLayoutEffect(() => {
    if (prevPathnameRef.current === location.pathname) {
      return;
    }
    prevPathnameRef.current = location.pathname;
    const mainEl = mainRef.current;
    if (!mainEl) {
      return;
    }
    const params = new URLSearchParams(location.search);
    const hasTargetParam =
      params.has("focusId") || params.has("highlight") || params.has("id");
    if (!hasTargetParam) {
      mainEl.scrollTop = 0;
    }
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (wasBackToTopShownRef.current && !showBackToTop) {
      if (document.activeElement === backToTopRef.current) {
        mainRef.current?.focus({ preventScroll: true });
      }
    }
    wasBackToTopShownRef.current = showBackToTop;
  }, [showBackToTop]);

  const handleBackToTop = useCallback(() => {
    const mainEl = mainRef.current;
    if (!mainEl) {
      return;
    }
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    mainEl.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
    mainEl.focus({ preventScroll: true });
  }, []);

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
          <span className="app-header__title">Espace administration</span>
        </div>
        <div className="app-header__end">
          <ThemeToggle iconOnly />
          <div ref={profileContainerRef} className="app-header__profile">
            <button
              ref={profileButtonRef}
              type="button"
              className="app-header__profile-btn"
              aria-haspopup="menu"
              aria-expanded={isProfileOpen}
              aria-controls={profileMenuId}
              aria-label="Menu du profil"
              onClick={toggleProfileMenu}
            >
              <span className="app-header__avatar" aria-hidden="true">
                {getUserInitials(user)}
              </span>
              <svg
                className="app-header__chevron"
                viewBox="0 0 24 24"
                width="14"
                height="14"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>

            {isProfileOpen ? (
              <div
                id={profileMenuId}
                role="menu"
                className="app-header__profile-menu"
                aria-label="Options du profil"
              >
                {user ? (
                  <div className="app-header__profile-info">
                    <span className="app-header__profile-name">
                      {user.fullName}
                    </span>
                    <span className="app-header__profile-email">
                      {user.email}
                    </span>
                    <span className="app-header__profile-role">
                      {formatRoleLabel(user.role)}
                    </span>
                  </div>
                ) : null}
                <div className="app-header__profile-divider" role="separator" />
                <button
                  type="button"
                  role="menuitem"
                  className="app-header__profile-logout"
                  onClick={() => {
                    closeProfileMenu();
                    logout();
                  }}
                >
                  <svg
                    viewBox="0 0 24 24"
                    width="15"
                    height="15"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                    <polyline points="16 17 21 12 16 7" />
                    <line x1="21" y1="12" x2="9" y2="12" />
                  </svg>
                  <span>Déconnexion</span>
                </button>
              </div>
            ) : null}
          </div>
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
        ref={mainRef}
        tabIndex={-1}
        className="app-main"
        inert={isMobileDrawerActive || undefined}
      >
        <div className="app-main__inner">
          <Outlet />
        </div>
        <button
          ref={backToTopRef}
          type="button"
          className={`app-back-to-top${showBackToTop ? " app-back-to-top--visible" : ""}`}
          aria-label="Revenir en haut"
          aria-hidden={!showBackToTop || undefined}
          tabIndex={showBackToTop ? 0 : -1}
          onClick={handleBackToTop}
        >
          <svg
            viewBox="0 0 24 24"
            width="20"
            height="20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.25"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 19V5" />
            <path d="m5 12 7-7 7 7" />
          </svg>
        </button>
      </main>
    </div>
  );
}
