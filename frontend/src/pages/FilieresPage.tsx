import { useId, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  accreditationApi,
  filiereApi,
  moduleApi,
} from "../api/ecoleApi";
import { profsApi } from "../api/profsApi";
import { EntityCard, EntityCardGrid } from "../components/EntityCard";
import type { EntityCardCounterItem } from "../components/EntityCard";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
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
import { useFiliereSemestresMap } from "../hooks/useSemestreFiliereMap";
import type {
  Accreditation,
  Filiere,
  FiliereCreatePayload,
  FiliereUpdatePayload,
  Module,
  Semestre,
} from "../types/ecole";
import type { Professeur } from "../types/professeur";
import { formatCountLabel } from "../utils/formatCount";
import "./PageShell.css";

const EMPTY_FILIERES: readonly Filiere[] = [];
const EMPTY_ACCREDITATIONS: readonly Accreditation[] = [];
const EMPTY_SEMESTRES: readonly Semestre[] = [];
const EMPTY_MODULES: readonly Module[] = [];
const EMPTY_PROFESSEURS: readonly Professeur[] = [];
const EMPTY_PROFESSEUR_RECAPS: readonly ProfesseurRecapItem[] = [];

type FiliereRecapState = {
  filiere: Filiere;
  kind: "semestres" | "modules" | "professeurs";
} | null;

type FiliereMutationVariables =
  | { mode: "create"; payload: FiliereCreatePayload }
  | { mode: "edit"; id: number; payload: FiliereUpdatePayload };

