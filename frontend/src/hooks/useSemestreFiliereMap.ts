import { semestreApi } from "../api/ecoleApi";
import { useApiResource } from "./useApiResource";
import type { UseApiResourceResult } from "./useApiResource";
import type { Filiere } from "../types/ecole";

export function useSemestreFiliereMap(
  filieres: readonly Filiere[] | null,
): UseApiResourceResult<Map<number, Filiere>> {
  return useApiResource(async (signal) => {
    if (!filieres || filieres.length === 0) {
      return new Map<number, Filiere>();
    }

    const groups = await Promise.all(
      filieres.map((filiere) =>
        semestreApi
          .getByFiliere(filiere.id, signal)
          .then((semestres) => ({ filiere, semestres })),
      ),
    );

    const map = new Map<number, Filiere>();
    for (const { filiere, semestres } of groups) {
      for (const semestre of semestres) {
        map.set(semestre.id, filiere);
      }
    }
    return map;
  }, [filieres]);
}
