import { useCallback, useId, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { filiereApi, moduleApi, semestreApi } from "../api/ecoleApi";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { DataTable } from "../components/ui/DataTable";
import type { DataTableColumn } from "../components/ui/DataTable";
import { ErrorBanner } from "../components/ui/ErrorBanner";
import { FilterBar } from "../components/ui/FilterBar";
import type { FilterSelectConfig } from "../components/ui/FilterBar";
import { Modal } from "../components/ui/Modal";
import { PageHeader } from "../components/ui/PageHeader";
import { StatsRow } from "../components/ui/StatsRow";
import type { StatCardItem } from "../components/ui/StatsRow";
import { useApiMutation } from "../hooks/useApiMutation";
import { useApiResource } from "../hooks/useApiResource";
import { useDebounce } from "../hooks/useDebounce";
import { useSemestreFiliereMap } from "../hooks/useSemestreFiliereMap";
import type {
  Filiere,
  Module,
  ModuleCreatePayload,
  ModuleUpdatePayload,
  Semestre,
} from "../types/ecole";
import "./PageShell.css";

const EMPTY_MODULES: readonly Module[] = [];
const EMPTY_FILIERES: readonly Filiere[] = [];
const EMPTY_SEMESTRES: Semestre[] = [];

type ModuleMutationVariables =
  | { mode: "create"; payload: ModuleCreatePayload }
  | { mode: "edit"; id: number; payload: ModuleUpdatePayload };

export function ModulesPage() {
  const formId = useId();
  const nomInputId = useId();
  const coefficientInputId = useId();
  const semestreSelectId = useId();
  const filterFiliereId = useId();
  const filterSemestreId = useId();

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
    return items.filter((item) => item.nom.toLowerCase().includes(query));
  }, [data, debouncedNom]);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Module | null>(null);
  const [nom, setNom] = useState("");
  const [coefficient, setCoefficient] = useState("");
  const [semestreId, setSemestreId] = useState("");

  const [deletingItem, setDeletingItem] = useState<Module | null>(null);

  const filieres = filieresResource.data ?? EMPTY_FILIERES;
  const allSemestres = allSemestresResource.data ?? EMPTY_SEMESTRES;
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

  const columns = useMemo<readonly DataTableColumn<Module>[]>(
    () => [
      {
        key: "id",
        header: "ID",
        render: (item) => item.id,
        align: "end",
      },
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
        key: "coefficient",
        header: "Coefficient",
        render: (item) => item.coefficient,
        align: "end",
      },
    ],
    [semestreByModuleId, semestreFiliereMap],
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
        if (selectedFiliereId !== "") {
          filteredSemestresResource.refetch();
        }
      },
    },
  );

  const openCreateModal = () => {
    saveMutation.resetError();
    setEditingItem(null);
    setNom("");
    setCoefficient("");
    setSemestreId(selectedSemestreId);
    setIsFormOpen(true);
  };

  const openEditModal = (item: Module) => {
    saveMutation.resetError();
    setEditingItem(item);
    setNom(item.nom);
    setCoefficient(String(item.coefficient));
    setSemestreId("");
    setIsFormOpen(true);
  };

  const closeFormModal = () => {
    if (!saveMutation.isSubmitting) {
      setIsFormOpen(false);
      setEditingItem(null);
      saveMutation.resetError();
    }
  };

  const openDeleteDialog = (item: Module) => {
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
    const cleanNom = nom.trim();
    const parsedCoefficient = Number(coefficient);

    if (editingItem !== null) {
      const payload: ModuleUpdatePayload =
        semestreId !== ""
          ? {
              nom: cleanNom,
              coefficient: parsedCoefficient,
              semestre: { id: Number(semestreId) },
            }
          : {
              nom: cleanNom,
              coefficient: parsedCoefficient,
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
      },
    });
  };

  const handleConfirmDelete = () => {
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
            <button
              type="button"
              className="page-shell__action-btn page-shell__action-btn--primary"
              onClick={openCreateModal}
            >
              + Ajouter
            </button>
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
          data={filteredModules}
          keyExtractor={(item) => item.id}
          isLoading={isLoading}
          emptyMessage="Aucun module trouvé."
          ariaLabel="Liste des modules"
          renderActions={(item) => (
            <>
              <button
                type="button"
                className="page-shell__btn-sm"
                onClick={() => openEditModal(item)}
              >
                Modifier
              </button>
              <button
                type="button"
                className="page-shell__btn-sm page-shell__btn-danger"
                onClick={() => openDeleteDialog(item)}
              >
                Supprimer
              </button>
            </>
          )}
        />
      </div>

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
    </section>
  );
}
