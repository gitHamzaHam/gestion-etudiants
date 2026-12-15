import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  accreditationApi,
  filiereApi,
  moduleApi,
  semestreApi,
} from "../api/ecoleApi";
import { profsApi } from "../api/profsApi";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { EmptyStateIllustration } from "../components/ui/EmptyStateIllustration";
import { EntityRecapModal } from "../components/ui/EntityRecapModal";
import type { ProfesseurRecapItem } from "../components/ui/EntityRecapModal";
import { ErrorBanner } from "../components/ui/ErrorBanner";
import { FilterBar } from "../components/ui/FilterBar";
import type { FilterSelectConfig } from "../components/ui/FilterBar";
import { Modal } from "../components/ui/Modal";
import { PageHeader } from "../components/ui/PageHeader";
import { RowActionButtons } from "../components/ui/RowActionButtons";
import { StatsRow } from "../components/ui/StatsRow";
import type { StatCardItem } from "../components/ui/StatsRow";
import { useApiMutation } from "../hooks/useApiMutation";
import { useApiResource } from "../hooks/useApiResource";
import { useAuth } from "../hooks/useAuth";
import { useDebounce } from "../hooks/useDebounce";
import { useHighlightParam } from "../hooks/useHighlightParam";
import { useSemestreFiliereMap } from "../hooks/useSemestreFiliereMap";
import type {
  Accreditation,
  Filiere,
  Module,
  Semestre,
  SemestreUpdatePayload,
} from "../types/ecole";
import { ApiError, toApiError } from "../types/problemDetail";
import type { Professeur } from "../types/professeur";
import { formatCountLabel } from "../utils/formatCount";
import "./PageShell.css";
import "./SemestresPage.css";

const MAX_SEMESTRES_PER_FILIERE = 10;

const EMPTY_SEMESTRES: readonly Semestre[] = [];
const EMPTY_FILIERES: readonly Filiere[] = [];
const EMPTY_ACCREDITATIONS: readonly Accreditation[] = [];
const EMPTY_MODULES: readonly Module[] = [];
const EMPTY_PROFESSEURS: readonly Professeur[] = [];
const EMPTY_PROFESSEUR_RECAPS: readonly ProfesseurRecapItem[] = [];

const semestresCollator = new Intl.Collator("fr", {
  numeric: true,
  sensitivity: "base",
});

function compareSemestresNatural(a: Semestre, b: Semestre): number {
  return semestresCollator.compare(a.nom, b.nom);
}

function suggestNextSemestreName(existing: readonly Semestre[]): string {
  const usedNumbers = new Set<number>();
  for (const sem of existing) {
    const match = /^\s*S(10|[1-9])(?:\s|$|-)/i.exec(sem.nom);
    if (match) {
      usedNumbers.add(Number(match[1]));
    }
  }
  for (let n = 1; n <= MAX_SEMESTRES_PER_FILIERE; n += 1) {
    if (!usedNumbers.has(n)) {
      return `S${n}`;
    }
  }
  return "";
}

type SemestreRecapState = {
  semestre: Semestre;
  kind: "modules" | "professeurs";
} | null;

type EditSemestreVariables = {
  id: number;
  payload: SemestreUpdatePayload;
};

type CascadeCreateVariables = {
  filiereId: number;
  semestreNom: string;
  module: {
    nom: string;
    coefficient: number;
    professeurId: number | null;
  } | null;
};

interface FiliereGroup {
  filiere: Filiere;
  accreditation: Accreditation | undefined;
  semestres: readonly Semestre[];
  totalCount: number;
  showAddCard: boolean;
}

