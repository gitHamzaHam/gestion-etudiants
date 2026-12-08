import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { useInfiniteList } from "../../hooks/useInfiniteList";
import "./DataTable.css";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  render: (item: T) => ReactNode;
  align?: "start" | "center" | "end";
  className?: string;
}

export interface DataTableProps<T> {
  columns: readonly DataTableColumn<T>[];
  data: readonly T[];
  keyExtractor: (item: T) => string | number;
  isLoading?: boolean;
  emptyMessage?: string;
  pageSize?: number;
  caption?: string;
  ariaLabel?: string;
  renderActions?: (item: T) => ReactNode;
  actionsHeader?: string;
  highlightedKey?: string | number | null;
  getRowClassName?: (item: T) => string | undefined;
  onClearHighlight?: () => void;
  highlightMessage?: ReactNode;
  clearHighlightLabel?: string;
}

export function DataTable<T>({
  columns,
  data,
  keyExtractor,
  isLoading = false,
  emptyMessage = "Aucune donnée disponible.",
  pageSize = 20,
  caption,
  ariaLabel,
  renderActions,
  actionsHeader = "Actions",
  highlightedKey,
  getRowClassName,
  onClearHighlight,
  highlightMessage,
  clearHighlightLabel = "Effacer la sélection",
}: DataTableProps<T>) {
  const normalizedHighlightKey =
    highlightedKey !== undefined &&
    highlightedKey !== null &&
    highlightedKey !== ""
      ? highlightedKey
      : null;
  const hasHighlight = normalizedHighlightKey !== null;
  const highlightedIndex = hasHighlight
    ? data.findIndex((item) => keyExtractor(item) === normalizedHighlightKey)
    : -1;

  const { visibleItems, hasMore, sentinelRef, totalCount, visibleCount } =
    useInfiniteList(data, pageSize, {
      minVisibleCount: highlightedIndex >= 0 ? highlightedIndex + 1 : 0,
    });

  const highlightedRowRef = useRef<HTMLTableRowElement | null>(null);
  const lastScrolledKeyRef = useRef<string | number | null>(null);

  useEffect(() => {
    if (normalizedHighlightKey === null) {
      lastScrolledKeyRef.current = null;
      return;
    }

    if (
      highlightedIndex < 0 ||
      highlightedRowRef.current === null ||
      lastScrolledKeyRef.current === normalizedHighlightKey
    ) {
      return;
    }

    lastScrolledKeyRef.current = normalizedHighlightKey;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    highlightedRowRef.current.scrollIntoView({
      block: "center",
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  }, [normalizedHighlightKey, highlightedIndex, visibleCount]);

  if (isLoading && data.length === 0) {
    return (
      <div className="data-table__status" role="status">
        Chargement des données…
      </div>
    );
  }

  if (!isLoading && data.length === 0) {
    return (
      <div className="data-table__status" role="status">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="data-table-container">
      {hasHighlight ? (
        <div className="data-table__highlight-bar" role="status">
          <span>
            {highlightedIndex >= 0
              ? (highlightMessage ??
                `Élément #${normalizedHighlightKey} sélectionné.`)
              : `Élément #${normalizedHighlightKey} introuvable dans la liste actuelle.`}
          </span>
          {onClearHighlight ? (
            <button
              type="button"
              className="data-table__highlight-clear"
              onClick={onClearHighlight}
            >
              {clearHighlightLabel}
            </button>
          ) : null}
        </div>
      ) : null}
      <div
        className="table-wrapper"
        tabIndex={0}
        role="region"
        aria-label={ariaLabel ?? caption ?? "Tableau de données"}
        aria-busy={isLoading || undefined}
      >
        <table className="data-table">
          {caption ? (
            <caption className="data-table__caption">{caption}</caption>
          ) : null}
          <thead>
            <tr>
              {columns.map((col) => {
                const alignClass = `data-table__cell--${col.align ?? "start"}`;
                const cellClass = col.className
                  ? `${alignClass} ${col.className}`
                  : alignClass;
                return (
                  <th key={col.key} scope="col" className={cellClass}>
                    {col.header}
                  </th>
                );
              })}
              {renderActions ? (
                <th
                  scope="col"
                  className="data-table__cell--end data-table__actions-col"
                >
                  {actionsHeader}
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {visibleItems.map((item) => {
              const rowKey = keyExtractor(item);
              const isHighlighted =
                hasHighlight && rowKey === normalizedHighlightKey;
              const customClassName = getRowClassName?.(item);
              const rowClassName = [
                isHighlighted ? "data-table__row--highlighted" : undefined,
                customClassName,
              ]
                .filter(Boolean)
                .join(" ");

              return (
                <tr
                  key={rowKey}
                  ref={isHighlighted ? highlightedRowRef : undefined}
                  className={rowClassName !== "" ? rowClassName : undefined}
                  data-highlighted={isHighlighted ? "true" : undefined}
                >
                  {columns.map((col) => {
                    const alignClass = `data-table__cell--${col.align ?? "start"}`;
                    const cellClass = col.className
                      ? `${alignClass} ${col.className}`
                      : alignClass;
                    return (
                      <td
                        key={col.key}
                        data-label={col.header}
                        className={cellClass}
                      >
                        {col.render(item)}
                      </td>
                    );
                  })}
                  {renderActions ? (
                    <td
                      data-label={actionsHeader}
                      className="data-table__cell--end data-table__actions-cell"
                    >
                      <div className="data-table__actions">
                        {renderActions(item)}
                      </div>
                    </td>
                  ) : null}
                </tr>
              );
            })}
          </tbody>
        </table>
        {hasMore ? (
          <div
            ref={sentinelRef}
            className="data-table__sentinel"
            aria-live="polite"
          >
            Chargement de la suite…
          </div>
        ) : null}
      </div>
      <div className="data-table__footer">
        {visibleCount} / {totalCount} élément(s)
      </div>
    </div>
  );
}
