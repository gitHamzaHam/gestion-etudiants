import { Fragment, useEffect, useRef } from "react";
import type { ReactNode, Ref } from "react";
import { Link } from "react-router-dom";
import { useInfiniteList } from "../hooks/useInfiniteList";
import { EmptyStateIllustration } from "./ui/EmptyStateIllustration";
import "./EntityCard.css";

export interface EntityCardCounterItem {
  key: string;
  label: string;
  count: number;
  onClick: () => void;
  ariaLabel?: string;
}

export interface EntityBreadcrumbItem {
  label: string;
  to?: string;
  title?: string;
}

export interface EntityBreadcrumbProps {
  items: readonly EntityBreadcrumbItem[];
  ariaLabel?: string;
}

/**
 * Renders a hierarchical breadcrumb trail with clickable entity links and muted fallbacks.
 */
export function EntityBreadcrumb({
  items,
  ariaLabel = "Hiérarchie",
}: EntityBreadcrumbProps) {
  return (
    <nav className="entity-card__breadcrumb" aria-label={ariaLabel}>
      {items.map((item, index) => (
        <Fragment key={`${item.label}-${index}`}>
          {index > 0 ? (
            <span className="entity-card__breadcrumb-sep" aria-hidden="true">
              ›
            </span>
          ) : null}
          {item.to ? (
            <Link
              to={item.to}
              className="entity-card__breadcrumb-link"
              title={item.title}
            >
              {item.label}
            </Link>
          ) : (
            <span className="entity-card__breadcrumb-muted" title={item.title}>
              {item.label}
            </span>
          )}
        </Fragment>
      ))}
    </nav>
  );
}

export interface EntityCardProps {
  title: string;
  badge?: ReactNode;
  children?: ReactNode;
  counters?: readonly EntityCardCounterItem[];
  emptyCountersContent?: ReactNode;
  footer?: ReactNode;
  compact?: boolean;
  highlighted?: boolean;
  cardRef?: Ref<HTMLElement>;
}

/**
 * Displays an entity card with header, body, interactive counters, and optional footer actions.
 */
export function EntityCard({
  title,
  badge,
  children,
  counters,
  emptyCountersContent,
  footer,
  compact = false,
  highlighted = false,
  cardRef,
}: EntityCardProps) {
  const cardClasses = [
    "entity-card",
    compact ? "entity-card--compact" : "",
    highlighted ? "entity-card--highlighted" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <article
      ref={cardRef}
      className={cardClasses}
      data-highlighted={highlighted ? "true" : undefined}
    >
      <header className="entity-card__header">
        <h2 className="entity-card__title">{title}</h2>
        {badge ?? null}
      </header>

      {children ? <div className="entity-card__body">{children}</div> : null}

      {counters && counters.length > 0 ? (
        <div
          className={`entity-card__counters${
            counters.length === 3 ? " entity-card__counters--3" : ""
          }`}
        >
          {counters.map((counter) => (
            <button
              key={counter.key}
              type="button"
              className={`entity-card__counter${
                counter.count === 0 ? " entity-card__counter--empty" : ""
              }`}
              onClick={counter.onClick}
              aria-label={counter.ariaLabel}
            >
              <span className="entity-card__counter-value">
                {counter.count}
              </span>
              <span className="entity-card__counter-label">
                {counter.label}
              </span>
            </button>
          ))}
        </div>
      ) : emptyCountersContent ? (
        <div className="entity-card__empty-counters">{emptyCountersContent}</div>
      ) : null}

      {footer ? <footer className="entity-card__footer">{footer}</footer> : null}
    </article>
  );
}

export interface EntityCardRenderContext {
  isHighlighted: boolean;
  cardRef: Ref<HTMLElement> | undefined;
}

