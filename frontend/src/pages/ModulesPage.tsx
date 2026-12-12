import { useCallback, useId, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { filiereApi, moduleApi, semestreApi } from "../api/ecoleApi";
import { profsApi } from "../api/profsApi";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { DataTable } from "../components/ui/DataTable";
import type { DataTableColumn } from "../components/ui/DataTable";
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
  Filiere,
  Module,
  ModuleCreatePayload,
  ModuleUpdatePayload,
  Semestre,
} from "../types/ecole";
import type {
  Affectation,
  AssignModuleRequest,
  Professeur,
} from "../types/professeur";
import "./PageShell.css";

const EMPTY_MODULES: readonly Module[] = [];
const EMPTY_FILIERES: readonly Filiere[] = [];
const EMPTY_SEMESTRES: Semestre[] = [];
const EMPTY_PROFESSEURS: readonly Professeur[] = [];

type ModuleMutationVariables =
  | { mode: "create"; payload: ModuleCreatePayload }
  | { mode: "edit"; id: number; payload: ModuleUpdatePayload };

export function ModulesPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "ROLE_ADMIN";

  const formId = useId();
  const nomInputId = useId();
  const coefficientInputId = useId();
  const semestreSelectId = useId();
  const professeurSelectId = useId();
  const assignFormId = useId();
  const assignProfSelectId = useId();
  const filterFiliereId = useId();
  const filterSemestreId = useId();

  const { highlightedId, focusId, isFocused, context, clearHighlight } =
    useHighlightParam();

  const [searchNom, setSearchNom] = useState("");
  const [selectedFiliereId, setSelectedFiliereId] = useState("");
  const [selectedSemestreId, setSelectedSemestreId] = useState("");
  const debouncedNom = useDebounce(searchNom, 300);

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

  const filteredSemestresResource = useApiResource(
    (signal) =>
      selectedFiliereId !== ""
        ? semestreApi.getByFiliere(Number(selectedFiliereId), signal)
        : Promise.resolve(EMPTY_SEMESTRES),
    [selectedFiliereId],
  );

  const { data, isLoading, error, refetch } = useApiResource(
    (signal) => {
      if (selectedSemestreId !== "") {
        return moduleApi.getBySemestre(Number(selectedSemestreId), signal);
      }
      if (selectedFiliereId !== "") {
        return moduleApi.getByFiliere(Number(selectedFiliereId), signal);
      }
      return moduleApi.getAll(signal);
    },
    [selectedFiliereId, selectedSemestreId],
  );

  const filteredModules = useMemo(() => {
    const items = data ?? EMPTY_MODULES;
    const query = debouncedNom.trim().toLowerCase();
    if (query === "") {
      return items;
    }
    return items.filter(
      (item) =>
        item.nom.toLowerCase().includes(query) ||
        (item.professeurNomComplet?.toLowerCase().includes(query) ?? false),
    );
  }, [data, debouncedNom]);

  const displayedModules = useMemo(
    () =>
      focusId !== null
        ? filteredModules.filter((item) => item.id === focusId)
        : filteredModules,
    [filteredModules, focusId],
  );

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Module | null>(null);
  const [nom, setNom] = useState("");
  const [coefficient, setCoefficient] = useState("");
  const [semestreId, setSemestreId] = useState("");
  const [professeurId, setProfesseurId] = useState("");

  const [deletingItem, setDeletingItem] = useState<Module | null>(null);
  const [assigningModule, setAssigningModule] = useState<Module | null>(null);
  const [assignProfesseurId, setAssignProfesseurId] = useState("");

  const filieres = filieresResource.data ?? EMPTY_FILIERES;
  const allSemestres = allSemestresResource.data ?? EMPTY_SEMESTRES;
  const professeurs = professeursResource.data ?? EMPTY_PROFESSEURS;
  const semestreFiliereMap = semestreFiliereResource.data;
  const filterSemestres =
    selectedFiliereId !== ""
      ? (filteredSemestresResource.data ?? EMPTY_SEMESTRES)
      : allSemestres;

  const semestreByModuleId = useMemo(() => {
    const map = new Map<number, Semestre>();
    for (const semestre of allSemestres) {
      for (const mod of semestre.modules) {
        map.set(mod.id, semestre);
      }
    }
    return map;
  }, [allSemestres]);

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
      const semestre = semestreByModuleId.get(item.id);
      const filiere = semestre
        ? semestreFiliereMap?.get(semestre.id)
        : undefined;
      if (filiere) {
        distinctFilieres.add(filiere.id);
      }
    }

    return [
      {
        id: "total-modules",
        label: "Total modules",
        value: filteredModules.length,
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
  }, [
    filteredModules,
    semestreByModuleId,
    semestreFiliereMap,
    isRelationLoading,
  ]);

  const highlightMessage = useMemo(() => {
    if (highlightedId === null) {
      return undefined;
    }
    const highlightedModule = data?.find((item) => item.id === highlightedId);
    if (!highlightedModule) {
      return undefined;
    }
    const semestre = semestreByModuleId.get(highlightedModule.id);
    const filiere = semestre
      ? semestreFiliereMap?.get(semestre.id)
      : undefined;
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
    data,
    semestreByModuleId,
    semestreFiliereMap,
    context.filiere,
    context.semestre,
  ]);

  const columns = useMemo<readonly DataTableColumn<Module>[]>(
    () => [
      {
        key: "nom",
        header: "Nom",
        render: (item) => item.nom,
      },
      {
        key: "semestre",
        header: "Semestre",
        render: (item) => {
          const semestre = semestreByModuleId.get(item.id);
          if (!semestre) {
            return <span className="page-shell__relation-empty">—</span>;
          }
          return (
            <Link
              to={`/semestres?highlight=${semestre.id}&module=${encodeURIComponent(item.nom)}`}
              className="page-shell__relation-link"
            >
              {semestre.nom}
            </Link>
          );
        },
      },
      {
        key: "filiere",
        header: "Filière",
        render: (item) => {
          const semestre = semestreByModuleId.get(item.id);
          const filiere = semestre
            ? semestreFiliereMap?.get(semestre.id)
            : undefined;
          if (!filiere) {
            return <span className="page-shell__relation-empty">—</span>;
          }
          return (
            <Link
              to={`/filieres?highlight=${filiere.id}&module=${encodeURIComponent(item.nom)}${semestre ? `&semestre=${encodeURIComponent(semestre.nom)}` : ""}`}
              className="page-shell__relation-link"
            >
              {filiere.nom}
            </Link>
          );
        },
      },
      {
        key: "professeur",
        header: "Professeur assigné",
        render: (item) => {
          if (item.professeurId == null) {
            if (item.professeurNomComplet) {
              return (
                <span className="module-prof-cell__name">
                  {item.professeurNomComplet}
                </span>
              );
            }
            return (
              <span className="page-shell__relation-empty">Non assigné</span>
            );
          }
          const matchedProf = professeurs.find(
            (p) => p.id === item.professeurId,
          );
          const displayName =
            item.professeurNomComplet ??
            matchedProf?.nomComplet ??
            "Professeur assigné";
          return (
            <Link
              to={`/professeurs?focusId=${item.professeurId}`}
              className="page-shell__relation-link"
            >
              {displayName}
            </Link>
          );
        },
      },
      {
        key: "coefficient",
        header: "Coefficient",
        render: (item) => item.coefficient,
        align: "center",
      },
    ],
    [semestreByModuleId, semestreFiliereMap, professeurs],
  );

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
        options: filieres.map((filiere) => ({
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
          selectedFiliereId !== ""
            ? filteredSemestresResource.isLoading
            : allSemestresResource.isLoading,
        options: filterSemestres.map((semestre) => ({
          value: String(semestre.id),
          label: semestre.nom,
        })),
      },
    ],
    [
      filterFiliereId,
      filterSemestreId,
      selectedFiliereId,
      selectedSemestreId,
      handleFiliereFilterChange,
      filieresResource.isLoading,
      filteredSemestresResource.isLoading,
      allSemestresResource.isLoading,
      filieres,
      filterSemestres,
    ],
  );

  const saveMutation = useApiMutation<Module, ModuleMutationVariables>(
    (variables) =>
      variables.mode === "edit"
        ? moduleApi.update(variables.id, variables.payload)
        : moduleApi.create(variables.payload),
    {
      onSuccess: () => {
        setIsFormOpen(false);
        setEditingItem(null);
        refetch();
        allSemestresResource.refetch();
        professeursResource.refetch();
        if (selectedFiliereId !== "") {
          filteredSemestresResource.refetch();
        }
      },
    },
  );

  const assignMutation = useApiMutation<Affectation, AssignModuleRequest>(
    (payload) => profsApi.assignProfesseur(payload),
    {
      onSuccess: () => {
        setAssigningModule(null);
        setAssignProfesseurId("");
        refetch();
        allSemestresResource.refetch();
        professeursResource.refetch();
        if (selectedFiliereId !== "") {
          filteredSemestresResource.refetch();
        }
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
        if (selectedFiliereId !== "") {
          filteredSemestresResource.refetch();
        }
      },
    },
  );

  const openCreateModal = () => {
    if (!isAdmin) return;
    saveMutation.resetError();
    setEditingItem(null);
    setNom("");
    setCoefficient("");
    setSemestreId(selectedSemestreId);
    setProfesseurId("");
    setIsFormOpen(true);
  };

  const openEditModal = (item: Module) => {
    if (!isAdmin) return;
    saveMutation.resetError();
    setEditingItem(item);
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
      saveMutation.resetError();
    }
  };

  const openAssignModal = (item: Module) => {
    if (!isAdmin) return;
    assignMutation.resetError();
    setAssigningModule(item);
    setAssignProfesseurId(
      item.professeurId != null ? String(item.professeurId) : "",
    );
  };

  const closeAssignModal = () => {
    if (!assignMutation.isSubmitting) {
      setAssigningModule(null);
      setAssignProfesseurId("");
      assignMutation.resetError();
    }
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
        coefficient: parsedCoefficient,
        semestre: { id: Number(semestreId) },
        professeurId: resolvedProfesseurId,
      },
    });
  };

  const handleAssignSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isAdmin || assigningModule === null || assignProfesseurId === "") {
      return;
    }
    void assignMutation.mutate({
      professeurId: Number(assignProfesseurId),
      moduleId: assigningModule.id,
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
    allSemestresResource.refetch();
    filieresResource.refetch();
    semestreFiliereResource.refetch();
    professeursResource.refetch();
    if (selectedFiliereId !== "") {
      filteredSemestresResource.refetch();
    }
  };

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

        <DataTable
          columns={columns}
          data={displayedModules}
          keyExtractor={(item) => item.id}
          isLoading={isLoading}
          emptyMessage="Aucun module trouvé."
          ariaLabel="Liste des modules"
          highlightedKey={highlightedId}
          onClearHighlight={clearHighlight}
          clearHighlightLabel={
            isFocused ? "Réafficher toute la liste" : undefined
          }
          highlightMessage={highlightMessage}
          renderActions={
            isAdmin
              ? (item) => (
                  <>
                    <button
                      type="button"
                      className="page-shell__icon-btn"
                      aria-label={`Assigner un professeur à ${item.nom}`}
                      title={`Assigner un professeur à ${item.nom}`}
                      onClick={() => openAssignModal(item)}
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
                        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                        <circle cx="9" cy="7" r="4" />
                        <line x1="19" x2="19" y1="8" y2="14" />
                        <line x1="22" x2="16" y1="11" y2="11" />
                      </svg>
                    </button>
                    <RowActionButtons
                      editLabel={`Modifier ${item.nom}`}
                      deleteLabel={`Supprimer ${item.nom}`}
                      onEdit={() => openEditModal(item)}
                      onDelete={() => openDeleteDialog(item)}
                    />
                  </>
                )
              : undefined
          }
        />
      </div>

      {isAdmin ? (
        <>
          <Modal
            isOpen={isFormOpen}
        onClose={closeFormModal}
        title={editingItem !== null ? "Modifier le module" : "Nouveau module"}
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
              {allSemestres.map((semestre) => (
                <option key={semestre.id} value={String(semestre.id)}>
                  {semestre.nom}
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

          <div className="form-field">
            <label htmlFor={professeurSelectId} className="form-label">
              Professeur assigné (optionnel)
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
              <option value="">Aucun professeur assigné</option>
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

          <Modal
            isOpen={assigningModule !== null}
            onClose={closeAssignModal}
            title={
              assigningModule !== null
                ? `Assigner un professeur — ${assigningModule.nom}`
                : "Assigner un professeur"
            }
            closeOnBackdropClick={!assignMutation.isSubmitting}
            footer={
              <>
                <button
                  type="button"
                  className="page-shell__action-btn"
                  onClick={closeAssignModal}
                  disabled={assignMutation.isSubmitting}
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  form={assignFormId}
                  className="page-shell__action-btn page-shell__action-btn--primary"
                  disabled={
                    assignMutation.isSubmitting || assignProfesseurId === ""
                  }
                >
                  {assignMutation.isSubmitting ? "Assignation…" : "Assigner"}
                </button>
              </>
            }
          >
            <form
              id={assignFormId}
              className="crud-form"
              onSubmit={handleAssignSubmit}
            >
              {assignMutation.error !== null ? (
                <ErrorBanner error={assignMutation.error} />
              ) : null}

              <div className="form-field">
                <label htmlFor={assignProfSelectId} className="form-label">
                  Professeur
                </label>
                <select
                  id={assignProfSelectId}
                  className="form-select"
                  value={assignProfesseurId}
                  onChange={(e) => setAssignProfesseurId(e.target.value)}
                  required
                  disabled={
                    assignMutation.isSubmitting || professeursResource.isLoading
                  }
                >
                  <option value="">Sélectionner un professeur…</option>
                  {professeurs.map((prof) => (
                    <option key={prof.id} value={String(prof.id)}>
                      {prof.nomComplet}
                    </option>
                  ))}
                </select>
              </div>
            </form>
          </Modal>
        </>
      ) : null}
    </section>
  );
}
