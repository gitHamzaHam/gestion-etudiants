import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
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
  ModuleCreatePayload,
  ModuleUpdatePayload,
  Semestre,
} from "../types/ecole";
import type { Professeur } from "../types/professeur";
import { formatCountLabel } from "../utils/formatCount";
import "./PageShell.css";
import "./ModulesPage.css";

const EMPTY_MODULES: readonly Module[] = [];
const EMPTY_ACCREDITATIONS: readonly Accreditation[] = [];
const EMPTY_FILIERES: readonly Filiere[] = [];
const EMPTY_SEMESTRES: Semestre[] = [];
const EMPTY_PROFESSEURS: readonly Professeur[] = [];

const semestresCollator = new Intl.Collator("fr", {
  numeric: true,
  sensitivity: "base",
});

function compareNamesNatural(a: { nom: string }, b: { nom: string }): number {
  return semestresCollator.compare(a.nom, b.nom);
}

function ModuleRowIcon() {
  return (
    <svg
      className="modules-row__icon"
      viewBox="0 0 24 24"
      width="16"
      height="16"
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
  );
}

function ProfRowIcon() {
  return (
    <svg
      className="modules-row__prof-icon"
      viewBox="0 0 24 24"
      width="14"
      height="14"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}

function AccordionChevronIcon() {
  return (
    <svg
      className="modules-accordion__chevron"
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polyline points="9 18 15 12 9 6" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="14"
      height="14"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  );
}

interface ModuleCreateContext {
  filiereNom: string;
  semestreId: number;
  semestreNom: string;
  accordionKey: number;
}

type ModuleMutationResult =
  | { mode: "create"; module: Module; accordionKey: number | null }
  | { mode: "edit"; module: Module };

type ModuleMutationVariables =
  | {
      mode: "create";
      payload: ModuleCreatePayload;
      targetAccordionKey: number | null;
    }
  | {
      mode: "edit";
      id: number;
      payload: ModuleUpdatePayload;
      shouldUnassignProf: boolean;
    };

interface SemestreRef {
  id: number;
  nom: string;
}

interface FiliereRef {
  id: number;
  nom: string;
}

interface AccreditationRef {
  id: number;
  nom: string;
}

interface ResolvedModuleRelations {
  semestre: SemestreRef | undefined;
  filiere: FiliereRef | undefined;
  accreditation: AccreditationRef | undefined;
}

interface SemestreAccordionGroup {
  key: number;
  semestreId: number | null;
  nom: string;
  modules: Module[];
}

interface FiliereSectionGroup {
  key: number;
  filiereId: number | null;
  filiereNom: string;
  accreditation: AccreditationRef | undefined;
  semestres: SemestreAccordionGroup[];
  totalModules: number;
}

export function ModulesPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "ROLE_ADMIN";

  const formId = useId();
  const nomInputId = useId();
  const coefficientInputId = useId();
  const semestreSelectId = useId();
  const professeurSelectId = useId();
  const filterFiliereId = useId();
  const filterSemestreId = useId();

  const { highlightedId, focusId, isFocused, context, clearHighlight } =
    useHighlightParam();

  const highlightedRowRef = useRef<HTMLLIElement | null>(null);
  const lastScrolledIdRef = useRef<number | null>(null);

  const [searchNom, setSearchNom] = useState("");
  const [selectedFiliereId, setSelectedFiliereId] = useState("");
  const [selectedSemestreId, setSelectedSemestreId] = useState("");
  const debouncedNom = useDebounce(searchNom, 300);
  const trimmedSearch = debouncedNom.trim();

  const accreditationsResource = useApiResource((signal) =>
    accreditationApi.getAll(signal),
  );
  const filieresResource = useApiResource((signal) =>
    filiereApi.getAll(signal),
  );
  const semestreFiliereResource = useSemestreFiliereMap(filieresResource.data);
  const allSemestresResource = useApiResource((signal) =>
    semestreApi.getAll(signal),
  );
  const professeursResource = useApiResource((signal) =>
    profsApi.getAll(signal),
  );
  const { data, isLoading, error, refetch } = useApiResource(
    (signal) => moduleApi.getAll(signal),
    [],
  );

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Module | null>(null);
  const [createContext, setCreateContext] =
    useState<ModuleCreateContext | null>(null);
  const [nom, setNom] = useState("");
  const [coefficient, setCoefficient] = useState("");
  const [semestreId, setSemestreId] = useState("");
  const [professeurId, setProfesseurId] = useState("");

  const [detailItem, setDetailItem] = useState<Module | null>(null);
  const [deletingItem, setDeletingItem] = useState<Module | null>(null);

  const allModules = data ?? EMPTY_MODULES;
  const accreditations = accreditationsResource.data ?? EMPTY_ACCREDITATIONS;
  const filieres = filieresResource.data ?? EMPTY_FILIERES;
  const allSemestres = allSemestresResource.data ?? EMPTY_SEMESTRES;
  const professeurs = professeursResource.data ?? EMPTY_PROFESSEURS;
  const semestreFiliereMap = semestreFiliereResource.data;

  const sortedFilieres = useMemo(
    () => [...filieres].sort(compareNamesNatural),
    [filieres],
  );

  const sortedAllSemestres = useMemo(
    () => [...allSemestres].sort(compareNamesNatural),
    [allSemestres],
  );

  const accreditationByFiliereId = useMemo(() => {
    const map = new Map<number, Accreditation>();
    for (const acc of accreditations) {
      for (const filiere of acc.filieres) {
        map.set(filiere.id, acc);
      }
    }
    return map;
  }, [accreditations]);

  const semestreByModuleId = useMemo(() => {
    const map = new Map<number, Semestre>();
    for (const semestre of allSemestres) {
      for (const mod of semestre.modules) {
        map.set(mod.id, semestre);
      }
    }
    return map;
  }, [allSemestres]);

  const professeurById = useMemo(() => {
    const map = new Map<number, Professeur>();
    for (const prof of professeurs) {
      map.set(prof.id, prof);
    }
    return map;
  }, [professeurs]);

  const resolveModuleRelations = useCallback(
    (item: Module): ResolvedModuleRelations => {
      const semestreFromMap = semestreByModuleId.get(item.id);
      const semestre: SemestreRef | undefined =
        semestreFromMap ??
        (item.semestreId != null && item.semestreNom
          ? { id: item.semestreId, nom: item.semestreNom }
          : undefined);

      const filiere: FiliereRef | undefined =
        (semestre ? semestreFiliereMap?.get(semestre.id) : undefined) ??
        (item.filiereId != null && item.filiereNom
          ? { id: item.filiereId, nom: item.filiereNom }
          : undefined);

      const accreditation: AccreditationRef | undefined =
        (filiere ? accreditationByFiliereId.get(filiere.id) : undefined) ??
        (item.accreditationId != null && item.accreditationNom
          ? { id: item.accreditationId, nom: item.accreditationNom }
          : undefined);

      return { semestre, filiere, accreditation };
    },
    [semestreByModuleId, semestreFiliereMap, accreditationByFiliereId],
  );

  const filterSemestres = useMemo(() => {
    if (selectedFiliereId === "") {
      return sortedAllSemestres;
    }
    const targetFiliereId = Number(selectedFiliereId);
    return sortedAllSemestres.filter(
      (sem) => semestreFiliereMap?.get(sem.id)?.id === targetFiliereId,
    );
  }, [selectedFiliereId, sortedAllSemestres, semestreFiliereMap]);

  const filteredModules = useMemo(() => {
    const query = trimmedSearch.toLowerCase();
    const targetFiliereId =
      selectedFiliereId !== "" ? Number(selectedFiliereId) : null;
    const targetSemestreId =
      selectedSemestreId !== "" ? Number(selectedSemestreId) : null;

    return allModules.filter((item) => {
      if (targetFiliereId !== null || targetSemestreId !== null) {
        const relations = resolveModuleRelations(item);
        if (
          targetFiliereId !== null &&
          relations.filiere?.id !== targetFiliereId
        ) {
          return false;
        }
        if (
          targetSemestreId !== null &&
          relations.semestre?.id !== targetSemestreId
        ) {
          return false;
        }
      }

      if (query !== "") {
        const profName =
          item.professeurNomComplet ??
          (item.professeurId != null
            ? professeurById.get(item.professeurId)?.nomComplet
            : undefined);
        const matchesNom = item.nom.toLowerCase().includes(query);
        const matchesProf =
          profName?.toLowerCase().includes(query) ?? false;
        if (!matchesNom && !matchesProf) {
          return false;
        }
      }

      return true;
    });
  }, [
    allModules,
    trimmedSearch,
    selectedFiliereId,
    selectedSemestreId,
    resolveModuleRelations,
    professeurById,
  ]);

  const displayedModules = useMemo(
    () =>
      focusId !== null
        ? filteredModules.filter((item) => item.id === focusId)
        : filteredModules,
    [filteredModules, focusId],
  );

  const isInitialPrompt =
    selectedFiliereId === "" &&
    selectedSemestreId === "" &&
    trimmedSearch === "" &&
    highlightedId === null;

  const autoExpandAccordions =
    selectedSemestreId !== "" || trimmedSearch !== "" || highlightedId !== null;

  const accordionScopeKey = `${selectedFiliereId}|${selectedSemestreId}|${trimmedSearch}|${highlightedId ?? ""}`;

  const [accordionOverrides, setAccordionOverrides] = useState<{
    scopeKey: string;
    map: Record<number, boolean>;
  }>({ scopeKey: "", map: {} });

  const isSemestreExpanded = useCallback(
    (semKey: number): boolean => {
      if (accordionOverrides.scopeKey === accordionScopeKey) {
        const override = accordionOverrides.map[semKey];
        if (override !== undefined) {
          return override;
        }
      }
      return autoExpandAccordions;
    },
    [accordionOverrides, accordionScopeKey, autoExpandAccordions],
  );

  const toggleSemestreAccordion = useCallback(
    (semKey: number) => {
      setAccordionOverrides((prev) => {
        const baseMap = prev.scopeKey === accordionScopeKey ? prev.map : {};
        const current = baseMap[semKey] ?? autoExpandAccordions;
        return {
          scopeKey: accordionScopeKey,
          map: {
            ...baseMap,
            [semKey]: !current,
          },
        };
      });
    },
    [accordionScopeKey, autoExpandAccordions],
  );

  const filiereGroups = useMemo<readonly FiliereSectionGroup[]>(() => {
    if (isInitialPrompt) {
      return [];
    }

    const filiereMap = new Map<
      number,
      {
        filiereId: number | null;
        filiereNom: string;
        accreditation: AccreditationRef | undefined;
        semestresMap: Map<number, SemestreAccordionGroup>;
      }
    >();

    const ensureFiliereBucket = (
      filiereId: number | null,
      filiereNom: string,
      accreditation: AccreditationRef | undefined,
    ) => {
      const key = filiereId ?? -1;
      let bucket = filiereMap.get(key);
      if (!bucket) {
        bucket = {
          filiereId,
          filiereNom,
          accreditation,
          semestresMap: new Map<number, SemestreAccordionGroup>(),
        };
        filiereMap.set(key, bucket);
      }
      return bucket;
    };

    const isBrowsingSingleFiliere =
      selectedFiliereId !== "" &&
      selectedSemestreId === "" &&
      trimmedSearch === "" &&
      focusId === null;

    if (isBrowsingSingleFiliere) {
      const targetFiliereId = Number(selectedFiliereId);
      const selectedFiliere = filieres.find((f) => f.id === targetFiliereId);
      if (selectedFiliere) {
        const bucket = ensureFiliereBucket(
          selectedFiliere.id,
          selectedFiliere.nom,
          accreditationByFiliereId.get(selectedFiliere.id),
        );
        for (const sem of sortedAllSemestres) {
          if (semestreFiliereMap?.get(sem.id)?.id === targetFiliereId) {
            bucket.semestresMap.set(sem.id, {
              key: sem.id,
              semestreId: sem.id,
              nom: sem.nom,
              modules: [],
            });
          }
        }
      }
    }

    for (const mod of displayedModules) {
      const { semestre, filiere, accreditation } = resolveModuleRelations(mod);
      const filiereKey = filiere?.id ?? null;
      const filiereNom = filiere?.nom ?? "Filière non rattachée";
      const bucket = ensureFiliereBucket(filiereKey, filiereNom, accreditation);

      const semKey = semestre?.id ?? -1;
      let semGroup = bucket.semestresMap.get(semKey);
      if (!semGroup) {
        semGroup = {
          key: semKey,
          semestreId: semestre?.id ?? null,
          nom: semestre?.nom ?? "Sans semestre",
          modules: [],
        };
        bucket.semestresMap.set(semKey, semGroup);
      }
      semGroup.modules.push(mod);
    }

    const sections: FiliereSectionGroup[] = [];
    for (const [key, bucket] of filiereMap.entries()) {
      const semestres = Array.from(bucket.semestresMap.values()).sort((a, b) => {
        if (a.semestreId === null) return 1;
        if (b.semestreId === null) return -1;
        return compareNamesNatural(a, b);
      });
      let totalModules = 0;
      for (const sem of semestres) {
        sem.modules.sort(compareNamesNatural);
        totalModules += sem.modules.length;
      }
      sections.push({
        key,
        filiereId: bucket.filiereId,
        filiereNom: bucket.filiereNom,
        accreditation: bucket.accreditation,
        semestres,
        totalModules,
      });
    }

    sections.sort((a, b) => {
      if (a.filiereId === null) return 1;
      if (b.filiereId === null) return -1;
      return semestresCollator.compare(a.filiereNom, b.filiereNom);
    });

    return sections;
  }, [
    isInitialPrompt,
    selectedFiliereId,
    selectedSemestreId,
    trimmedSearch,
    focusId,
    filieres,
    accreditationByFiliereId,
    sortedAllSemestres,
    semestreFiliereMap,
    displayedModules,
    resolveModuleRelations,
  ]);

  const highlightedModuleExists = useMemo(
    () =>
      highlightedId !== null &&
      displayedModules.some((item) => item.id === highlightedId),
    [highlightedId, displayedModules],
  );

  useEffect(() => {
    if (highlightedId === null) {
      lastScrolledIdRef.current = null;
      return;
    }

    if (
      !highlightedModuleExists ||
      highlightedRowRef.current === null ||
      lastScrolledIdRef.current === highlightedId
    ) {
      return;
    }

    lastScrolledIdRef.current = highlightedId;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    highlightedRowRef.current.scrollIntoView({
      block: "center",
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  }, [highlightedId, highlightedModuleExists]);

  const isRelationLoading =
    allSemestresResource.isLoading ||
    filieresResource.isLoading ||
    semestreFiliereResource.isLoading;

  const statsItems = useMemo<readonly StatCardItem[]>(() => {
    const rawTotal = filteredModules.reduce(
      (sum, item) => sum + item.coefficient,
      0,
    );
    const totalCoefficient = Number.isInteger(rawTotal)
      ? rawTotal
      : Number(rawTotal.toFixed(2));
    const avg =
      filteredModules.length > 0
        ? (rawTotal / filteredModules.length).toFixed(2)
        : undefined;

    const distinctFilieres = new Set<number>();
    for (const item of filteredModules) {
      const { filiere } = resolveModuleRelations(item);
      if (filiere) {
        distinctFilieres.add(filiere.id);
      }
    }

    return [
      {
        id: "total-modules",
        label: "Total modules",
        value: filteredModules.length,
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
        id: "coefficient-total",
        label: "Coefficient total",
        value: totalCoefficient,
        hint:
          filteredModules.length > 0 ? `Moyenne : ${avg}` : undefined,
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
            <path d="M3 3v18h18" />
            <path d="M7 14l4-4 4 3 5-6" />
          </svg>
        ),
      },
      {
        id: "filieres-distinctes",
        label: "Filières distinctes",
        value: isRelationLoading ? "—" : distinctFilieres.size,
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
  }, [filteredModules, resolveModuleRelations, isRelationLoading]);

  const highlightMessage = useMemo(() => {
    if (highlightedId === null) {
      return undefined;
    }
    const highlightedModule = allModules.find(
      (item) => item.id === highlightedId,
    );
    if (!highlightedModule) {
      return undefined;
    }
    const { semestre, filiere } = resolveModuleRelations(highlightedModule);
    return (
      [
        context.filiere,
        context.semestre,
        highlightedModule.nom,
        semestre?.nom,
        filiere?.nom,
      ]
        .filter(Boolean)
        .join(" → ") || undefined
    );
  }, [
    highlightedId,
    allModules,
    resolveModuleRelations,
    context.filiere,
    context.semestre,
  ]);

  const handleFiliereFilterChange = useCallback((nextFiliereId: string) => {
    setSelectedFiliereId(nextFiliereId);
    setSelectedSemestreId("");
  }, []);

  const filterSelects = useMemo<readonly FilterSelectConfig[]>(
    () => [
      {
        id: filterFiliereId,
        label: "Filière",
        value: selectedFiliereId,
        onChange: handleFiliereFilterChange,
        placeholder: "Toutes les filières",
        disabled: filieresResource.isLoading,
        options: sortedFilieres.map((filiere) => ({
          value: String(filiere.id),
          label: filiere.nom,
        })),
      },
      {
        id: filterSemestreId,
        label: "Semestre",
        value: selectedSemestreId,
        onChange: setSelectedSemestreId,
        placeholder: "Tous les semestres",
        disabled:
          allSemestresResource.isLoading ||
          (selectedFiliereId !== "" && semestreFiliereResource.isLoading),
        options: filterSemestres.map((semestre) => {
          const filiere =
            selectedFiliereId === ""
              ? semestreFiliereMap?.get(semestre.id)
              : undefined;
          return {
            value: String(semestre.id),
            label: filiere ? `${semestre.nom} (${filiere.nom})` : semestre.nom,
          };
        }),
      },
    ],
    [
      filterFiliereId,
      filterSemestreId,
      selectedFiliereId,
      selectedSemestreId,
      handleFiliereFilterChange,
      filieresResource.isLoading,
      allSemestresResource.isLoading,
      semestreFiliereResource.isLoading,
      sortedFilieres,
      filterSemestres,
      semestreFiliereMap,
    ],
  );

  const saveMutation = useApiMutation<
    ModuleMutationResult,
    ModuleMutationVariables
  >(
    async (variables) => {
      if (variables.mode === "edit") {
        const updated = await moduleApi.update(variables.id, variables.payload);
        if (variables.shouldUnassignProf) {
          await profsApi.unassignModule(variables.id);
        }
        return { mode: "edit", module: updated };
      }
      const created = await moduleApi.create(variables.payload);
      return {
        mode: "create",
        module: created,
        accordionKey: variables.targetAccordionKey,
      };
    },
    {
      onSuccess: (result) => {
        if (result.mode === "create" && result.accordionKey !== null) {
          const targetKey = result.accordionKey;
          setAccordionOverrides((prev) => {
            const baseMap = prev.scopeKey === accordionScopeKey ? prev.map : {};
            return {
              scopeKey: accordionScopeKey,
              map: {
                ...baseMap,
                [targetKey]: true,
              },
            };
          });
        }
        setIsFormOpen(false);
        setEditingItem(null);
        setCreateContext(null);
        refetch();
        allSemestresResource.refetch();
        professeursResource.refetch();
      },
    },
  );

  const deleteMutation = useApiMutation<void, number>(
    (id) => moduleApi.remove(id),
    {
      onSuccess: () => {
        setDeletingItem(null);
        refetch();
        allSemestresResource.refetch();
        professeursResource.refetch();
      },
    },
  );

  const openCreateModal = (targetContext?: ModuleCreateContext) => {
    if (!isAdmin) return;
    saveMutation.resetError();
    setEditingItem(null);
    setCreateContext(targetContext ?? null);
    setNom("");
    setCoefficient("");
    setSemestreId(
      targetContext !== undefined
        ? String(targetContext.semestreId)
        : selectedSemestreId,
    );
    setProfesseurId("");
    setIsFormOpen(true);
  };

  const openEditModal = (item: Module) => {
    if (!isAdmin) return;
    saveMutation.resetError();
    setEditingItem(item);
    setCreateContext(null);
    setNom(item.nom);
    setCoefficient(String(item.coefficient));
    setSemestreId("");
    setProfesseurId(item.professeurId != null ? String(item.professeurId) : "");
    setIsFormOpen(true);
  };

  const closeFormModal = () => {
    if (!saveMutation.isSubmitting) {
      setIsFormOpen(false);
      setEditingItem(null);
      setCreateContext(null);
      saveMutation.resetError();
    }
  };

  const openDetailModal = (item: Module) => {
    setDetailItem(item);
  };

  const closeDetailModal = () => {
    setDetailItem(null);
  };

  const openDeleteDialog = (item: Module) => {
    if (!isAdmin) return;
    deleteMutation.resetError();
    setDeletingItem(item);
  };

  const closeDeleteDialog = () => {
    if (!deleteMutation.isSubmitting) {
      setDeletingItem(null);
      deleteMutation.resetError();
    }
  };

  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isAdmin) return;
    const cleanNom = nom.trim();
    const parsedCoefficient = Number(coefficient);
    const resolvedProfesseurId =
      professeurId !== "" ? Number(professeurId) : null;

    if (editingItem !== null) {
      const payload: ModuleUpdatePayload =
        semestreId !== ""
          ? {
              nom: cleanNom,
              coefficient: parsedCoefficient,
              semestre: { id: Number(semestreId) },
              professeurId: resolvedProfesseurId,
            }
          : {
              nom: cleanNom,
              coefficient: parsedCoefficient,
              professeurId: resolvedProfesseurId,
            };
      const shouldUnassignProf =
        editingItem.professeurId != null && resolvedProfesseurId === null;
      void saveMutation.mutate({
        mode: "edit",
        id: editingItem.id,
        payload,
        shouldUnassignProf,
      });
      return;
    }

    const targetSemestreId =
      createContext !== null ? createContext.semestreId : Number(semestreId);
    const resolvedFiliereForAccordion =
      createContext === null
        ? semestreFiliereMap?.get(targetSemestreId)
        : undefined;
    const targetAccordionKey =
      createContext !== null
        ? createContext.accordionKey
        : resolvedFiliereForAccordion !== undefined
          ? resolvedFiliereForAccordion.id * 1000003 + targetSemestreId
          : null;

    void saveMutation.mutate({
      mode: "create",
      payload: {
        nom: cleanNom,
        coefficient: parsedCoefficient,
        semestre: { id: targetSemestreId },
        professeurId: resolvedProfesseurId,
      },
      targetAccordionKey,
    });
  };

  const handleConfirmDelete = () => {
    if (!isAdmin) return;
    if (deletingItem !== null) {
      void deleteMutation.mutate(deletingItem.id);
    }
  };

  const handleResetFilters = () => {
    setSearchNom("");
    setSelectedFiliereId("");
    setSelectedSemestreId("");
  };

  const handleRefresh = () => {
    refetch();
    accreditationsResource.refetch();
    allSemestresResource.refetch();
    filieresResource.refetch();
    semestreFiliereResource.refetch();
    professeursResource.refetch();
  };

  const highlightBar =
    highlightedId !== null ? (
      <div className="modules-highlight-bar" role="status">
        <span>
          {highlightedModuleExists
            ? (highlightMessage ?? "Module sélectionné.")
            : "Module sélectionné introuvable dans la liste actuelle."}
        </span>
        <button
          type="button"
          className="modules-highlight-clear"
          onClick={clearHighlight}
        >
          {isFocused ? "Réafficher toute la liste" : "Effacer la sélection"}
        </button>
      </div>
    ) : null;

  const detailRelations = useMemo(
    () => (detailItem !== null ? resolveModuleRelations(detailItem) : null),
    [detailItem, resolveModuleRelations],
  );

  const detailProfName = useMemo(() => {
    if (detailItem === null) return null;
    const matchedProf =
      detailItem.professeurId != null
        ? professeurById.get(detailItem.professeurId)
        : undefined;
    return (
      detailItem.professeurNomComplet ??
      matchedProf?.nomComplet ??
      (detailItem.professeurId != null ? "Professeur assigné" : null)
    );
  }, [detailItem, professeurById]);

  return (
    <section className="page-shell" aria-labelledby="modules-title">
      <PageHeader
        title="Modules"
        subtitle="Gestion des modules d'enseignement et de leurs coefficients."
        titleId="modules-title"
        action={
          <div className="page-shell__actions">
            <button
              type="button"
              className="page-shell__action-btn"
              onClick={handleRefresh}
              disabled={isLoading}
            >
              Actualiser
            </button>
            {isAdmin ? (
              <button
                type="button"
                className="page-shell__action-btn page-shell__action-btn--primary"
                onClick={() => openCreateModal()}
              >
                + Ajouter
              </button>
            ) : null}
          </div>
        }
      />

      {error !== null ? (
        <ErrorBanner error={error} onRetry={refetch} />
      ) : null}

      <StatsRow
        items={statsItems}
        isLoading={isLoading}
        ariaLabel="Statistiques des modules"
      />

      <div className="page-shell__card">
        <FilterBar
          searchValue={searchNom}
          onSearchChange={setSearchNom}
          searchLabel="Nom du module"
          searchPlaceholder="Rechercher par nom…"
          selects={filterSelects}
          onReset={handleResetFilters}
          hasActiveFilters={
            searchNom !== "" ||
            selectedFiliereId !== "" ||
            selectedSemestreId !== ""
          }
          ariaLabel="Filtrer les modules"
        />

        <div
          className="modules-section"
          aria-busy={isLoading || undefined}
        >
          {isLoading && allModules.length === 0 ? (
            <div className="modules-status" role="status">
              Chargement des modules…
            </div>
          ) : isInitialPrompt ? (
            <div className="modules-empty-prompt">
              <p className="modules-empty-prompt__text">
                Sélectionnez une filière pour consulter et gérer ses modules
              </p>
              {filieresResource.isLoading && sortedFilieres.length === 0 ? (
                <p className="modules-empty-prompt__text">
                  Chargement des filières…
                </p>
              ) : sortedFilieres.length > 0 ? (
                <div
                  className="modules-filiere-pills"
                  role="group"
                  aria-label="Filières disponibles"
                >
                  {sortedFilieres.map((filiere) => {
                    const acc = accreditationByFiliereId.get(filiere.id);
                    return (
                      <button
                        key={filiere.id}
                        type="button"
                        className="modules-filiere-pill"
                        onClick={() =>
                          handleFiliereFilterChange(String(filiere.id))
                        }
                      >
                        <span>{filiere.nom}</span>
                        {acc ? (
                          <span className="modules-filiere-pill__acc">
                            ({acc.nom})
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <>
                  <EmptyStateIllustration />
                  <p className="modules-empty-prompt__text">
                    Aucune filière disponible.
                  </p>
                </>
              )}
            </div>
          ) : filiereGroups.length === 0 ? (
            <>
              {highlightBar}
              <div className="modules-status" role="status">
                <EmptyStateIllustration />
                <p>Aucun module trouvé.</p>
              </div>
            </>
          ) : (
            <>
              {highlightBar}
              <div className="modules-filieres">
                {filiereGroups.map((group) => {
                  const headingId = `modules-filiere-${group.key}`;
                  return (
                    <section
                      key={group.key}
                      className="modules-filiere"
                      aria-labelledby={headingId}
                    >
                      <header className="modules-filiere__header">
                        <div className="modules-filiere__heading">
                          <h2 id={headingId} className="modules-filiere__title">
                            {group.filiereId !== null ? (
                              <Link
                                to={`/filieres?focusId=${group.filiereId}`}
                                className="modules-filiere__title-link"
                              >
                                {group.filiereNom}
                              </Link>
                            ) : (
                              group.filiereNom
                            )}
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

                        <span className="modules-filiere__summary">
                          {formatCountLabel(group.semestres.length, "semestre")}{" "}
                          · {formatCountLabel(group.totalModules, "module")}
                        </span>
                      </header>

                      {group.semestres.length === 0 ? (
                        <div className="modules-status" role="status">
                          <EmptyStateIllustration />
                          <p>Aucun semestre dans cette filière.</p>
                        </div>
                      ) : (
                        <div className="modules-accordions">
                          {group.semestres.map((semGroup) => {
                            const accordionKey =
                              group.key * 1000003 + semGroup.key;
                            const isExpanded = isSemestreExpanded(accordionKey);
                            const panelId = `modules-panel-${group.key}-${semGroup.key}`;
                            const triggerId = `modules-trigger-${group.key}-${semGroup.key}`;
                            const targetSemestreId = semGroup.semestreId;
                            const canQuickAdd =
                              isAdmin &&
                              targetSemestreId !== null &&
                              semGroup.key > 0;

                            return (
                              <div
                                key={semGroup.key}
                                className="modules-accordion"
                              >
                                <div className="modules-accordion__header">
                                  <h3 className="modules-accordion__heading">
                                    <button
                                      id={triggerId}
                                      type="button"
                                      className="modules-accordion__trigger"
                                      aria-expanded={isExpanded}
                                      aria-controls={panelId}
                                      onClick={() =>
                                        toggleSemestreAccordion(accordionKey)
                                      }
                                    >
                                      <span className="modules-accordion__trigger-left">
                                        <AccordionChevronIcon />
                                        <span className="modules-accordion__title">
                                          {semGroup.nom}
                                        </span>
                                      </span>
                                      <span className="modules-accordion__count">
                                        {formatCountLabel(
                                          semGroup.modules.length,
                                          "module",
                                        )}
                                      </span>
                                    </button>
                                  </h3>
                                  {canQuickAdd ? (
                                    <button
                                      type="button"
                                      className="modules-accordion__add-btn"
                                      title="Ajouter un module dans ce semestre"
                                      aria-label={`Ajouter un module dans ${semGroup.nom} (${group.filiereNom})`}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        openCreateModal({
                                          filiereNom: group.filiereNom,
                                          semestreId: targetSemestreId,
                                          semestreNom: semGroup.nom,
                                          accordionKey,
                                        });
                                      }}
                                    >
                                      <PlusIcon />
                                    </button>
                                  ) : null}
                                </div>

                                <div
                                  id={panelId}
                                  role="region"
                                  aria-labelledby={triggerId}
                                  className="modules-accordion__panel"
                                  hidden={!isExpanded}
                                >
                                  {semGroup.modules.length === 0 ? (
                                    <p className="modules-accordion__empty">
                                      Aucun module dans ce semestre.
                                    </p>
                                  ) : (
                                    <ul
                                      className="modules-list"
                                      aria-label={`Modules de ${semGroup.nom}`}
                                    >
                                      {semGroup.modules.map((item) => {
                                        const isHighlighted =
                                          highlightedId === item.id;

                                        const matchedProf =
                                          item.professeurId != null
                                            ? professeurById.get(
                                                item.professeurId,
                                              )
                                            : undefined;
                                        const profDisplayName =
                                          item.professeurNomComplet ??
                                          matchedProf?.nomComplet ??
                                          "Professeur assigné";

                                        return (
                                          <li
                                            key={item.id}
                                            ref={
                                              isHighlighted
                                                ? highlightedRowRef
                                                : undefined
                                            }
                                            className={`modules-row${
                                              isHighlighted
                                                ? " modules-row--highlighted"
                                                : ""
                                            }`}
                                            data-highlighted={
                                              isHighlighted ? "true" : undefined
                                            }
                                          >
                                            <div className="modules-row__main">
                                              <ModuleRowIcon />
                                              <button
                                                type="button"
                                                className="modules-row__name-btn"
                                                onClick={() =>
                                                  openDetailModal(item)
                                                }
                                              >
                                                {item.nom}
                                              </button>
                                              <span className="modules-row__coef">
                                                Coef. {item.coefficient}
                                              </span>
                                            </div>

                                            <div className="modules-row__prof">
                                              <ProfRowIcon />
                                              {item.professeurId != null ? (
                                                <Link
                                                  to={`/professeurs?focusId=${item.professeurId}`}
                                                  className="modules-row__prof-link"
                                                >
                                                  {profDisplayName}
                                                </Link>
                                              ) : item.professeurNomComplet ? (
                                                <span className="modules-row__prof-name">
                                                  {item.professeurNomComplet}
                                                </span>
                                              ) : (
                                                <span className="modules-row__prof-unassigned">
                                                  Professeur non assigné
                                                </span>
                                              )}
                                            </div>

                                            {isAdmin ? (
                                              <div className="modules-row__actions">
                                                <RowActionButtons
                                                  editLabel={`Modifier ${item.nom}`}
                                                  deleteLabel={`Supprimer ${item.nom}`}
                                                  onEdit={() =>
                                                    openEditModal(item)
                                                  }
                                                  onDelete={() =>
                                                    openDeleteDialog(item)
                                                  }
                                                />
                                              </div>
                                            ) : null}
                                          </li>
                                        );
                                      })}
                                    </ul>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>

      <Modal
        isOpen={detailItem !== null}
        onClose={closeDetailModal}
        title="Détails du module"
      >
        {detailItem !== null ? (
          <div className="modules-recap">
            <div className="modules-recap__summary">
              <div className="modules-recap__summary-main">
                <ModuleRowIcon />
                <span className="modules-recap__title">{detailItem.nom}</span>
              </div>
              <span className="modules-row__coef">
                Coef. {detailItem.coefficient}
              </span>
            </div>

            <dl className="modules-recap__details">
              <div className="modules-recap__row">
                <dt className="modules-recap__term">Filière</dt>
                <dd className="modules-recap__value">
                  <div className="modules-recap__filiere">
                    {detailRelations?.filiere ? (
                      <Link
                        to={`/filieres?focusId=${detailRelations.filiere.id}`}
                        className="modules-row__prof-link"
                        onClick={closeDetailModal}
                      >
                        {detailRelations.filiere.nom}
                      </Link>
                    ) : (
                      <span className="modules-recap__muted">—</span>
                    )}
                    {detailRelations?.accreditation ? (
                      <Link
                        to={`/accreditations?focusId=${detailRelations.accreditation.id}`}
                        className="page-shell__relation-link"
                        onClick={closeDetailModal}
                      >
                        {detailRelations.accreditation.nom}
                      </Link>
                    ) : null}
                  </div>
                </dd>
              </div>

              <div className="modules-recap__row">
                <dt className="modules-recap__term">Semestre</dt>
                <dd className="modules-recap__value">
                  {detailRelations?.semestre ? (
                    <Link
                      to={`/semestres?focusId=${detailRelations.semestre.id}`}
                      className="modules-row__prof-link"
                      onClick={closeDetailModal}
                    >
                      {detailRelations.semestre.nom}
                    </Link>
                  ) : (
                    <span className="modules-recap__muted">—</span>
                  )}
                </dd>
              </div>

              <div className="modules-recap__row">
                <dt className="modules-recap__term">Professeur assigné</dt>
                <dd className="modules-recap__value">
                  <span className="modules-recap__prof">
                    <ProfRowIcon />
                    {detailItem.professeurId != null ? (
                      <Link
                        to={`/professeurs?focusId=${detailItem.professeurId}`}
                        className="modules-row__prof-link"
                        onClick={closeDetailModal}
                      >
                        {detailProfName}
                      </Link>
                    ) : detailProfName ? (
                      <span className="modules-row__prof-name">
                        {detailProfName}
                      </span>
                    ) : (
                      <span className="modules-recap__muted">
                        Non assigné
                      </span>
                    )}
                  </span>
                </dd>
              </div>
            </dl>
          </div>
        ) : null}
      </Modal>

      {isAdmin ? (
        <>
          <Modal
            isOpen={isFormOpen}
            onClose={closeFormModal}
            title={
              editingItem !== null ? "Modifier le module" : "Nouveau module"
            }
            closeOnBackdropClick={!saveMutation.isSubmitting}
            footer={
              <>
                <button
                  type="button"
                  className="page-shell__action-btn"
                  onClick={closeFormModal}
                  disabled={saveMutation.isSubmitting}
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  form={formId}
                  className="page-shell__action-btn page-shell__action-btn--primary"
                  disabled={saveMutation.isSubmitting}
                >
                  {saveMutation.isSubmitting
                    ? "Enregistrement…"
                    : editingItem !== null
                      ? "Enregistrer"
                      : "Créer"}
                </button>
              </>
            }
          >
            <form id={formId} className="crud-form" onSubmit={handleFormSubmit}>
              {saveMutation.error !== null ? (
                <ErrorBanner error={saveMutation.error} />
              ) : null}

              <div className="form-field">
                <label htmlFor={nomInputId} className="form-label">
                  Nom
                </label>
                <input
                  id={nomInputId}
                  type="text"
                  className="form-input"
                  value={nom}
                  onChange={(e) => setNom(e.target.value)}
                  required
                  disabled={saveMutation.isSubmitting}
                />
              </div>

              <div className="form-field">
                <label htmlFor={coefficientInputId} className="form-label">
                  Coefficient
                </label>
                <input
                  id={coefficientInputId}
                  type="number"
                  min={1}
                  max={8}
                  step="1"
                  className="form-input"
                  value={coefficient}
                  onChange={(e) => setCoefficient(e.target.value)}
                  required
                  disabled={saveMutation.isSubmitting}
                />
              </div>

              {editingItem === null && createContext !== null ? (
                <>
                  <div className="form-field">
                    <span className="form-label">Filière</span>
                    <div className="modules-locked-field">
                      <span>{createContext.filiereNom}</span>
                      <span className="modules-locked-badge">Verrouillé</span>
                    </div>
                  </div>

                  <div className="form-field">
                    <span className="form-label">Semestre</span>
                    <div className="modules-locked-field">
                      <span>{createContext.semestreNom}</span>
                      <span className="modules-locked-badge">Verrouillé</span>
                    </div>
                  </div>
                </>
              ) : (
                <div className="form-field">
                  <label htmlFor={semestreSelectId} className="form-label">
                    Semestre
                  </label>
                  <select
                    id={semestreSelectId}
                    className="form-select"
                    value={semestreId}
                    onChange={(e) => setSemestreId(e.target.value)}
                    required={editingItem === null}
                    disabled={
                      saveMutation.isSubmitting || allSemestresResource.isLoading
                    }
                  >
                    <option value="">
                      {editingItem !== null
                        ? "Conserver l'actuel (inchangé)"
                        : "Sélectionner un semestre…"}
                    </option>
                    {sortedAllSemestres.map((semestre) => {
                      const filiere = semestreFiliereMap?.get(semestre.id);
                      return (
                        <option key={semestre.id} value={String(semestre.id)}>
                          {filiere
                            ? `${semestre.nom} — ${filiere.nom}`
                            : semestre.nom}
                        </option>
                      );
                    })}
                  </select>
                  {editingItem !== null ? (
                    <p className="form-hint">
                      Laissez cette option inchangée pour conserver le
                      rattachement actuel.
                    </p>
                  ) : null}
                </div>
              )}

              <div className="form-field">
                <label htmlFor={professeurSelectId} className="form-label">
                  Professeur (optionnel)
                </label>
                <select
                  id={professeurSelectId}
                  className="form-select"
                  value={professeurId}
                  onChange={(e) => setProfesseurId(e.target.value)}
                  disabled={
                    saveMutation.isSubmitting || professeursResource.isLoading
                  }
                >
                  <option value="">Non assigné</option>
                  {professeurId !== "" &&
                  !professeurs.some((p) => String(p.id) === professeurId) ? (
                    <option value={professeurId}>
                      {editingItem?.professeurNomComplet ??
                        "Professeur actuellement assigné"}
                    </option>
                  ) : null}
                  {professeurs.map((prof) => (
                    <option key={prof.id} value={String(prof.id)}>
                      {prof.nomComplet}
                    </option>
                  ))}
                </select>
              </div>
            </form>
          </Modal>

          <ConfirmDialog
            isOpen={deletingItem !== null}
            onClose={closeDeleteDialog}
            onConfirm={handleConfirmDelete}
            title="Supprimer le module"
            message={
              deletingItem !== null
                ? `Voulez-vous vraiment supprimer le module « ${deletingItem.nom} » ?`
                : ""
            }
            isSubmitting={deleteMutation.isSubmitting}
            error={deleteMutation.error}
          />
        </>
      ) : null}
    </section>
  );
}