export function FilieresPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "ROLE_ADMIN";

  const formId = useId();
  const nomInputId = useId();
  const accreditationSelectId = useId();
  const filterAccreditationId = useId();

  const { highlightedId, focusId, isFocused, context, clearHighlight } =
    useHighlightParam();

  const [searchNom, setSearchNom] = useState("");
  const [selectedAccreditationId, setSelectedAccreditationId] = useState("");
  const debouncedNom = useDebounce(searchNom, 300);
  const trimmedNom = debouncedNom.trim();

  const accreditationsResource = useApiResource((signal) =>
    accreditationApi.getAll(signal),
  );

  const allFilieres = useMemo<readonly Filiere[] | null>(() => {
    if (!accreditationsResource.data) {
      return null;
    }
    const map = new Map<number, Filiere>();
    for (const acc of accreditationsResource.data) {
      for (const filiere of acc.filieres) {
        map.set(filiere.id, filiere);
      }
    }
    return Array.from(map.values());
  }, [accreditationsResource.data]);

  const semestresByFiliereResource = useFiliereSemestresMap(allFilieres);
  const modulesResource = useApiResource((signal) => moduleApi.getAll(signal));
  const professeursResource = useApiResource((signal) =>
    profsApi.getAll(signal),
  );

  const { data, isLoading, error, refetch } = useApiResource(
    async (signal) => {
      const hasNom = trimmedNom !== "";
      const hasAccreditation = selectedAccreditationId !== "";

      if (hasAccreditation && hasNom) {
        const items = await filiereApi.getByAccreditation(
          Number(selectedAccreditationId),
          signal,
        );
        const query = trimmedNom.toLowerCase();
        return items.filter((item) => item.nom.toLowerCase().includes(query));
      }
      if (hasAccreditation) {
        return filiereApi.getByAccreditation(
          Number(selectedAccreditationId),
          signal,
        );
      }
      if (hasNom) {
        return filiereApi.searchByNom(trimmedNom, signal);
      }
      return filiereApi.getAll(signal);
    },
    [trimmedNom, selectedAccreditationId],
  );

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Filiere | null>(null);
  const [nom, setNom] = useState("");
  const [accreditationId, setAccreditationId] = useState("");

  const [deletingItem, setDeletingItem] = useState<Filiere | null>(null);
  const [recapState, setRecapState] = useState<FiliereRecapState>(null);

  const items = data ?? EMPTY_FILIERES;
  const displayedItems = useMemo(
    () =>
      focusId !== null ? items.filter((item) => item.id === focusId) : items,
    [items, focusId],
  );
  const accreditations = accreditationsResource.data ?? EMPTY_ACCREDITATIONS;
  const isAccLoading = accreditationsResource.isLoading;
  const semestresByFiliereMap = semestresByFiliereResource.data;
  const allModules = modulesResource.data ?? EMPTY_MODULES;
  const allProfesseurs = professeursResource.data ?? EMPTY_PROFESSEURS;

  const accreditationByFiliereId = useMemo(() => {
    const map = new Map<number, Accreditation>();
    for (const acc of accreditations) {
      for (const filiere of acc.filieres) {
        map.set(filiere.id, acc);
      }
    }
    return map;
  }, [accreditations]);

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

  const professeursByFiliereId = useMemo(() => {
    const map = new Map<number, ProfesseurRecapItem[]>();
    for (const [filiereId, mods] of modulesByFiliereId.entries()) {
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
      map.set(filiereId, recapList);
    }
    return map;
  }, [modulesByFiliereId, professeurById]);

  const statsItems = useMemo<readonly StatCardItem[]>(() => {
    const distinctAccreditations = new Set<number>();
    for (const item of items) {
      const acc = accreditationByFiliereId.get(item.id);
      if (acc) {
        distinctAccreditations.add(acc.id);
      }
    }

    return [
      {
        id: "total-filieres",
        label: "Total filières",
        value: items.length,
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
        id: "accreditations-distinctes",
        label: "Accréditations distinctes",
        value: isAccLoading ? "—" : distinctAccreditations.size,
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
        id: "accreditations-disponibles",
        label: "Accréditations disponibles",
        value: isAccLoading ? "—" : accreditations.length,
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
            <rect x="3" y="4" width="18" height="16" rx="2" />
            <path d="M7 8h10M7 12h10M7 16h6" />
          </svg>
        ),
      },
    ];
  }, [items, accreditationByFiliereId, isAccLoading, accreditations.length]);

  const highlightMessage = useMemo(() => {
    if (highlightedId === null) {
      return undefined;
    }
    const highlightedFiliere = data?.find((item) => item.id === highlightedId);
    if (!highlightedFiliere) {
      return undefined;
    }
    const acc = accreditationByFiliereId.get(highlightedFiliere.id);
    return (
      [context.module, context.semestre, highlightedFiliere.nom, acc?.nom]
        .filter(Boolean)
        .join(" → ") || undefined
    );
  }, [
    highlightedId,
    data,
    accreditationByFiliereId,
    context.module,
    context.semestre,
  ]);

  const filterSelects = useMemo<readonly FilterSelectConfig[]>(
    () => [
      {
        id: filterAccreditationId,
        label: "Accréditation",
        value: selectedAccreditationId,
        onChange: setSelectedAccreditationId,
        placeholder: "Toutes les accréditations",
        disabled: accreditationsResource.isLoading,
        options: accreditations.map((acc) => ({
          value: String(acc.id),
          label: acc.nom,
        })),
      },
    ],
    [
      filterAccreditationId,
      selectedAccreditationId,
      accreditationsResource.isLoading,
      accreditations,
    ],
  );

  const saveMutation = useApiMutation<Filiere, FiliereMutationVariables>(
    (variables) =>
      variables.mode === "edit"
        ? filiereApi.update(variables.id, variables.payload)
        : filiereApi.create(variables.payload),
    {
      onSuccess: () => {
        setIsFormOpen(false);
        setEditingItem(null);
        refetch();
        accreditationsResource.refetch();
        semestresByFiliereResource.refetch();
        modulesResource.refetch();
        professeursResource.refetch();
      },
    },
  );

  const deleteMutation = useApiMutation<void, number>(
    (id) => filiereApi.remove(id),
    {
      onSuccess: () => {
        setDeletingItem(null);
        refetch();
        accreditationsResource.refetch();
        semestresByFiliereResource.refetch();
        modulesResource.refetch();
        professeursResource.refetch();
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
    setAccreditationId(selectedAccreditationId);
    setIsFormOpen(true);
  };

  const openEditModal = (item: Filiere) => {
    if (!isAdmin) {
      return;
    }
    saveMutation.resetError();
    setEditingItem(item);
    setNom(item.nom);
    setAccreditationId("");
    setIsFormOpen(true);
  };

  const closeFormModal = () => {
    if (!saveMutation.isSubmitting) {
      setIsFormOpen(false);
      setEditingItem(null);
      saveMutation.resetError();
    }
  };

  const openDeleteDialog = (item: Filiere) => {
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
    const cleanNom = nom.trim();

    if (editingItem !== null) {
      const payload: FiliereUpdatePayload =
        accreditationId !== ""
          ? { nom: cleanNom, accreditation: { id: Number(accreditationId) } }
          : { nom: cleanNom };
      void saveMutation.mutate({
        mode: "edit",
        id: editingItem.id,
        payload,
      });
      return;
    }

    void saveMutation.mutate({
      mode: "create",
      payload: {
        nom: cleanNom,
        accreditation: { id: Number(accreditationId) },
      },
    });
  };

  const handleConfirmDelete = () => {
    if (!isAdmin || deletingItem === null) {
      return;
    }
    void deleteMutation.mutate(deletingItem.id);
  };

  const handleResetFilters = () => {
    setSearchNom("");
    setSelectedAccreditationId("");
  };

  const handleRefresh = () => {
    refetch();
    accreditationsResource.refetch();
    semestresByFiliereResource.refetch();
    modulesResource.refetch();
    professeursResource.refetch();
  };

  const recapAccreditation =
    recapState !== null
      ? accreditationByFiliereId.get(recapState.filiere.id)
      : undefined;
  const recapSemestres =
    recapState !== null
      ? (semestresByFiliereMap?.get(recapState.filiere.id) ?? EMPTY_SEMESTRES)
      : EMPTY_SEMESTRES;
  const recapModules =
    recapState !== null
      ? (modulesByFiliereId.get(recapState.filiere.id) ?? EMPTY_MODULES)
      : EMPTY_MODULES;
  const recapProfesseurs =
    recapState !== null
      ? (professeursByFiliereId.get(recapState.filiere.id) ??
        EMPTY_PROFESSEUR_RECAPS)
      : EMPTY_PROFESSEUR_RECAPS;

  return (
    <section className="page-shell" aria-labelledby="filieres-title">
      <PageHeader
        title="Filières"
        subtitle="Organisation des filières rattachées aux accréditations."
        titleId="filieres-title"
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
                onClick={openCreateModal}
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
        ariaLabel="Statistiques des filières"
      />

      <div className="page-shell__card">
        <FilterBar
          searchValue={searchNom}
          onSearchChange={setSearchNom}
          searchLabel="Nom de la filière"
          searchPlaceholder="Rechercher par nom…"
          selects={filterSelects}
          onReset={handleResetFilters}
          hasActiveFilters={searchNom !== "" || selectedAccreditationId !== ""}
          ariaLabel="Filtrer les filières"
        />

        <EntityCardGrid
          items={displayedItems}
          keyExtractor={(item) => item.id}
          isLoading={isLoading}
          emptyMessage="Aucune filière trouvée."
          ariaLabel="Liste des filières"
          itemCountLabel="filière(s)"
          highlightedId={highlightedId}
          isFocused={isFocused}
          highlightMessage={highlightMessage}
          defaultHighlightMessage="Filière sélectionnée."
          notFoundMessage="Filière sélectionnée introuvable dans la liste actuelle."
          onClearHighlight={clearHighlight}
          renderCard={(item, { isHighlighted, cardRef }) => {
            const acc = accreditationByFiliereId.get(item.id);
            const semestresCount = semestresByFiliereMap?.get(item.id)?.length ?? 0;
            const modulesCount = modulesByFiliereId.get(item.id)?.length ?? 0;
            const professeursCount =
              professeursByFiliereId.get(item.id)?.length ?? 0;

            const counters: readonly EntityCardCounterItem[] = [
              {
                key: "semestres",
                label: "Semestres",
                count: semestresCount,
                onClick: () =>
                  setRecapState({ filiere: item, kind: "semestres" }),
                ariaLabel: `Voir les semestres de ${item.nom} (${formatCountLabel(semestresCount, "semestre")})`,
              },
              {
                key: "modules",
                label: "Modules",
                count: modulesCount,
                onClick: () =>
                  setRecapState({ filiere: item, kind: "modules" }),
                ariaLabel: `Voir les modules de ${item.nom} (${formatCountLabel(modulesCount, "module")})`,
              },
              {
                key: "professeurs",
                label: "Professeurs",
                count: professeursCount,
                onClick: () =>
                  setRecapState({ filiere: item, kind: "professeurs" }),
                ariaLabel: `Voir les professeurs de ${item.nom} (${formatCountLabel(professeursCount, "professeur")})`,
              },
            ];

            const hasAttachments =
              semestresCount > 0 || modulesCount > 0 || professeursCount > 0;

            return (
              <EntityCard
                title={item.nom}
                highlighted={isHighlighted}
                cardRef={cardRef}
                badge={
                  acc ? (
                    <Link
                      to={`/accreditations?focusId=${acc.id}`}
                      className="entity-card__badge entity-card__badge--link"
                    >
                      {acc.nom}
                    </Link>
                  ) : (
                    <span className="entity-card__badge entity-card__badge--muted">
                      Sans accréditation
                    </span>
                  )
                }
                counters={hasAttachments ? counters : undefined}
                emptyCountersContent={
                  !hasAttachments ? (
                    <>
                      <span>Aucun semestre rattaché</span>
                      {isAdmin ? (
                        <Link to="/semestres" className="entity-card__empty-link">
                          Ajouter un semestre
                        </Link>
                      ) : null}
                    </>
                  ) : undefined
                }
                footer={
                  isAdmin ? (
                    <RowActionButtons
                      editLabel={`Modifier ${item.nom}`}
                      deleteLabel={`Supprimer ${item.nom}`}
                      onEdit={() => openEditModal(item)}
                      onDelete={() => openDeleteDialog(item)}
                    />
                  ) : undefined
                }
              />
            );
          }}
        />
      </div>

      {isAdmin ? (
        <>
          <Modal
            isOpen={isFormOpen}
        onClose={closeFormModal}
        title={
          editingItem !== null ? "Modifier la filière" : "Nouvelle filière"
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
            <label htmlFor={accreditationSelectId} className="form-label">
              Accréditation
            </label>
            <select
              id={accreditationSelectId}
              className="form-select"
              value={accreditationId}
              onChange={(e) => setAccreditationId(e.target.value)}
              required={editingItem === null}
              disabled={
                saveMutation.isSubmitting || accreditationsResource.isLoading
              }
            >
              <option value="">
                {editingItem !== null
                  ? "Conserver l'actuelle (inchangée)"
                  : "Sélectionner une accréditation…"}
              </option>
              {accreditations.map((acc) => (
                <option key={acc.id} value={String(acc.id)}>
                  {acc.nom}
                </option>
              ))}
            </select>
            {editingItem !== null ? (
              <p className="form-hint">
                Laissez cette option inchangée pour conserver le rattachement
                actuel.
              </p>
            ) : null}
          </div>
        </form>
      </Modal>

          <ConfirmDialog
            isOpen={deletingItem !== null}
            onClose={closeDeleteDialog}
            onConfirm={handleConfirmDelete}
            title="Supprimer la filière"
            message={
              deletingItem !== null
                ? `Voulez-vous vraiment supprimer la filière « ${deletingItem.nom} » ?`
                : ""
            }
            isSubmitting={deleteMutation.isSubmitting}
            error={deleteMutation.error}
          />
        </>
      ) : null}

      {recapState !== null && recapState.kind === "semestres" ? (
        <EntityRecapModal
          isOpen
          onClose={() => setRecapState(null)}
          kind="semestres"
          title={`Semestres — ${recapState.filiere.nom}`}
          context={{
            title: recapState.filiere.nom,
            subtitle: recapAccreditation
              ? `Accréditation : ${recapAccreditation.nom}`
              : undefined,
            badgeText: formatCountLabel(recapSemestres.length, "semestre"),
          }}
          items={recapSemestres}
          modulesBySemestreId={modulesBySemestreId}
          emptyMessage="Aucun semestre rattaché à cette filière."
        />
      ) : null}

      {recapState !== null && recapState.kind === "modules" ? (
        <EntityRecapModal
          isOpen
          onClose={() => setRecapState(null)}
          kind="modules"
          title={`Modules — ${recapState.filiere.nom}`}
          context={{
            title: recapState.filiere.nom,
            subtitle: recapAccreditation
              ? `Accréditation : ${recapAccreditation.nom}`
              : undefined,
            badgeText: formatCountLabel(recapModules.length, "module"),
          }}
          items={recapModules}
          showSemestre
          showFiliere={false}
          showProfesseur
          emptyMessage="Aucun module rattaché à cette filière."
        />
      ) : null}

      {recapState !== null && recapState.kind === "professeurs" ? (
        <EntityRecapModal
          isOpen
          onClose={() => setRecapState(null)}
          kind="professeurs"
          title={`Professeurs — ${recapState.filiere.nom}`}
          context={{
            title: recapState.filiere.nom,
            subtitle: recapAccreditation
              ? `Accréditation : ${recapAccreditation.nom}`
              : undefined,
            badgeText: formatCountLabel(recapProfesseurs.length, "professeur"),
          }}
          items={recapProfesseurs}
          emptyMessage="Aucun professeur assigné dans cette filière."
        />
      ) : null}
    </section>
  );
}
