import type { RefObject } from "react";
import { NavLink } from "react-router-dom";

interface SidebarProps {
  id: string;
  isOpen: boolean;
  onClose: () => void;
  closeButtonRef: RefObject<HTMLButtonElement | null>;
}

interface NavItem {
  to: string;
  label: string;
  end?: boolean;
  icon:
    | "dashboard"
    | "accreditations"
    | "filieres"
    | "semestres"
    | "modules"
    | "professeurs";
}

const NAV_ITEMS: readonly NavItem[] = [
  { to: "/", label: "Tableau de bord", end: true, icon: "dashboard" },
  { to: "/accreditations", label: "Accréditations", icon: "accreditations" },
  { to: "/filieres", label: "Filières", icon: "filieres" },
  { to: "/semestres", label: "Semestres", icon: "semestres" },
  { to: "/modules", label: "Modules", icon: "modules" },
  { to: "/professeurs", label: "Professeurs", icon: "professeurs" },
];

function NavIcon({ icon }: { icon: NavItem["icon"] }) {
  switch (icon) {
    case "dashboard":
      return (
        <svg
          className="sidebar__icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="3" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="3" width="7" height="7" rx="1" />
          <rect x="3" y="14" width="7" height="7" rx="1" />
          <rect x="14" y="14" width="7" height="7" rx="1" />
        </svg>
      );
    case "accreditations":
      return (
        <svg
          className="sidebar__icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 2l3 6 6 .9-4.5 4.3 1.1 6.3L12 16.5 6.4 19.5l1.1-6.3L3 8.9 9 8z" />
        </svg>
      );
    case "filieres":
      return (
        <svg
          className="sidebar__icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
        </svg>
      );
    case "semestres":
      return (
        <svg
          className="sidebar__icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <path d="M16 2v4M8 2v4M3 10h18" />
        </svg>
      );
    case "modules":
      return (
        <svg
          className="sidebar__icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
          <path d="M3.27 6.96L12 12.01l8.73-5.05M12 22.08V12" />
        </svg>
      );
    case "professeurs":
      return (
        <svg
          className="sidebar__icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
  }
}

export function Sidebar({
  id,
  isOpen,
  onClose,
  closeButtonRef,
}: SidebarProps) {
  return (
    <aside
      id={id}
      className={`sidebar${isOpen ? " sidebar--open" : ""}`}
    >
      <div className="sidebar__header">
        <div className="sidebar__brand">
          <span className="sidebar__brand-title">Administration École</span>
          <span className="sidebar__brand-subtitle">Gestion académique</span>
        </div>
        <button
          ref={closeButtonRef}
          type="button"
          className="sidebar__close"
          onClick={onClose}
          aria-label="Fermer le menu de navigation"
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
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>
      </div>

      <nav aria-label="Navigation principale" className="sidebar__nav">
        <ul className="sidebar__list">
          {NAV_ITEMS.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.end}
                className="sidebar__link"
                onClick={onClose}
              >
                <NavIcon icon={item.icon} />
                <span>{item.label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  );
}
