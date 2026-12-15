import "./EmptyStateIllustration.css";

/**
 * Decorative illustration used inside empty-state containers.
 */
export function EmptyStateIllustration() {
  return (
    <svg
      className="empty-state-illustration"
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
  );
}
