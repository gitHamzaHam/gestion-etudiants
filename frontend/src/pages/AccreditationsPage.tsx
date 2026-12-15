import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { accreditationApi, filiereApi, moduleApi } from "../api/ecoleApi";
import { profsApi } from "../api/profsApi";
import { AccreditationCascadeWizard } from "../components/accreditations/AccreditationCascadeWizard";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { EntityRecapModal } from "../components/ui/EntityRecapModal";
import type { ProfesseurRecapItem } from "../components/ui/EntityRecapModal";
import { ErrorBanner } from "../components/ui/ErrorBanner";
import { FilterBar } from "../components/ui/FilterBar";
import { Modal } from "../components/ui/Modal";
import { PageHeader } from "../components/ui/PageHeader";
import { StatsRow } from "../components/ui/StatsRow";
import type { StatCardItem } from "../components/ui/StatsRow";
import { useApiMutation } from "../hooks/useApiMutation";
import { useApiResource } from "../hooks/useApiResource";
import { useAuth } from "../hooks/useAuth";
import { useDebounce } from "../hooks/useDebounce";
import { useHighlightParam } from "../hooks/useHighlightParam";
import { useInfiniteList } from "../hooks/useInfiniteList";
import { useFiliereSemestresMap } from "../hooks/useSemestreFiliereMap";
import type {
  Accreditation,
  AccreditationPayload,
  Filiere,
  Module,
  Semestre,
} from "../types/ecole";
import type { Professeur } from "../types/professeur";
import { formatDateDDMMYYYY } from "../utils/dateFormat";
import { formatCountLabel } from "../utils/formatCount";
import "./PageShell.css";
import "./AccreditationsPage.css";

const EMPTY_ACCREDITATIONS: readonly Accreditation[] = [];
const EMPTY_FILIERES: readonly Filiere[] = [];
const EMPTY_SEMESTRES: readonly Semestre[] = [];
const EMPTY_MODULES: readonly Module[] = [];
const EMPTY_PROFESSEURS: readonly Professeur[] = [];
const EMPTY_PROFESSEUR_RECAPS: readonly ProfesseurRecapItem[] = [];

type AccreditationRecapState = {
  accreditation: Accreditation;
  kind: "filieres" | "semestres" | "modules" | "professeurs";
} | null;

type AccreditationStatus =
  | { variant: "active"; label: "Active" }
  | { variant: "upcoming"; label: "À venir" }
  | { variant: "expired"; label: "Expirée" }
  | { variant: "neutral"; label: "Non définie" };