export interface EntityCardGridProps<T> {
  items: readonly T[];
  keyExtractor: (item: T) => string | number;
  renderCard: (item: T, context: EntityCardRenderContext) => ReactNode;
  isLoading?: boolean;
  loadingMessage?: string;
  emptyMessage: string;
  ariaLabel: string;
  itemCountLabel: string;
  pageSize?: number;
  compact?: boolean;
  highlightedId?: number | null;
  isFocused?: boolean;
  highlightMessage?: string;
  defaultHighlightMessage?: string;
  notFoundMessage?: string;
  onClearHighlight?: () => void;
  clearHighlightLabel?: string;
}

/**
 * Renders a responsive infinite-scroll grid of EntityCards with highlight banner and auto-scroll support.
 */
export function EntityCardGrid<T>({
  items,
  keyExtractor,
  renderCard,
  isLoading = false,
  loadingMessage = "Chargement des données…",
  emptyMessage,
  ariaLabel,
  itemCountLabel,
  pageSize = 24,
  compact = false,
  highlightedId = null,
  isFocused = false,
  highlightMessage,
  defaultHighlightMessage = "Élément sélectionné.",
  notFoundMessage = "Élément sélectionné introuvable dans la liste actuelle.",
  onClearHighlight,
  clearHighlightLabel,
}: EntityCardGridProps<T>) {
  const hasHighlight = highlightedId !== null;
  const highlightedIndex = hasHighlight
    ? items.findIndex((item) => keyExtractor(item) === highlightedId)
    : -1;

  const { visibleItems, hasMore, sentinelRef, totalCount, visibleCount } =
    useInfiniteList(items, pageSize, {
      minVisibleCount: highlightedIndex >= 0 ? highlightedIndex + 1 : 0,
    });

  const highlightedCardRef = useRef<HTMLElement | null>(null);
  const lastScrolledIdRef = useRef<number | null>(null);

  useEffect(() => {
    if (highlightedId === null) {
      lastScrolledIdRef.current = null;
      return;
    }

    if (
      highlightedIndex < 0 ||
      highlightedCardRef.current === null ||
      lastScrolledIdRef.current === highlightedId
    ) {
      return;
    }

    lastScrolledIdRef.current = highlightedId;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    highlightedCardRef.current.scrollIntoView({
      block: "center",
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  }, [highlightedId, highlightedIndex, visibleCount]);

  const highlightBar =
    hasHighlight && onClearHighlight ? (
      <div className="entity-highlight-bar" role="status">
        <span>
          {highlightedIndex >= 0
            ? (highlightMessage ?? defaultHighlightMessage)
            : notFoundMessage}
        </span>
        <button
          type="button"
          className="entity-highlight-clear"
          onClick={onClearHighlight}
        >
          {clearHighlightLabel ??
            (isFocused ? "Réafficher toute la liste" : "Effacer la sélection")}
        </button>
      </div>
    ) : null;

  return (
    <div className="entity-section" aria-busy={isLoading || undefined}>
      {isLoading && items.length === 0 ? (
        <div className="entity-status" role="status">
          {loadingMessage}
        </div>
      ) : !isLoading && items.length === 0 ? (
        <>
          {highlightBar}
          <div className="entity-status" role="status">
            <EmptyStateIllustration />
            <p>{emptyMessage}</p>
          </div>
        </>
      ) : (
        <>
          {highlightBar}
          <ul
            className={`entity-grid${compact ? " entity-grid--compact" : ""}`}
            aria-label={ariaLabel}
          >
            {visibleItems.map((item) => {
              const key = keyExtractor(item);
              const isHighlighted = hasHighlight && key === highlightedId;
              return (
                <li key={key} className="entity-grid__item">
                  {renderCard(item, {
                    isHighlighted,
                    cardRef: isHighlighted ? highlightedCardRef : undefined,
                  })}
                </li>
              );
            })}
          </ul>
          {hasMore ? (
            <div
              ref={sentinelRef}
              className="entity-sentinel"
              aria-live="polite"
            >
              Chargement de la suite…
            </div>
          ) : null}
          <div className="entity-footer">
            {visibleCount} / {totalCount} {itemCountLabel}
          </div>
        </>
      )}
    </div>
  );
}
