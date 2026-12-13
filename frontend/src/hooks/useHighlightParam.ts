import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";

export interface HighlightContext {
  module?: string;
  semestre?: string;
  filiere?: string;
}

export interface UseHighlightParamResult {
  highlightedId: number | null;
  focusId: number | null;
  isFocused: boolean;
  context: HighlightContext;
  clearHighlight: () => void;
}

const HIGHLIGHT_PARAMS = [
  "focusId",
  "highlight",
  "id",
  "module",
  "semestre",
  "filiere",
] as const;

function parseHighlightId(rawValue: string): number | null {
  if (!/^\d+$/.test(rawValue)) {
    return null;
  }
  const parsed = Number(rawValue);
  if (!Number.isSafeInteger(parsed) || parsed < 0) {
    return null;
  }
  return parsed;
}

export function useHighlightParam(): UseHighlightParamResult {
  const [searchParams, setSearchParams] = useSearchParams();

  const focusId = parseHighlightId(searchParams.get("focusId")?.trim() || "");
  const rawLegacyParam =
    searchParams.get("highlight")?.trim() ||
    searchParams.get("id")?.trim() ||
    "";

  const legacyId =
    rawLegacyParam !== "" ? parseHighlightId(rawLegacyParam) : null;
  const highlightedId = focusId ?? legacyId;
  const isFocused = focusId !== null;

  const moduleParam = searchParams.get("module")?.trim() || undefined;
  const semestreParam = searchParams.get("semestre")?.trim() || undefined;
  const filiereParam = searchParams.get("filiere")?.trim() || undefined;

  const context = useMemo<HighlightContext>(
    () => ({
      module: moduleParam,
      semestre: semestreParam,
      filiere: filiereParam,
    }),
    [moduleParam, semestreParam, filiereParam],
  );

  const clearHighlight = useCallback(() => {
    setSearchParams(
      (prev) => {
        if (!HIGHLIGHT_PARAMS.some((key) => prev.has(key))) {
          return prev;
        }
        const next = new URLSearchParams(prev);
        for (const key of HIGHLIGHT_PARAMS) {
          next.delete(key);
        }
        return next;
      },
      { replace: true },
    );
  }, [setSearchParams]);

  return { highlightedId, focusId, isFocused, context, clearHighlight };
}
