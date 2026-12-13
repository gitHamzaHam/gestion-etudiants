import { useCallback, useEffect, useRef, useState } from "react";
import { toApiError } from "../types/problemDetail";
import type { ApiError } from "../types/problemDetail";

export type MutationOutcome<TData> =
  | { ok: true; data: TData }
  | { ok: false; error: ApiError };

export interface UseApiMutationOptions<TData> {
  onSuccess?: (data: TData) => void;
  onError?: (error: ApiError) => void;
}

export interface UseApiMutationResult<TData, TVariables> {
  mutate: (variables: TVariables) => Promise<MutationOutcome<TData>>;
  isSubmitting: boolean;
  error: ApiError | null;
  resetError: () => void;
}

export function useApiMutation<TData, TVariables = void>(
  mutationFn: (variables: TVariables) => Promise<TData>,
  options?: UseApiMutationOptions<TData>,
): UseApiMutationResult<TData, TVariables> {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const mutationFnRef = useRef(mutationFn);
  const optionsRef = useRef(options);
  const isMountedRef = useRef(true);

  useEffect(() => {
    mutationFnRef.current = mutationFn;
    optionsRef.current = options;
  });

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const resetError = useCallback(() => {
    if (isMountedRef.current) {
      setError(null);
    }
  }, []);

  const mutate = useCallback(
    async (variables: TVariables): Promise<MutationOutcome<TData>> => {
      if (isMountedRef.current) {
        setIsSubmitting(true);
        setError(null);
      }

      try {
        const data = await mutationFnRef.current(variables);
        if (isMountedRef.current) {
          setIsSubmitting(false);
          optionsRef.current?.onSuccess?.(data);
        }
        return { ok: true, data };
      } catch (err: unknown) {
        const apiError = toApiError(err);
        if (isMountedRef.current) {
          setError(apiError);
          setIsSubmitting(false);
          optionsRef.current?.onError?.(apiError);
        }
        return { ok: false, error: apiError };
      }
    },
    [],
  );

  return { mutate, isSubmitting, error, resetError };
}
