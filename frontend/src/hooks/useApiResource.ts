import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import { toApiError } from "../types/problemDetail";
import type { ApiError } from "../types/problemDetail";

const EMPTY_DEPS: readonly unknown[] = [];

function depsChanged(
  prev: readonly unknown[],
  next: readonly unknown[],
): boolean {
  if (prev.length !== next.length) {
    return true;
  }
  for (let i = 0; i < next.length; i += 1) {
    if (!Object.is(next[i], prev[i])) {
      return true;
    }
  }
  return false;
}

export interface UseApiResourceResult<T> {
  data: T | null;
  isLoading: boolean;
  error: ApiError | null;
  refetch: () => void;
}

export function useApiResource<T>(
  fetcher: (signal: AbortSignal) => Promise<T>,
  deps: readonly unknown[] = EMPTY_DEPS,
): UseApiResourceResult<T> {
  const [data, setData] = useState<T | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);
  const [requestKey, setRequestKey] = useState(0);

  const fetcherRef = useRef(fetcher);
  const prevDepsRef = useRef<readonly unknown[]>(deps);

  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  const refetch = useCallback(() => {
    setIsLoading(true);
    setError(null);
    setRequestKey((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (depsChanged(prevDepsRef.current, deps)) {
      prevDepsRef.current = deps;
      refetch();
    }
  }, [deps, refetch]);

  useEffect(() => {
    const controller = new AbortController();

    fetcherRef
      .current(controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setData(result);
        setError(null);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || axios.isCancel(err)) return;
        setError(toApiError(err));
        setIsLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [requestKey]);

  return { data, isLoading, error, refetch };
}
