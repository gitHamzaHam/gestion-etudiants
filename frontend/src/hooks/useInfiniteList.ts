import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export interface UseInfiniteListOptions {
  root?: Element | null;
  rootMargin?: string;
  threshold?: number;
  minVisibleCount?: number;
}

export interface UseInfiniteListResult<T> {
  visibleItems: T[];
  hasMore: boolean;
  sentinelRef: (node: Element | null) => void;
  totalCount: number;
  visibleCount: number;
}

export function useInfiniteList<T>(
  items: readonly T[],
  pageSize = 20,
  options?: UseInfiniteListOptions,
): UseInfiniteListResult<T> {
  const normalizedPageSize = Number.isFinite(pageSize)
    ? Math.max(1, Math.floor(pageSize))
    : 20;

  const [visibleCount, setVisibleCount] = useState(normalizedPageSize);
  const [sentinelNode, setSentinelNode] = useState<Element | null>(null);
  const prevItemsRef = useRef(items);

  useEffect(() => {
    const prevItems = prevItemsRef.current;
    prevItemsRef.current = items;
    const bothEmpty = prevItems.length === 0 && items.length === 0;

    setVisibleCount((prev) => {
      if (prev === normalizedPageSize && (bothEmpty || prevItems === items)) {
        return prev;
      }
      return normalizedPageSize;
    });
  }, [items, normalizedPageSize]);

  const sentinelRef = useCallback((node: Element | null) => {
    setSentinelNode(node);
  }, []);

  const rawMinVisibleCount = options?.minVisibleCount ?? 0;
  const normalizedMinVisibleCount =
    Number.isFinite(rawMinVisibleCount) && rawMinVisibleCount > 0
      ? Math.floor(rawMinVisibleCount)
      : 0;

  const clampedVisibleCount = Math.min(
    Math.max(visibleCount, normalizedMinVisibleCount),
    items.length,
  );
  const hasMore = clampedVisibleCount < items.length;

  const root = options?.root ?? null;
  const rootMargin = options?.rootMargin ?? "0px";
  const threshold = options?.threshold ?? 0;

  useEffect(() => {
    if (!sentinelNode || !hasMore) {
      return;
    }
    if (typeof IntersectionObserver === "undefined") {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const isIntersecting = entries.some((entry) => entry.isIntersecting);
        if (!isIntersecting) {
          return;
        }
        setVisibleCount((prev) =>
          Math.min(
            Math.max(prev, normalizedMinVisibleCount) + normalizedPageSize,
            items.length,
          ),
        );
      },
      { root, rootMargin, threshold },
    );

    observer.observe(sentinelNode);

    return () => {
      observer.disconnect();
    };
  }, [
    sentinelNode,
    hasMore,
    clampedVisibleCount,
    normalizedMinVisibleCount,
    normalizedPageSize,
    items.length,
    root,
    rootMargin,
    threshold,
  ]);

  const visibleItems = useMemo(
    () => items.slice(0, clampedVisibleCount),
    [items, clampedVisibleCount],
  );

  return {
    visibleItems,
    hasMore,
    sentinelRef,
    totalCount: items.length,
    visibleCount: clampedVisibleCount,
  };
}