function getLocalTodayIso(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getAccreditationStatus(
  item: Accreditation,
  todayIso: string,
): AccreditationStatus {
  const debut = item.dateDebut ? item.dateDebut.slice(0, 10) : "";
  const fin = item.dateFin ? item.dateFin.slice(0, 10) : "";
  const isoDatePattern = /^\d{4}-\d{2}-\d{2}$/;

  if (!isoDatePattern.test(debut) || !isoDatePattern.test(fin) || debut > fin) {
    return { variant: "neutral", label: "Non définie" };
  }

  if (todayIso < debut) {
    return { variant: "upcoming", label: "À venir" };
  }

  if (todayIso > fin) {
    return { variant: "expired", label: "Expirée" };
  }

  return { variant: "active", label: "Active" };
}

export function AccreditationsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "ROLE_ADMIN";

  const formId = useId();
  const nomInputId = useId();
  const descriptionInputId = useId();
  const dateDebutInputId = useId();
  const dateFinInputId = useId();

  const { highlightedId, focusId, isFocused, context, clearHighlight } =
    useHighlightParam();

  const [searchNom, setSearchNom] = useState("");
  const debouncedNom = useDebounce(searchNom, 300);
  const trimmedNom = debouncedNom.trim();

  const filieresResource = useApiResource((signal) =>
    filiereApi.getAll(signal),
  );
  const semestresByFiliereResource = useFiliereSemestresMap(
    filieresResource.data,
  );
  const modulesResource = useApiResource((signal) => moduleApi.getAll(signal));
  const professeursResource = useApiResource((signal) =>
    profsApi.getAll(signal),
  );

  const { data, isLoading, error, refetch } = useApiResource(
    (signal) =>
      trimmedNom !== ""
        ? accreditationApi.searchByNom(trimmedNom, signal)
        : accreditationApi.getAll(signal),
    [trimmedNom],
  );

  const items = data ?? EMPTY_ACCREDITATIONS;
  const displayedItems = useMemo(
    () =>
      focusId !== null ? items.filter((item) => item.id === focusId) : items,
    [items, focusId],
  );
  const semestresByFiliereMap = semestresByFiliereResource.data;
  const allModules = modulesResource.data ?? EMPTY_MODULES;
  const allProfesseurs = professeursResource.data ?? EMPTY_PROFESSEURS;

  const semestreToFiliereId = useMemo(() => {
    const map = new Map<number, number>();
    if (!semestresByFiliereMap) {
      return map;
    }
    for (const [filiereId, semestres] of semestresByFiliereMap.entries()) {
      for (const sem of semestres) {
        map.set(sem.id, filiereId);
      }
    }
    return map;
  }, [semestresByFiliereMap]);

  const filiereToAccreditationId = useMemo(() => {
    const map = new Map<number, number>();
    for (const acc of items) {
      for (const filiere of acc.filieres) {
        map.set(filiere.id, acc.id);
      }
    }
    return map;
  }, [items]);

  const semestresByAccreditationId = useMemo(() => {
    const map = new Map<number, Semestre[]>();
    if (!semestresByFiliereMap) {
      return map;
    }
    for (const acc of items) {
      const seen = new Set<number>();
      const list: Semestre[] = [];
      for (const filiere of acc.filieres) {
        const sems = semestresByFiliereMap.get(filiere.id);
        if (!sems) continue;
        for (const sem of sems) {
          if (!seen.has(sem.id)) {
            seen.add(sem.id);
            list.push(sem);
          }
        }
      }
      map.set(acc.id, list);
    }
    return map;
  }, [items, semestresByFiliereMap]);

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

  const modulesByFiliereId = useMemo(() => {
    const map = new Map<number, Module[]>();
    for (const mod of allModules) {
      const targetFiliereId =
        mod.filiereId ??
        (mod.semestreId != null
          ? semestreToFiliereId.get(mod.semestreId)
          : undefined);
      if (targetFiliereId == null) continue;
      const existing = map.get(targetFiliereId);
      if (existing) {
        existing.push(mod);
      } else {
        map.set(targetFiliereId, [mod]);
      }
    }
    return map;
  }, [allModules, semestreToFiliereId]);

  const modulesByAccreditationId = useMemo(() => {
    const map = new Map<number, Module[]>();
    for (const mod of allModules) {
      const targetFiliereId =
        mod.filiereId ??
        (mod.semestreId != null
          ? semestreToFiliereId.get(mod.semestreId)
          : undefined);
      const targetAccId =
        mod.accreditationId ??
        (targetFiliereId != null
          ? filiereToAccreditationId.get(targetFiliereId)
          : undefined);
      if (targetAccId == null) continue;
      const existing = map.get(targetAccId);
      if (existing) {
        existing.push(mod);
      } else {
        map.set(targetAccId, [mod]);
      }
    }
    return map;
  }, [allModules, semestreToFiliereId, filiereToAccreditationId]);

  const professeurById = useMemo(() => {
    const map = new Map<number, Professeur>();
    for (const prof of allProfesseurs) {
      map.set(prof.id, prof);
    }
    return map;
  }, [allProfesseurs]);

  const professeursByAccreditationId = useMemo(() => {
    const map = new Map<number, ProfesseurRecapItem[]>();
    for (const [accId, mods] of modulesByAccreditationId.entries()) {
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
      map.set(accId, recapList);
    }
    return map;
  }, [modulesByAccreditationId, professeurById]);

  const todayIso = getLocalTodayIso();

  const statsItems = useMemo<readonly StatCardItem[]>(() => {
    const attachedFilieres = items.reduce(
      (sum, item) => sum + item.filieres.length,
      0,
    );
    const activeCount = items.filter(
      (item) => getAccreditationStatus(item, todayIso).variant === "active",
    ).length;

    return [
      {
        id: "total-accreditations",
        label: "Total accréditations",
        value: items.length,
        tone: "accent",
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
            <path d="M12 2l3 6 6 .9-4.5 4.3 1.1 6.3L12 16.5 6.4 19.5l1.1-6.3L3 8.9 9 8l3-6z" />
          </svg>
        ),
      },
      {
        id: "filieres-rattachees",
        label: "Filières rattachées",
        value: attachedFilieres,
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
      {
        id: "accreditations-actives",
        label: "En cours / actives",
        value: activeCount,
        tone: "accent",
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
            <circle cx="12" cy="12" r="9" />
            <path d="M9 12l2 2 4-4" />
          </svg>
        ),
      },
    ];
  }, [items, todayIso]);

  const highlightMessage = useMemo(() => {
    if (highlightedId === null) {
      return undefined;
    }
    const highlightedAcc = data?.find((item) => item.id === highlightedId);
    if (!highlightedAcc) {
      return undefined;
    }
    return (
      [context.filiere, highlightedAcc.nom].filter(Boolean).join(" → ") ||
      undefined
    );
  }, [highlightedId, data, context.filiere]);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Accreditation | null>(null);
  const [nom, setNom] = useState("");
  const [description, setDescription] = useState("");
  const [dateDebut, setDateDebut] = useState("");
  const [dateFin, setDateFin] = useState("");

  const [deletingItem, setDeletingItem] = useState<Accreditation | null>(null);
  const [recapState, setRecapState] = useState<AccreditationRecapState>(null);

  const hasHighlight = highlightedId !== null;
  const highlightedIndex = hasHighlight
    ? displayedItems.findIndex((item) => item.id === highlightedId)
    : -1;

  const { visibleItems, hasMore, sentinelRef, totalCount, visibleCount } =
    useInfiniteList(displayedItems, 24, {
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

  const highlightBar = hasHighlight ? (
    <div className="accreditations-highlight-bar" role="status">
      <span>
        {highlightedIndex >= 0
          ? (highlightMessage ?? "Accréditation sélectionnée.")
          : "Accréditation sélectionnée introuvable dans la liste actuelle."}
      </span>
      <button
        type="button"
        className="accreditations-highlight-clear"
        onClick={clearHighlight}
      >
        {isFocused ? "Réafficher toute la liste" : "Effacer la sélection"}
      </button>
    </div>
  ) : null;

  const handleRefresh = () => {
    refetch();
    filieresResource.refetch();
    semestresByFiliereResource.refetch();
    modulesResource.refetch();
    professeursResource.refetch();
  };

  const saveMutation = useApiMutation<
    Accreditation,
    { id: number | null; payload: AccreditationPayload }
  >(
    ({ id, payload }) =>
      id !== null
        ? accreditationApi.update(id, payload)
        : accreditationApi.create(payload),
    {
      onSuccess: () => {
        setIsFormOpen(false);
        setEditingItem(null);
        handleRefresh();
      },
    },
  );

  const deleteMutation = useApiMutation<void, number>(
    (id) => accreditationApi.remove(id),
    {
      onSuccess: () => {
        setDeletingItem(null);
        handleRefresh();
      },
    },
  );

  const openCreateModal = () => {
    if (!isAdmin) {
      return;
    }
    saveMutation.resetError();
    setEditingItem(null);
    setNom("");
    setDescription("");
    setDateDebut("");
    setDateFin("");
    setIsFormOpen(true);
  };

  const openWizardModal = () => {
    if (!isAdmin) {
      return;
    }
    setIsWizardOpen(true);
  };

  const openEditModal = (item: Accreditation) => {
    if (!isAdmin) {
      return;
    }
    saveMutation.resetError();
    setEditingItem(item);
    setNom(item.nom);
    setDescription(item.description);
    setDateDebut(item.dateDebut.slice(0, 10));
    setDateFin(item.dateFin.slice(0, 10));
    setIsFormOpen(true);
  };

  const closeFormModal = () => {
    if (!saveMutation.isSubmitting) {
      setIsFormOpen(false);
      setEditingItem(null);
      saveMutation.resetError();
    }
  };

  const openDeleteDialog = (item: Accreditation) => {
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

  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isAdmin) {
      return;
    }
    void saveMutation.mutate({
      id: editingItem !== null ? editingItem.id : null,
      payload: {
        nom: nom.trim(),
        description: description.trim(),
        dateDebut,
        dateFin,
      },
    });
  };

  const handleConfirmDelete = () => {
    if (!isAdmin || deletingItem === null) {
      return;
    }
    void deleteMutation.mutate(deletingItem.id);
  };

  const recapFilieres =
    recapState !== null ? recapState.accreditation.filieres : EMPTY_FILIERES;
  const recapSemestres =
    recapState !== null
      ? (semestresByAccreditationId.get(recapState.accreditation.id) ??
        EMPTY_SEMESTRES)
      : EMPTY_SEMESTRES;
  const recapModules =
    recapState !== null
      ? (modulesByAccreditationId.get(recapState.accreditation.id) ??
        EMPTY_MODULES)
      : EMPTY_MODULES;
  const recapProfesseurs =
    recapState !== null
      ? (professeursByAccreditationId.get(recapState.accreditation.id) ??
        EMPTY_PROFESSEUR_RECAPS)
      : EMPTY_PROFESSEUR_RECAPS;

  return (
    <section className="page-shell" aria-labelledby="accreditations-title">
      <PageHeader
        title="Accréditations"
        subtitle="Gestion des accréditations académiques et de leurs périodes de validité."
        titleId="accreditations-title"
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
              <>
                <button
                  type="button"
                  className="page-shell__action-btn"
                  onClick={openWizardModal}
                >
                  + Nouveau parcours complet
                </button>
                <button
                  type="button"
                  className="page-shell__action-btn page-shell__action-btn--primary"
                  onClick={openCreateModal}
                >
                  + Ajouter
                </button>
              </>
            ) : null}
          </div>
        }
      />

      {error !== null ? (
        <ErrorBanner error={error} onRetry={refetch} />
      ) : null}

      {filieresResource.error !== null ? (
        <ErrorBanner
          error={filieresResource.error}
          onRetry={filieresResource.refetch}
        />
      ) : null}

      {semestresByFiliereResource.error !== null ? (
        <ErrorBanner
          error={semestresByFiliereResource.error}
          onRetry={semestresByFiliereResource.refetch}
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
        isLoading={isLoading}
        ariaLabel="Statistiques des accréditations"
      />

      <div className="page-shell__card">
        <FilterBar
          searchValue={searchNom}
          onSearchChange={setSearchNom}
          searchLabel="Nom de l'accréditation"
          searchPlaceholder="Rechercher par nom…"
          onReset={() => setSearchNom("")}
          hasActiveFilters={searchNom !== ""}
          ariaLabel="Filtrer les accréditations"
        />

        <div
          className="accreditations-section"
          aria-busy={isLoading || undefined}
        >
          {isLoading && displayedItems.length === 0 ? (
            <div className="accreditations-status" role="status">
              Chargement des données…
            </div>
          ) : !isLoading && displayedItems.length === 0 ? (
            <>
              {highlightBar}
              <div className="accreditations-status" role="status">
                Aucune accréditation trouvée.
              </div>
            </>
          ) : (
            <>
              {highlightBar}
              <ul
                className="accreditations-grid"
                aria-label="Liste des accréditations"
              >
                {visibleItems.map((item) => {
                  const isHighlighted =
                    hasHighlight && item.id === highlightedId;
                  const status = getAccreditationStatus(item, todayIso);
                  const trimmedDescription = (item.description ?? "").trim();
                  const counters: ReadonlyArray<{
                    key: "filieres" | "semestres" | "modules" | "professeurs";
                    label: string;
                    count: number;
                    singular: string;
                  }> = [
                    {
                      key: "filieres",
                      label: "Filières",
                      count: item.filieres.length,
                      singular: "filière",
                    },
                    {
                      key: "semestres",
                      label: "Semestres",
                      count:
                        semestresByAccreditationId.get(item.id)?.length ?? 0,
                      singular: "semestre",
                    },
                    {
                      key: "modules",
                      label: "Modules",
                      count:
                        modulesByAccreditationId.get(item.id)?.length ?? 0,
                      singular: "module",
                    },
                    {
                      key: "professeurs",
                      label: "Professeurs",
                      count:
                        professeursByAccreditationId.get(item.id)?.length ?? 0,
                      singular: "professeur",
                    },
                  ];

                  return (
                    <li key={item.id} className="accreditations-grid__item">
                      <article
                        ref={isHighlighted ? highlightedCardRef : undefined}
                        className={`accreditation-card${
                          isHighlighted ? " accreditation-card--highlighted" : ""
                        }`}
                        data-highlighted={isHighlighted ? "true" : undefined}
                      >
                        <header className="accreditation-card__header">
                          <h2 className="accreditation-card__title">
                            {item.nom}
                          </h2>
                          <span
                            className={`accreditation-card__badge accreditation-card__badge--${status.variant}`}
                          >
                            {status.label}
                          </span>
                        </header>

                        <div className="accreditation-card__body">
                          <div className="accreditation-card__period">
                            <svg
                              viewBox="0 0 24 24"
                              width="15"
                              height="15"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <rect
                                x="3"
                                y="4"
                                width="18"
                                height="18"
                                rx="2"
                                ry="2"
                              />
                              <line x1="16" y1="2" x2="16" y2="6" />
                              <line x1="8" y1="2" x2="8" y2="6" />
                              <line x1="3" y1="10" x2="21" y2="10" />
                            </svg>
                            <span>
                              {formatDateDDMMYYYY(item.dateDebut)} →{" "}
                              {formatDateDDMMYYYY(item.dateFin)}
                            </span>
                          </div>

                          <p
                            className={`accreditation-card__description${
                              trimmedDescription === ""
                                ? " accreditation-card__description--empty"
                                : ""
                            }`}
                            title={
                              trimmedDescription !== ""
                                ? trimmedDescription
                                : undefined
                            }
                          >
                            {trimmedDescription !== ""
                              ? trimmedDescription
                              : "Aucune description."}
                          </p>
                        </div>

                        <div className="accreditation-card__counters">
                          {counters.map((counter) => (
                            <button
                              key={counter.key}
                              type="button"
                              className={`accreditation-card__counter${
                                counter.count === 0
                                  ? " accreditation-card__counter--empty"
                                  : ""
                              }`}
                              onClick={() =>
                                setRecapState({
                                  accreditation: item,
                                  kind: counter.key,
                                })
                              }
                              aria-label={`Voir les ${counter.label.toLowerCase()} de ${item.nom} (${formatCountLabel(counter.count, counter.singular)})`}
                            >
                              <span className="accreditation-card__counter-value">
                                {counter.count}
                              </span>
                              <span className="accreditation-card__counter-label">
                                {counter.label}
                              </span>
                            </button>
                          ))}
                        </div>

                        {isAdmin ? (
                          <footer className="accreditation-card__footer">
                            <button
                              type="button"
                              className="accreditation-card__action-btn"
                              onClick={() => openEditModal(item)}
                              aria-label={`Modifier ${item.nom}`}
                            >
                              <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                              >
                                <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
                                <path d="m15 5 4 4" />
                              </svg>
                              <span>Modifier</span>
                            </button>
                            <button
                              type="button"
                              className="accreditation-card__action-btn accreditation-card__action-btn--danger"
                              onClick={() => openDeleteDialog(item)}
                              aria-label={`Supprimer ${item.nom}`}
                            >
                              <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                              >
                                <path d="M3 6h18" />
                                <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                                <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                                <line x1="10" x2="10" y1="11" y2="17" />
                                <line x1="14" x2="14" y1="11" y2="17" />
                              </svg>
                              <span>Supprimer</span>
                            </button>
                          </footer>
                        ) : null}
                      </article>
                    </li>
                  );
                })}
              </ul>
              {hasMore ? (
                <div
                  ref={sentinelRef}
                  className="accreditations-sentinel"
                  aria-live="polite"
                >
                  Chargement de la suite…
                </div>
              ) : null}
              <div className="accreditations-footer">
                {visibleCount} / {totalCount} accréditation(s)
              </div>
            </>
          )}
        </div>
      </div>

      {isAdmin ? (
        <>
          <Modal
        isOpen={isFormOpen}
        onClose={closeFormModal}
        title={
          editingItem !== null
            ? "Modifier l'accréditation"
            : "Nouvelle accréditation"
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
            <label htmlFor={descriptionInputId} className="form-label">
              Description
            </label>
            <textarea
              id={descriptionInputId}
              className="form-textarea"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={saveMutation.isSubmitting}
            />
          </div>

          <div className="form-field">
            <label htmlFor={dateDebutInputId} className="form-label">
              Date de début
            </label>
            <input
              id={dateDebutInputId}
              type="date"
              className="form-input"
              value={dateDebut}
              onChange={(e) => setDateDebut(e.target.value)}
              required
              disabled={saveMutation.isSubmitting}
            />
          </div>

          <div className="form-field">
            <label htmlFor={dateFinInputId} className="form-label">
              Date de fin
            </label>
            <input
              id={dateFinInputId}
              type="date"
              className="form-input"
              value={dateFin}
              onChange={(e) => setDateFin(e.target.value)}
              required
              disabled={saveMutation.isSubmitting}
            />
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={deletingItem !== null}
        onClose={closeDeleteDialog}
        onConfirm={handleConfirmDelete}
        title="Supprimer l'accréditation"
        message={
          deletingItem !== null
            ? `Voulez-vous vraiment supprimer l'accréditation « ${deletingItem.nom} » ?`
            : ""
        }
        warning={
          deletingItem !== null && deletingItem.filieres.length > 0
            ? `Attention : cette accréditation est rattachée à ${deletingItem.filieres.length} filière(s).`
            : undefined
        }
        isSubmitting={deleteMutation.isSubmitting}
        error={deleteMutation.error}
      />

      <AccreditationCascadeWizard
        isOpen={isWizardOpen}
        onClose={() => setIsWizardOpen(false)}
        onCreated={handleRefresh}
      />
        </>
      ) : null}

      {recapState !== null && recapState.kind === "filieres" ? (
        <EntityRecapModal
          isOpen
          onClose={() => setRecapState(null)}
          kind="filieres"
          title={`Filières — ${recapState.accreditation.nom}`}
          context={{
            title: recapState.accreditation.nom,
            subtitle: `${formatDateDDMMYYYY(recapState.accreditation.dateDebut)} → ${formatDateDDMMYYYY(recapState.accreditation.dateFin)}`,
            badgeText: formatCountLabel(recapFilieres.length, "filière"),
          }}
          items={recapFilieres}
          semestresByFiliereId={semestresByFiliereMap ?? undefined}
          modulesByFiliereId={modulesByFiliereId}
          emptyMessage="Aucune filière rattachée à cette accréditation."
        />
      ) : null}

      {recapState !== null && recapState.kind === "semestres" ? (
        <EntityRecapModal
          isOpen
          onClose={() => setRecapState(null)}
          kind="semestres"
          title={`Semestres — ${recapState.accreditation.nom}`}
          context={{
            title: recapState.accreditation.nom,
            subtitle: `${formatDateDDMMYYYY(recapState.accreditation.dateDebut)} → ${formatDateDDMMYYYY(recapState.accreditation.dateFin)}`,
            badgeText: formatCountLabel(recapSemestres.length, "semestre"),
          }}
          items={recapSemestres}
          modulesBySemestreId={modulesBySemestreId}
          emptyMessage="Aucun semestre rattaché à cette accréditation."
        />
      ) : null}

      {recapState !== null && recapState.kind === "modules" ? (
        <EntityRecapModal
          isOpen
          onClose={() => setRecapState(null)}
          kind="modules"
          title={`Modules — ${recapState.accreditation.nom}`}
          context={{
            title: recapState.accreditation.nom,
            subtitle: `${formatDateDDMMYYYY(recapState.accreditation.dateDebut)} → ${formatDateDDMMYYYY(recapState.accreditation.dateFin)}`,
            badgeText: formatCountLabel(recapModules.length, "module"),
          }}
          items={recapModules}
          showSemestre
          showFiliere
          showProfesseur
          emptyMessage="Aucun module rattaché à cette accréditation."
        />
      ) : null}

      {recapState !== null && recapState.kind === "professeurs" ? (
        <EntityRecapModal
          isOpen
          onClose={() => setRecapState(null)}
          kind="professeurs"
          title={`Professeurs — ${recapState.accreditation.nom}`}
          context={{
            title: recapState.accreditation.nom,
            subtitle: `${formatDateDDMMYYYY(recapState.accreditation.dateDebut)} → ${formatDateDDMMYYYY(recapState.accreditation.dateFin)}`,
            badgeText: formatCountLabel(recapProfesseurs.length, "professeur"),
          }}
          items={recapProfesseurs}
          emptyMessage="Aucun professeur assigné dans cette accréditation."
        />
      ) : null}
    </section>
  );
}