export function SemestresPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "ROLE_ADMIN";

  const filterFiliereId = useId();
  const editFormId = useId();
  const editNomInputId = useId();
  const editFiliereSelectId = useId();
  const cascadeFormId = useId();
  const cascadeFiliereSelectId = useId();
  const cascadeSemestreNomId = useId();
  const cascadeModuleNomId = useId();
  const cascadeModuleCoeffId = useId();
  const cascadeProfesseurSelectId = useId();

  const { highlightedId, focusId, isFocused, context, clearHighlight } =
    useHighlightParam();

  const highlightedTileRef = useRef<HTMLLIElement | null>(null);
  const lastScrolledIdRef = useRef<number | null>(null);

  const [searchNom, setSearchNom] = useState("");
  const [selectedFiliereId, setSelectedFiliereId] = useState("");
  const debouncedNom = useDebounce(searchNom, 300);
  const trimmedNom = debouncedNom.trim();

  const semestresResource = useApiResource((signal) =>
    semestreApi.getAll(signal),
  );
  const filieresResource = useApiResource((signal) =>
    filiereApi.getAll(signal),
  );
  const accreditationsResource = useApiResource((signal) =>
    accreditationApi.getAll(signal),
  );
  const modulesResource = useApiResource((signal) => moduleApi.getAll(signal));
  const professeursResource = useApiResource((signal) =>
    profsApi.getAll(signal),
  );
  const semestreFiliereResource = useSemestreFiliereMap(filieresResource.data);

  const [isCascadeOpen, setIsCascadeOpen] = useState(false);
  const [isCascadeFiliereLocked, setIsCascadeFiliereLocked] = useState(false);
  const [cascadeFiliereId, setCascadeFiliereId] = useState("");
  const [cascadeSemestreNom, setCascadeSemestreNom] = useState("");
  const [cascadeModuleNom, setCascadeModuleNom] = useState("");
  const [cascadeModuleCoeff, setCascadeModuleCoeff] = useState("1");
  const [cascadeProfesseurId, setCascadeProfesseurId] = useState("");
  const [cascadeValidationError, setCascadeValidationError] = useState<
    string | null
  >(null);

  const [editingItem, setEditingItem] = useState<Semestre | null>(null);
  const [nom, setNom] = useState("");
  const [filiereId, setFiliereId] = useState("");
  const [editValidationError, setEditValidationError] = useState<string | null>(
    null,
  );

  const [deletingItem, setDeletingItem] = useState<Semestre | null>(null);
  const [recapState, setRecapState] = useState<SemestreRecapState>(null);

  const allSemestres = semestresResource.data ?? EMPTY_SEMESTRES;
  const filieres = filieresResource.data ?? EMPTY_FILIERES;
  const accreditations = accreditationsResource.data ?? EMPTY_ACCREDITATIONS;
  const allModules = modulesResource.data ?? EMPTY_MODULES;
  const allProfesseurs = professeursResource.data ?? EMPTY_PROFESSEURS;
  const semestreFiliereMap = semestreFiliereResource.data;
  const isFiliereMapLoading =
    filieresResource.isLoading || semestreFiliereResource.isLoading;
  const isPageLoading = semestresResource.isLoading || isFiliereMapLoading;

  const accreditationByFiliereId = useMemo(() => {
    const map = new Map<number, Accreditation>();
    for (const acc of accreditations) {
      for (const filiere of acc.filieres) {
        map.set(filiere.id, acc);
      }
    }
    return map;
  }, [accreditations]);

  const allSemestresByFiliereId = useMemo(() => {
    const map = new Map<number, Semestre[]>();
    if (!semestreFiliereMap) {
      return map;
    }
    for (const semestre of allSemestres) {
      const filiere = semestreFiliereMap.get(semestre.id);
      if (!filiere) continue;
      const existing = map.get(filiere.id);
      if (existing) {
        existing.push(semestre);
      } else {
        map.set(filiere.id, [semestre]);
      }
    }
    for (const list of map.values()) {
      list.sort(compareSemestresNatural);
    }
    return map;
  }, [allSemestres, semestreFiliereMap]);

  const sortedProfesseurs = useMemo(
    () =>
      [...allProfesseurs].sort((a, b) =>
        a.nomComplet.localeCompare(b.nomComplet, "fr"),
      ),
    [allProfesseurs],
  );

  const filiereGroups = useMemo<readonly FiliereGroup[]>(() => {
    const normalizedQuery = trimmedNom.toLowerCase();
    const selectedFiliereNum =
      selectedFiliereId !== "" ? Number(selectedFiliereId) : null;

    const groups: FiliereGroup[] = [];
    for (const filiere of filieres) {
      if (selectedFiliereNum !== null && filiere.id !== selectedFiliereNum) {
        continue;
      }

      const allForFiliere =
        allSemestresByFiliereId.get(filiere.id) ?? EMPTY_SEMESTRES;

      let visibleSemestres: readonly Semestre[];
      if (focusId !== null) {
        visibleSemestres = allForFiliere.filter((sem) => sem.id === focusId);
        if (visibleSemestres.length === 0) {
          continue;
        }
      } else if (normalizedQuery !== "") {
        const filiereMatches = filiere.nom
          .toLowerCase()
          .includes(normalizedQuery);
        visibleSemestres = filiereMatches
          ? allForFiliere
          : allForFiliere.filter((sem) =>
              sem.nom.toLowerCase().includes(normalizedQuery),
            );
        if (!filiereMatches && visibleSemestres.length === 0) {
          continue;
        }
      } else {
        visibleSemestres = allForFiliere;
      }

      groups.push({
        filiere,
        accreditation: accreditationByFiliereId.get(filiere.id),
        semestres: visibleSemestres,
        totalCount: allForFiliere.length,
        showAddCard:
          isAdmin &&
          focusId === null &&
          allForFiliere.length < MAX_SEMESTRES_PER_FILIERE,
      });
    }

    return groups;
  }, [
    filieres,
    selectedFiliereId,
    allSemestresByFiliereId,
    focusId,
    trimmedNom,
    accreditationByFiliereId,
    isAdmin,
  ]);

  const displayedSemestres = useMemo(
    () => filiereGroups.flatMap((group) => group.semestres),
    [filiereGroups],
  );

  const highlightedSemestreExists = useMemo(
    () =>
      highlightedId !== null &&
      displayedSemestres.some((item) => item.id === highlightedId),
    [highlightedId, displayedSemestres],
  );

  useEffect(() => {
    if (highlightedId === null) {
      lastScrolledIdRef.current = null;
      return;
    }

    if (
      !highlightedSemestreExists ||
      highlightedTileRef.current === null ||
      lastScrolledIdRef.current === highlightedId
    ) {
      return;
    }

    lastScrolledIdRef.current = highlightedId;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    highlightedTileRef.current.scrollIntoView({
      block: "center",
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  }, [highlightedId, highlightedSemestreExists]);

  const modulesBySemestreId = useMemo(() => {
    const map = new Map<number, Module[]>();
    for (const mod of allModules) {
      if (mod.semestreId == null) continue;
      const existing = map.get(mod.semestreId);
      if (existing) {
        existing.push(mod);
      } else {
        map.set(mod.semestreId, [mod]);
      }
    }
    return map;
  }, [allModules]);

  const professeurById = useMemo(() => {
    const map = new Map<number, Professeur>();
    for (const prof of allProfesseurs) {
      map.set(prof.id, prof);
    }
    return map;
  }, [allProfesseurs]);

  const professeursBySemestreId = useMemo(() => {
    const map = new Map<number, ProfesseurRecapItem[]>();
    const sourceBySemestre = new Map<number, readonly Module[]>();

    if (modulesResource.data !== null) {
      for (const [semId, mods] of modulesBySemestreId.entries()) {
        sourceBySemestre.set(semId, mods);
      }
    } else {
      for (const sem of allSemestres) {
        sourceBySemestre.set(sem.id, sem.modules);
      }
    }

    for (const [semId, mods] of sourceBySemestre.entries()) {
      const byProf = new Map<number, Module[]>();
      for (const mod of mods) {
        if (mod.professeurId == null) continue;
        const existing = byProf.get(mod.professeurId);
        if (existing) {
          existing.push(mod);
        } else {
          byProf.set(mod.professeurId, [mod]);
        }
      }
      const recapList: ProfesseurRecapItem[] = [];
      for (const [profId, profMods] of byProf.entries()) {
        const prof = professeurById.get(profId);
        const firstMod = profMods[0];
        recapList.push({
          id: profId,
          nomComplet:
            prof?.nomComplet ??
            firstMod.professeurNomComplet ??
            "Professeur assigné",
          email: prof?.email ?? null,
          typeContrat:
            prof?.typeContrat ?? firstMod.professeurTypeContrat ?? null,
          modules: profMods,
        });
      }
      recapList.sort((a, b) => a.nomComplet.localeCompare(b.nomComplet, "fr"));
      map.set(semId, recapList);
    }
    return map;
  }, [
    modulesResource.data,
    modulesBySemestreId,
    allSemestres,
    professeurById,
  ]);

  const recapModules = useMemo(() => {
    if (recapState === null) {
      return EMPTY_MODULES;
    }
    if (modulesResource.data !== null) {
      return modulesBySemestreId.get(recapState.semestre.id) ?? EMPTY_MODULES;
    }
    return recapState.semestre.modules;
  }, [recapState, modulesResource.data, modulesBySemestreId]);

  const statsItems = useMemo<readonly StatCardItem[]>(() => {
    const attachedModules = displayedSemestres.reduce(
      (sum, item) =>
        sum +
        (modulesResource.data !== null
          ? (modulesBySemestreId.get(item.id)?.length ?? 0)
          : item.modules.length),
      0,
    );
    const distinctFilieres = new Set<number>();
    for (const item of displayedSemestres) {
      const filiere = semestreFiliereMap?.get(item.id);
      if (filiere) {
        distinctFilieres.add(filiere.id);
      }
    }

    return [
      {
        id: "total-semestres",
        label: "Total semestres",
        value: displayedSemestres.length,
        icon: (
          <svg
            viewBox="0 0 24 24"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect x="3" y="4" width="18" height="17" rx="2" />
            <path d="M8 2v4M16 2v4M3 10h18" />
          </svg>
        ),
      },
      {
        id: "modules-rattaches",
        label: "Modules rattachés",
        value: attachedModules,
        icon: (
          <svg
            viewBox="0 0 24 24"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 2L2 7l10 5 10-5-10-5z" />
            <path d="M2 17l10 5 10-5" />
            <path d="M2 12l10 5 10-5" />
          </svg>
        ),
      },
      {
        id: "filieres-couvertes",
        label: "Filières couvertes",
        value: isFiliereMapLoading ? "—" : distinctFilieres.size,
        icon: (
          <svg
            viewBox="0 0 24 24"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
            <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
          </svg>
        ),
      },
    ];
  }, [
    displayedSemestres,
    modulesResource.data,
    modulesBySemestreId,
    semestreFiliereMap,
    isFiliereMapLoading,
  ]);

  const highlightMessage = useMemo(() => {
    if (highlightedId === null) {
      return undefined;
    }
    const highlightedSemestre = allSemestres.find(
      (item) => item.id === highlightedId,
    );
    if (!highlightedSemestre) {
      return undefined;
    }
    const filiere = semestreFiliereMap?.get(highlightedSemestre.id);
    const accreditation = filiere
      ? accreditationByFiliereId.get(filiere.id)
      : undefined;
    return (
      [
        context.module,
        highlightedSemestre.nom,
        filiere?.nom,
        accreditation?.nom,
      ]
        .filter(Boolean)
        .join(" → ") || undefined
    );
  }, [
    highlightedId,
    allSemestres,
    semestreFiliereMap,
    accreditationByFiliereId,
    context.module,
  ]);

  const filterSelects = useMemo<readonly FilterSelectConfig[]>(
    () => [
      {
        id: filterFiliereId,
        label: "Filière",
        value: selectedFiliereId,
        onChange: setSelectedFiliereId,
        placeholder: "Toutes les filières",
        disabled: filieresResource.isLoading,
        options: filieres.map((filiere) => ({
          value: String(filiere.id),
          label: filiere.nom,
        })),
      },
    ],
    [
      filterFiliereId,
      selectedFiliereId,
      filieresResource.isLoading,
      filieres,
    ],
  );

  const refetchAllResources = () => {
    semestresResource.refetch();
    filieresResource.refetch();
    accreditationsResource.refetch();
    semestreFiliereResource.refetch();
    modulesResource.refetch();
    professeursResource.refetch();
  };

  const cascadeMutation = useApiMutation<Semestre, CascadeCreateVariables>(
    async (variables) => {
      const createdSemestre = await semestreApi.create({
        nom: variables.semestreNom,
        filiere: { id: variables.filiereId },
      });

      if (variables.module !== null) {
        try {
          await moduleApi.create({
            nom: variables.module.nom,
            coefficient: variables.module.coefficient,
            semestre: { id: createdSemestre.id },
            professeurId: variables.module.professeurId,
          });
        } catch (moduleErr: unknown) {
          const moduleApiError = toApiError(moduleErr);
          try {
            await semestreApi.remove(createdSemestre.id);
          } catch (rollbackErr: unknown) {
            const rollbackApiError = toApiError(rollbackErr);
            throw new ApiError({
              message: `${moduleApiError.detail} (Échec de l'annulation du semestre créé : ${rollbackApiError.detail})`,
              status: moduleApiError.status,
              title: moduleApiError.title,
              detail: `${moduleApiError.detail} — Attention : le semestre « ${createdSemestre.nom} » n'a pas pu être annulé automatiquement (${rollbackApiError.detail}).`,
              errors: moduleApiError.errors,
            });
          }
          throw new ApiError({
            message: moduleApiError.message,
            status: moduleApiError.status,
            title: "Échec de la création du module (semestre annulé)",
            detail: `${moduleApiError.detail} Le semestre « ${createdSemestre.nom} » a été annulé automatiquement.`,
            errors: moduleApiError.errors,
          });
        }
      }

      return createdSemestre;
    },
    {
      onSuccess: () => {
        setIsCascadeOpen(false);
        setCascadeValidationError(null);
        refetchAllResources();
      },
    },
  );

  const editMutation = useApiMutation<Semestre, EditSemestreVariables>(
    (variables) => semestreApi.update(variables.id, variables.payload),
    {
      onSuccess: () => {
        setEditingItem(null);
        setEditValidationError(null);
        refetchAllResources();
      },
    },
  );

  const deleteMutation = useApiMutation<void, number>(
    (id) => semestreApi.remove(id),
    {
      onSuccess: () => {
        setDeletingItem(null);
        refetchAllResources();
      },
    },
  );

  const openCascadeModalFromHeader = () => {
    if (!isAdmin) {
      return;
    }
    cascadeMutation.resetError();
    setCascadeValidationError(null);
    setIsCascadeFiliereLocked(false);
    setCascadeFiliereId(selectedFiliereId);
    if (selectedFiliereId !== "") {
      const existing =
        allSemestresByFiliereId.get(Number(selectedFiliereId)) ??
        EMPTY_SEMESTRES;
      setCascadeSemestreNom(
        existing.length < MAX_SEMESTRES_PER_FILIERE
          ? suggestNextSemestreName(existing)
          : "",
      );
    } else {
      setCascadeSemestreNom("");
    }
    setCascadeModuleNom("");
    setCascadeModuleCoeff("1");
    setCascadeProfesseurId("");
    setIsCascadeOpen(true);
  };

  const openCascadeModalForFiliere = (filiere: Filiere) => {
    if (!isAdmin) {
      return;
    }
    cascadeMutation.resetError();
    setCascadeValidationError(null);
    setIsCascadeFiliereLocked(true);
    setCascadeFiliereId(String(filiere.id));
    const existing = allSemestresByFiliereId.get(filiere.id) ?? EMPTY_SEMESTRES;
    setCascadeSemestreNom(suggestNextSemestreName(existing));
    setCascadeModuleNom("");
    setCascadeModuleCoeff("1");
    setCascadeProfesseurId("");
    setIsCascadeOpen(true);
  };

  const closeCascadeModal = () => {
    if (!cascadeMutation.isSubmitting) {
      setIsCascadeOpen(false);
      setCascadeValidationError(null);
      cascadeMutation.resetError();
    }
  };

  const handleCascadeFiliereChange = (nextFiliereId: string) => {
    setCascadeFiliereId(nextFiliereId);
    setCascadeValidationError(null);
    if (
      nextFiliereId !== "" &&
      (cascadeSemestreNom.trim() === "" ||
        /^\s*S(10|[1-9])\s*$/i.test(cascadeSemestreNom))
    ) {
      const existing =
        allSemestresByFiliereId.get(Number(nextFiliereId)) ?? EMPTY_SEMESTRES;
      setCascadeSemestreNom(
        existing.length < MAX_SEMESTRES_PER_FILIERE
          ? suggestNextSemestreName(existing)
          : "",
      );
    }
  };

  const handleCascadeSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isAdmin) {
      return;
    }

    setCascadeValidationError(null);

    if (cascadeFiliereId === "") {
      setCascadeValidationError("Veuillez sélectionner une filière.");
      return;
    }

    const targetFiliereId = Number(cascadeFiliereId);
    const existingForFiliere =
      allSemestresByFiliereId.get(targetFiliereId) ?? EMPTY_SEMESTRES;
    if (existingForFiliere.length >= MAX_SEMESTRES_PER_FILIERE) {
      setCascadeValidationError(
        `Cette filière a déjà atteint la limite de ${MAX_SEMESTRES_PER_FILIERE} semestres.`,
      );
      return;
    }

    const cleanSemestreNom = cascadeSemestreNom.trim();
    if (cleanSemestreNom === "") {
      setCascadeValidationError("Le nom du semestre est obligatoire.");
      return;
    }

    const cleanModuleNom = cascadeModuleNom.trim();
    let modulePayload: CascadeCreateVariables["module"] = null;
    if (cleanModuleNom !== "") {
      const parsedCoeff = Number(cascadeModuleCoeff);
      if (
        !Number.isInteger(parsedCoeff) ||
        parsedCoeff < 1 ||
        parsedCoeff > 8
      ) {
        setCascadeValidationError(
          "Le coefficient du module doit être un entier compris entre 1 et 8.",
        );
        return;
      }
      modulePayload = {
        nom: cleanModuleNom,
        coefficient: parsedCoeff,
        professeurId:
          cascadeProfesseurId !== "" ? Number(cascadeProfesseurId) : null,
      };
    }

    void cascadeMutation.mutate({
      filiereId: targetFiliereId,
      semestreNom: cleanSemestreNom,
      module: modulePayload,
    });
  };

  const openEditModal = (item: Semestre) => {
    if (!isAdmin) {
      return;
    }
    editMutation.resetError();
    setEditValidationError(null);
    setEditingItem(item);
    setNom(item.nom);
    setFiliereId("");
  };

  const closeEditModal = () => {
    if (!editMutation.isSubmitting) {
      setEditingItem(null);
      setEditValidationError(null);
      editMutation.resetError();
    }
  };

  const handleEditSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isAdmin || editingItem === null) {
      return;
    }

    setEditValidationError(null);
    const cleanNom = nom.trim();
    if (cleanNom === "") {
      setEditValidationError("Le nom du semestre est obligatoire.");
      return;
    }

    let payload: SemestreUpdatePayload = { nom: cleanNom };
    if (filiereId !== "") {
      const destFiliereId = Number(filiereId);
      const currentFiliere = semestreFiliereMap?.get(editingItem.id);
      if (currentFiliere?.id !== destFiliereId) {
        const destExisting =
          allSemestresByFiliereId.get(destFiliereId) ?? EMPTY_SEMESTRES;
        if (destExisting.length >= MAX_SEMESTRES_PER_FILIERE) {
          setEditValidationError(
            `La filière de destination a déjà atteint la limite de ${MAX_SEMESTRES_PER_FILIERE} semestres.`,
          );
          return;
        }
      }
      payload = { nom: cleanNom, filiere: { id: destFiliereId } };
    }

    void editMutation.mutate({
      id: editingItem.id,
      payload,
    });
  };

  const openDeleteDialog = (item: Semestre) => {
    if (!isAdmin) {
      return;
    }
    deleteMutation.resetError();
    setDeletingItem(item);
  };

  const closeDeleteDialog = () => {
    if (!deleteMutation.isSubmitting) {
      setDeletingItem(null);
      deleteMutation.resetError();
    }
  };

  const handleConfirmDelete = () => {
    if (!isAdmin || deletingItem === null) {
      return;
    }
    void deleteMutation.mutate(deletingItem.id);
  };

  const handleResetFilters = () => {
    setSearchNom("");
    setSelectedFiliereId("");
  };

  const handleRefresh = () => {
    refetchAllResources();
  };

  const lockedCascadeFiliere = useMemo(
    () => filieres.find((f) => String(f.id) === cascadeFiliereId),
    [filieres, cascadeFiliereId],
  );

  const editingCurrentFiliere =
    editingItem !== null ? semestreFiliereMap?.get(editingItem.id) : undefined;

  const recapFiliere =
    recapState !== null
      ? semestreFiliereMap?.get(recapState.semestre.id)
      : undefined;
  const recapAccreditation = recapFiliere
    ? accreditationByFiliereId.get(recapFiliere.id)
    : undefined;
  const recapProfesseurs =
    recapState !== null
      ? (professeursBySemestreId.get(recapState.semestre.id) ??
        EMPTY_PROFESSEUR_RECAPS)
      : EMPTY_PROFESSEUR_RECAPS;

  const highlightBar =
    highlightedId !== null ? (
      <div className="semestres-highlight-bar" role="status">
        <span>
          {highlightedSemestreExists
            ? (highlightMessage ?? "Semestre sélectionné.")
            : "Semestre sélectionné introuvable dans la liste actuelle."}
        </span>
        <button
          type="button"
          className="semestres-highlight-clear"
          onClick={clearHighlight}
        >
          {isFocused ? "Réafficher toute la liste" : "Effacer la sélection"}
        </button>
      </div>
    ) : null;

  return (
    <section className="page-shell" aria-labelledby="semestres-title">
      <PageHeader
        title="Semestres"
        subtitle="Structuration des semestres par filière académique."
        titleId="semestres-title"
        action={
          <div className="page-shell__actions">
            <button
              type="button"
              className="page-shell__action-btn"
              onClick={handleRefresh}
              disabled={semestresResource.isLoading}
            >
              Actualiser
            </button>
            {isAdmin ? (
              <button
                type="button"
                className="page-shell__action-btn page-shell__action-btn--primary"
                onClick={openCascadeModalFromHeader}
              >
                + Ajouter
              </button>
            ) : null}
          </div>
        }
      />

      {semestresResource.error !== null ? (
        <ErrorBanner
          error={semestresResource.error}
          onRetry={semestresResource.refetch}
        />
      ) : null}

      {filieresResource.error !== null ? (
        <ErrorBanner
          error={filieresResource.error}
          onRetry={filieresResource.refetch}
        />
      ) : null}

      {modulesResource.error !== null ? (
        <ErrorBanner
          error={modulesResource.error}
          onRetry={modulesResource.refetch}
        />
      ) : null}

      {professeursResource.error !== null ? (
        <ErrorBanner
          error={professeursResource.error}
          onRetry={professeursResource.refetch}
        />
      ) : null}

      <StatsRow
        items={statsItems}
        isLoading={semestresResource.isLoading}
        ariaLabel="Statistiques des semestres"
      />

      <div className="page-shell__card">
        <FilterBar
          searchValue={searchNom}
          onSearchChange={setSearchNom}
          searchLabel="Nom du semestre ou de la filière"
          searchPlaceholder="Rechercher par semestre ou filière…"
          selects={filterSelects}
          onReset={handleResetFilters}
          hasActiveFilters={searchNom !== "" || selectedFiliereId !== ""}
          ariaLabel="Filtrer les semestres"
        />

        <div
          className="semestres-section"
          aria-busy={isPageLoading || undefined}
        >
          {isPageLoading && allSemestres.length === 0 ? (
            <div className="semestres-status" role="status">
              Chargement des semestres…
            </div>
          ) : filiereGroups.length === 0 ? (
            <>
              {highlightBar}
              <div className="semestres-status" role="status">
                <EmptyStateIllustration />
                <p>Aucun semestre trouvé.</p>
              </div>
            </>
          ) : (
            <>
              {highlightBar}
              <div className="semestres-groups">
                {filiereGroups.map((group) => {
                  const headingId = `semestres-filiere-${group.filiere.id}`;

                  return (
                    <section
                      key={group.filiere.id}
                      className="semestres-filiere"
                      aria-labelledby={headingId}
                    >
                      <header className="semestres-filiere__header">
                        <div className="semestres-filiere__heading">
                          <h2 id={headingId} className="semestres-filiere__title">
                            <Link
                              to={`/filieres?focusId=${group.filiere.id}`}
                              className="semestres-filiere__title-link"
                            >
                              {group.filiere.nom}
                            </Link>
                          </h2>
                          {group.accreditation ? (
                            <Link
                              to={`/accreditations?focusId=${group.accreditation.id}`}
                              className="page-shell__relation-link"
                            >
                              {group.accreditation.nom}
                            </Link>
                          ) : null}
                        </div>

                        <span className="semestres-filiere__count">
                          {formatCountLabel(group.totalCount, "semestre")}
                        </span>
                      </header>

                      {group.semestres.length === 0 && !group.showAddCard ? (
                        <p className="semestres-filiere__empty">
                          Aucun semestre dans cette filière.
                        </p>
                      ) : (
                        <ul
                          className="semestres-tile-grid"
                          aria-label={`Semestres de ${group.filiere.nom}`}
                        >
                          {group.semestres.map((item) => {
                            const isHighlighted = highlightedId === item.id;
                            const modulesCount =
                              modulesResource.data !== null
                                ? (modulesBySemestreId.get(item.id)?.length ?? 0)
                                : item.modules.length;
                            const professeursCount =
                              professeursBySemestreId.get(item.id)?.length ?? 0;

                            return (
                              <li
                                key={item.id}
                                ref={
                                  isHighlighted ? highlightedTileRef : undefined
                                }
                                className="semestres-tile-grid__item"
                              >
                                <article
                                  className={`semestre-tile${
                                    isHighlighted
                                      ? " semestre-tile--highlighted"
                                      : ""
                                  }`}
                                  data-highlighted={
                                    isHighlighted ? "true" : undefined
                                  }
                                >
                                  <div className="semestre-tile__info">
                                    <h3 className="semestre-tile__title">
                                      {item.nom}
                                    </h3>
                                    <div className="semestre-tile__meta">
                                      {modulesCount === 0 &&
                                      professeursCount === 0 ? (
                                        <>
                                          <span>Aucun module rattaché</span>
                                          {isAdmin ? (
                                            <Link
                                              to="/modules"
                                              className="semestre-tile__empty-link"
                                            >
                                              Ajouter
                                            </Link>
                                          ) : null}
                                        </>
                                      ) : (
                                        <>
                                          <button
                                            type="button"
                                            className="semestre-tile__meta-btn"
                                            onClick={() =>
                                              setRecapState({
                                                semestre: item,
                                                kind: "modules",
                                              })
                                            }
                                            aria-label={`Voir les modules de ${item.nom} (${formatCountLabel(modulesCount, "module")})`}
                                          >
                                            {modulesCount} mod
                                          </button>
                                          <span
                                            className="semestre-tile__meta-sep"
                                            aria-hidden="true"
                                          >
                                            ·
                                          </span>
                                          <button
                                            type="button"
                                            className="semestre-tile__meta-btn"
                                            onClick={() =>
                                              setRecapState({
                                                semestre: item,
                                                kind: "professeurs",
                                              })
                                            }
                                            aria-label={`Voir les professeurs de ${item.nom} (${formatCountLabel(professeursCount, "professeur")})`}
                                          >
                                            {professeursCount} prof
                                          </button>
                                        </>
                                      )}
                                    </div>
                                  </div>

                                  {isAdmin ? (
                                    <div className="semestre-tile__actions">
                                      <RowActionButtons
                                        editLabel={`Modifier ${item.nom}`}
                                        deleteLabel={`Supprimer ${item.nom}`}
                                        onEdit={() => openEditModal(item)}
                                        onDelete={() =>
                                          openDeleteDialog(item)
                                        }
                                      />
                                    </div>
                                  ) : null}
                                </article>
                              </li>
                            );
                          })}

                          {group.showAddCard ? (
                            <li className="semestres-tile-grid__item">
                              <button
                                type="button"
                                className="semestre-add-tile"
                                onClick={() =>
                                  openCascadeModalForFiliere(group.filiere)
                                }
                                aria-label={`Ajouter un semestre à ${group.filiere.nom}`}
                                title={`Ajouter un semestre à ${group.filiere.nom}`}
                              >
                                <span aria-hidden="true">+</span>
                              </button>
                            </li>
                          ) : null}
                        </ul>
                      )}
                    </section>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>

      {isAdmin ? (
        <>
          <Modal
            isOpen={isCascadeOpen}
            onClose={closeCascadeModal}
            title="Nouveau semestre"
            closeOnBackdropClick={!cascadeMutation.isSubmitting}
            footer={
              <>
                <button
                  type="button"
                  className="page-shell__action-btn"
                  onClick={closeCascadeModal}
                  disabled={cascadeMutation.isSubmitting}
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  form={cascadeFormId}
                  className="page-shell__action-btn page-shell__action-btn--primary"
                  disabled={cascadeMutation.isSubmitting}
                >
                  {cascadeMutation.isSubmitting ? "Création…" : "Créer"}
                </button>
              </>
            }
          >
            <form
              id={cascadeFormId}
              className="crud-form"
              onSubmit={handleCascadeSubmit}
            >
              {cascadeMutation.error !== null ? (
                <ErrorBanner error={cascadeMutation.error} />
              ) : null}

              {cascadeValidationError !== null ? (
                <p className="semestres-field-error" role="alert">
                  {cascadeValidationError}
                </p>
              ) : null}

              <div className="form-field">
                {isCascadeFiliereLocked ? (
                  <>
                    <span className="form-label">Filière</span>
                    <div className="semestres-locked-field">
                      <span>
                        {lockedCascadeFiliere?.nom ?? "Filière sélectionnée"}
                      </span>
                      <span className="semestres-locked-badge">
                        Verrouillée
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    <label
                      htmlFor={cascadeFiliereSelectId}
                      className="form-label"
                    >
                      Filière
                    </label>
                    <select
                      id={cascadeFiliereSelectId}
                      className="form-select"
                      value={cascadeFiliereId}
                      onChange={(e) =>
                        handleCascadeFiliereChange(e.target.value)
                      }
                      required
                      disabled={
                        cascadeMutation.isSubmitting ||
                        filieresResource.isLoading
                      }
                    >
                      <option value="">Sélectionner une filière…</option>
                      {filieres.map((filiere) => {
                        const count = (
                          allSemestresByFiliereId.get(filiere.id) ??
                          EMPTY_SEMESTRES
                        ).length;
                        const isFull = count >= MAX_SEMESTRES_PER_FILIERE;
                        return (
                          <option
                            key={filiere.id}
                            value={String(filiere.id)}
                            disabled={isFull}
                          >
                            {filiere.nom} ({count}/{MAX_SEMESTRES_PER_FILIERE})
                            {isFull ? " — Complet" : ""}
                          </option>
                        );
                      })}
                    </select>
                  </>
                )}
              </div>

              <div className="form-field">
                <label htmlFor={cascadeSemestreNomId} className="form-label">
                  Nom du semestre
                </label>
                <input
                  id={cascadeSemestreNomId}
                  type="text"
                  className="form-input"
                  placeholder="Ex : S1"
                  value={cascadeSemestreNom}
                  onChange={(e) => setCascadeSemestreNom(e.target.value)}
                  required
                  disabled={cascadeMutation.isSubmitting}
                />
              </div>

              <fieldset className="semestres-cascade-fieldset">
                <legend>Premier module (optionnel)</legend>

                <div className="semestres-cascade-row">
                  <div className="form-field">
                    <label htmlFor={cascadeModuleNomId} className="form-label">
                      Nom du module
                    </label>
                    <input
                      id={cascadeModuleNomId}
                      type="text"
                      className="form-input"
                      placeholder="Ex : Algorithmique"
                      value={cascadeModuleNom}
                      onChange={(e) => setCascadeModuleNom(e.target.value)}
                      disabled={cascadeMutation.isSubmitting}
                    />
                  </div>

                  <div className="form-field">
                    <label
                      htmlFor={cascadeModuleCoeffId}
                      className="form-label"
                    >
                      Coefficient
                    </label>
                    <input
                      id={cascadeModuleCoeffId}
                      type="number"
                      className="form-input"
                      min={1}
                      max={8}
                      step={1}
                      value={cascadeModuleCoeff}
                      onChange={(e) => setCascadeModuleCoeff(e.target.value)}
                      disabled={cascadeMutation.isSubmitting}
                    />
                  </div>
                </div>

                <div className="form-field">
                  <label
                    htmlFor={cascadeProfesseurSelectId}
                    className="form-label"
                  >
                    Professeur (optionnel)
                  </label>
                  <select
                    id={cascadeProfesseurSelectId}
                    className="form-select"
                    value={cascadeProfesseurId}
                    onChange={(e) => setCascadeProfesseurId(e.target.value)}
                    disabled={
                      cascadeModuleNom.trim() === "" ||
                      cascadeMutation.isSubmitting ||
                      professeursResource.isLoading
                    }
                  >
                    <option value="">Aucun professeur assigné</option>
                    {sortedProfesseurs.map((prof) => (
                      <option key={prof.id} value={String(prof.id)}>
                        {prof.nomComplet}
                      </option>
                    ))}
                  </select>
                  {cascadeModuleNom.trim() === "" ? (
                    <p className="form-hint">
                      Saisissez un nom de module pour assigner un professeur.
                    </p>
                  ) : null}
                </div>
              </fieldset>
            </form>
          </Modal>

          <Modal
            isOpen={editingItem !== null}
            onClose={closeEditModal}
            title="Modifier le semestre"
            closeOnBackdropClick={!editMutation.isSubmitting}
            footer={
              <>
                <button
                  type="button"
                  className="page-shell__action-btn"
                  onClick={closeEditModal}
                  disabled={editMutation.isSubmitting}
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  form={editFormId}
                  className="page-shell__action-btn page-shell__action-btn--primary"
                  disabled={editMutation.isSubmitting}
                >
                  {editMutation.isSubmitting ? "Enregistrement…" : "Enregistrer"}
                </button>
              </>
            }
          >
            <form
              id={editFormId}
              className="crud-form"
              onSubmit={handleEditSubmit}
            >
              {editMutation.error !== null ? (
                <ErrorBanner error={editMutation.error} />
              ) : null}

              {editValidationError !== null ? (
                <p className="semestres-field-error" role="alert">
                  {editValidationError}
                </p>
              ) : null}

              <div className="form-field">
                <label htmlFor={editNomInputId} className="form-label">
                  Nom
                </label>
                <input
                  id={editNomInputId}
                  type="text"
                  className="form-input"
                  value={nom}
                  onChange={(e) => setNom(e.target.value)}
                  required
                  disabled={editMutation.isSubmitting}
                />
              </div>

              <div className="form-field">
                <label htmlFor={editFiliereSelectId} className="form-label">
                  Filière
                </label>
                <select
                  id={editFiliereSelectId}
                  className="form-select"
                  value={filiereId}
                  onChange={(e) => {
                    setFiliereId(e.target.value);
                    setEditValidationError(null);
                  }}
                  disabled={
                    editMutation.isSubmitting || filieresResource.isLoading
                  }
                >
                  <option value="">
                    {editingCurrentFiliere
                      ? `Conserver l'actuelle (${editingCurrentFiliere.nom})`
                      : "Conserver l'actuelle (inchangée)"}
                  </option>
                  {filieres.map((filiere) => {
                    const count = (
                      allSemestresByFiliereId.get(filiere.id) ?? EMPTY_SEMESTRES
                    ).length;
                    const isSameFiliere =
                      editingCurrentFiliere?.id === filiere.id;
                    const isFull =
                      !isSameFiliere && count >= MAX_SEMESTRES_PER_FILIERE;
                    return (
                      <option
                        key={filiere.id}
                        value={String(filiere.id)}
                        disabled={isFull}
                      >
                        {filiere.nom} ({count}/{MAX_SEMESTRES_PER_FILIERE})
                        {isFull ? " — Complet" : ""}
                      </option>
                    );
                  })}
                </select>
                <p className="form-hint">
                  Laissez cette option inchangée pour conserver le rattachement
                  actuel.
                </p>
              </div>
            </form>
          </Modal>

          <ConfirmDialog
            isOpen={deletingItem !== null}
            onClose={closeDeleteDialog}
            onConfirm={handleConfirmDelete}
            title="Supprimer le semestre"
            message={
              deletingItem !== null
                ? `Voulez-vous vraiment supprimer le semestre « ${deletingItem.nom} » ?`
                : ""
            }
            warning={
              deletingItem !== null && deletingItem.modules.length > 0
                ? `Attention : ce semestre contient ${deletingItem.modules.length} module(s) qui risquent d'être supprimés en cascade ou de bloquer la suppression.`
                : undefined
            }
            isSubmitting={deleteMutation.isSubmitting}
            error={deleteMutation.error}
          />
        </>
      ) : null}

      {recapState !== null && recapState.kind === "modules" ? (
        <EntityRecapModal
          isOpen
          onClose={() => setRecapState(null)}
          kind="modules"
          title={`Modules — ${recapState.semestre.nom}`}
          context={{
            title: recapState.semestre.nom,
            subtitle:
              [
                recapAccreditation
                  ? `Accréditation : ${recapAccreditation.nom}`
                  : null,
                recapFiliere ? `Filière : ${recapFiliere.nom}` : null,
              ]
                .filter(Boolean)
                .join(" • ") || undefined,
            badgeText: formatCountLabel(recapModules.length, "module"),
          }}
          items={recapModules}
          showSemestre={false}
          showFiliere={false}
          showProfesseur
          emptyMessage="Aucun module assigné à ce semestre."
        />
      ) : null}

      {recapState !== null && recapState.kind === "professeurs" ? (
        <EntityRecapModal
          isOpen
          onClose={() => setRecapState(null)}
          kind="professeurs"
          title={`Professeurs — ${recapState.semestre.nom}`}
          context={{
            title: recapState.semestre.nom,
            subtitle:
              [
                recapAccreditation
                  ? `Accréditation : ${recapAccreditation.nom}`
                  : null,
                recapFiliere ? `Filière : ${recapFiliere.nom}` : null,
              ]
                .filter(Boolean)
                .join(" • ") || undefined,
            badgeText: formatCountLabel(recapProfesseurs.length, "professeur"),
          }}
          items={recapProfesseurs}
          emptyMessage="Aucun professeur assigné à ce semestre."
        />
      ) : null}
    </section>
  );
}
