import { semestreApi } from "../api/ecoleApi";
import { useApiResource } from "./useApiResource";
import type { UseApiResourceResult } from "./useApiResource";
import type { Filiere, Semestre } from "../types/ecole";

interface SemestreFiliereGroup {
  filiere: Filiere;
  semestres: Semestre[];
}

async function fetchSemestreFiliereGroups(
  filieres: readonly Filiere[] | null,
  signal: AbortSignal,
): Promise<SemestreFiliereGroup[]> {
  if (!filieres || filieres.length === 0) {
    return [];
  }

  return Promise.all(
    filieres.map((filiere) =>
      semestreApi
        .getByFiliere(filiere.id, signal)
        .then((semestres) => ({ filiere, semestres })),
    ),
  );
}

export function useSemestreFiliereMap(
  filieres: readonly Filiere[] | null,
): UseApiResourceResult<Map<number, Filiere>> {
  return useApiResource(async (signal) => {
    const groups = await fetchSemestreFiliereGroups(filieres, signal);
    const map = new Map<number, Filiere>();
    for (const { filiere, semestres } of groups) {
      for (const semestre of semestres) {
        map.set(semestre.id, filiere);
      }
    }
    return map;
  }, [filieres]);
}

export function useFiliereSemestresMap(
  filieres: readonly Filiere[] | null,
): UseApiResourceResult<Map<number, Semestre[]>> {
  return useApiResource(async (signal) => {
    const groups = await fetchSemestreFiliereGroups(filieres, signal);
    const map = new Map<number, Semestre[]>();
    for (const { filiere, semestres } of groups) {
      map.set(filiere.id, semestres);
    }
    return map;
  }, [filieres]);
}
