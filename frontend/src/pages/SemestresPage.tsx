import { useId, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  accreditationApi,
  filiereApi,
  moduleApi,
  semestreApi,
} from "../api/ecoleApi";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { DataTable } from "../components/ui/DataTable";
import type { DataTableColumn } from "../components/ui/DataTable";
import { EntityRecapModal } from "../components/ui/EntityRecapModal";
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
import { useDebounce } from "../hooks/useDebounce";
import { useHighlightParam } from "../hooks/useHighlightParam";
import { useSemestreFiliereMap } from "../hooks/useSemestreFiliereMap";
import type {
  Accreditation,
  Filiere,
  Module,
  Semestre,
  SemestreCreatePayload,
  SemestreUpdatePayload,
} from "../types/ecole";
import { formatCountLabel } from "../utils/formatCount";
import "./PageShell.css";

const EMPTY_SEMESTRES: readonly Semestre[] = [];
const EMPTY_FILIERES: readonly Filiere[] = [];
const EMPTY_ACCREDITATIONS: readonly Accreditation[] = [];
const EMPTY_MODULES: readonly Module[] = [];

type SemestreMutationVariables =
  | { mode: "create"; payload: SemestreCreatePayload }
  | { mode: "edit"; id: number; payload: SemestreUpdatePayload };

export function SemestresPage() {
  const formId = useId();
  const nomInputId = useId();
  const filiereSelectId = useId();
  const filterFiliereId = useId();

  const { highlightedId, focusId, isFocused, context, clearHighlight } =
    useHighlightParam();

  const [searchNom, setSearchNom] = useState("");
  const [selectedFiliereId, setSelectedFiliereId] = useState("");
  const debouncedNom = useDebounce(searchNom, 300);
  const trimmedNom = debouncedNom.trim();

  const filieresResource = useApiResource((signal) =>
    filiereApi.getAll(signal),
  );
  const accreditationsResource = useApiResource((signal) =>
    accreditationApi.getAll(signal),
  );
  const modulesResource = useApiResource((signal) => moduleApi.getAll(signal));
  const semestreFiliereResource = useSemestreFiliereMap(filieresResource.data);

  const { data, isLoading, error, refetch } = useApiResource(
    async (signal) => {
      const hasNom = trimmedNom !== "";
      const hasFiliere = selectedFiliereId !== "";

      if (hasFiliere && hasNom) {
        return semestreApi.searchByNomAndFiliere(
          trimmedNom,
          Number(selectedFiliereId),
          signal,
        );
      }
      if (hasFiliere) {
        return semestreApi.getByFiliere(Number(selectedFiliereId), signal);
      }
      if (hasNom) {
        const items = await semestreApi.getAll(signal);
        const query = trimmedNom.toLowerCase();
        return items.filter((item) => item.nom.toLowerCase().includes(query));
      }
      return semestreApi.getAll(signal);
    },
    [trimmedNom, selectedFiliereId],
  );

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Semestre | null>(null);
  const [nom, setNom] = useState("");
  const [filiereId, setFiliereId] = useState("");

  const [deletingItem, setDeletingItem] = useState<Semestre | null>(null);
  const [recapSemestre, setRecapSemestre] = useState<Semestre | null>(null);

  const items = data ?? EMPTY_SEMESTRES;
  const displayedItems = useMemo(
    () =>
      focusId !== null ? items.filter((item) => item.id === focusId) : items,
    [items, focusId],
  );
  const filieres = filieresResource.data ?? EMPTY_FILIERES;
  const accreditations = accreditationsResource.data ?? EMPTY_ACCREDITATIONS;
  const allModules = modulesResource.data ?? EMPTY_MODULES;
  const semestreFiliereMap = semestreFiliereResource.data;
  const isFiliereMapLoading =
    filieresResource.isLoading || semestreFiliereResource.isLoading;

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

  const recapModules = useMemo(() => {
    if (recapSemestre === null) {
      return EMPTY_MODULES;
    }
    if (modulesResource.data !== null) {
      return modulesBySemestreId.get(recapSemestre.id) ?? EMPTY_MODULES;
    }
    return recapSemestre.modules;
  }, [recapSemestre, modulesResource.data, modulesBySemestreId]);

  const statsItems = useMemo<readonly StatCardItem[]>(() => {
    const attachedModules = items.reduce(
      (sum, item) => sum + item.modules.length,
      0,
    );
    const distinctFilieres = new Set<number>();
    for (const item of items) {
      const filiere = semestreFiliereMap?.get(item.id);
      if (filiere) {
        distinctFilieres.add(filiere.id);
      }
    }

    return [
      {
        id: "total-semestres",
        label: "Total semestres",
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
  }, [items, semestreFiliereMap, isFiliereMapLoading]);

  const accreditationByFiliereId = useMemo(() => {
    const map = new Map<number, Accreditation>();
    for (const acc of accreditations) {
      for (const filiere of acc.filieres) {
        map.set(filiere.id, acc);
      }
    }
    return map;
  }, [accreditations]);

  const highlightMessage = useMemo(() => {
    if (highlightedId === null) {
      return undefined;
    }
    const highlightedSemestre = data?.find((item) => item.id === highlightedId);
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
    data,
    semestreFiliereMap,
    accreditationByFiliereId,
    context.module,
  ]);

  const columns = useMemo<readonly DataTableColumn<Semestre>[]>(
    () => [
      {
        key: "nom",
        header: "Nom",
        render: (item) => item.nom,
      },
      {
        key: "filiere",
        header: "Filière",
        render: (item) => {
          const filiere = semestreFiliereMap?.get(item.id);
          if (!filiere) {
            return <span className="page-shell__relation-empty">—</span>;
          }
          return (
            <Link
              to={`/filieres?highlight=${filiere.id}&semestre=${encodeURIComponent(item.nom)}`}
              className="page-shell__relation-link"
            >
              {filiere.nom}
            </Link>
          );
        },
      },
      {
        key: "modules",
        header: "Modules",
        render: (item) => {
          const count =
            modulesResource.data !== null
              ? (modulesBySemestreId.get(item.id)?.length ?? 0)
              : item.modules.length;
          return (
            <button
              type="button"
              className={`table-count-badge${count === 0 ? " table-count-badge--empty" : ""}`}
              onClick={() => setRecapSemestre(item)}
              aria-label={`Voir les modules de ${item.nom} (${formatCountLabel(count, "module")})`}
            >
              {formatCountLabel(count, "module")}
            </button>
          );
        },
        align: "end",
      },
    ],
    [semestreFiliereMap, modulesResource.data, modulesBySemestreId],
  );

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

  const saveMutation = useApiMutation<Semestre, SemestreMutationVariables>(
    (variables) =>
      variables.mode === "edit"
        ? semestreApi.update(variables.id, variables.payload)
        : semestreApi.create(variables.payload),
    {
      onSuccess: () => {
        setIsFormOpen(false);
        setEditingItem(null);
        refetch();
        semestreFiliereResource.refetch();
        modulesResource.refetch();
      },
    },
  );

  const deleteMutation = useApiMutation<void, number>(
    (id) => semestreApi.remove(id),
    {
      onSuccess: () => {
        setDeletingItem(null);
        refetch();
        semestreFiliereResource.refetch();
        modulesResource.refetch();
      },
    },
  );

  const openCreateModal = () => {
    saveMutation.resetError();
    setEditingItem(null);
    setNom("");
    setFiliereId(selectedFiliereId);
    setIsFormOpen(true);
  };

  const openEditModal = (item: Semestre) => {
    saveMutation.resetError();
    setEditingItem(item);
    setNom(item.nom);
    setFiliereId("");
    setIsFormOpen(true);
  };

  const closeFormModal = () => {
    if (!saveMutation.isSubmitting) {
      setIsFormOpen(false);
      setEditingItem(null);
      saveMutation.resetError();
    }
  };

  const openDeleteDialog = (item: Semestre) => {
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

    if (editingItem !== null) {
      const payload: SemestreUpdatePayload =
        filiereId !== ""
          ? { nom: cleanNom, filiere: { id: Number(filiereId) } }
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
        filiere: { id: Number(filiereId) },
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
  };

  const handleRefresh = () => {
    refetch();
    filieresResource.refetch();
    accreditationsResource.refetch();
    semestreFiliereResource.refetch();
    modulesResource.refetch();
  };

  const recapFiliere =
    recapSemestre !== null ? semestreFiliereMap?.get(recapSemestre.id) : undefined;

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

      {modulesResource.error !== null ? (
        <ErrorBanner
          error={modulesResource.error}
          onRetry={modulesResource.refetch}
        />
      ) : null}

      <StatsRow
        items={statsItems}
        isLoading={isLoading}
        ariaLabel="Statistiques des semestres"
      />

      <div className="page-shell__card">
        <FilterBar
          searchValue={searchNom}
          onSearchChange={setSearchNom}
          searchLabel="Nom du semestre"
          searchPlaceholder="Rechercher par nom…"
          selects={filterSelects}
          onReset={handleResetFilters}
          hasActiveFilters={searchNom !== "" || selectedFiliereId !== ""}
          ariaLabel="Filtrer les semestres"
        />

        <DataTable
          columns={columns}
          data={displayedItems}
          keyExtractor={(item) => item.id}
          isLoading={isLoading}
          emptyMessage="Aucun semestre trouvé."
          ariaLabel="Liste des semestres"
          highlightedKey={highlightedId}
          onClearHighlight={clearHighlight}
          clearHighlightLabel={
            isFocused ? "Réafficher toute la liste" : undefined
          }
          highlightMessage={highlightMessage}
          renderActions={(item) => (
            <RowActionButtons
              editLabel={`Modifier ${item.nom}`}
              deleteLabel={`Supprimer ${item.nom}`}
              onEdit={() => openEditModal(item)}
              onDelete={() => openDeleteDialog(item)}
            />
          )}
        />
      </div>

      <Modal
        isOpen={isFormOpen}
        onClose={closeFormModal}
        title={
          editingItem !== null ? "Modifier le semestre" : "Nouveau semestre"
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
            <label htmlFor={filiereSelectId} className="form-label">
              Filière
            </label>
            <select
              id={filiereSelectId}
              className="form-select"
              value={filiereId}
              onChange={(e) => setFiliereId(e.target.value)}
              required={editingItem === null}
              disabled={
                saveMutation.isSubmitting || filieresResource.isLoading
              }
            >
              <option value="">
                {editingItem !== null
                  ? "Conserver l'actuelle (inchangée)"
                  : "Sélectionner une filière…"}
              </option>
              {filieres.map((filiere) => (
                <option key={filiere.id} value={String(filiere.id)}>
                  {filiere.nom}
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

      <EntityRecapModal
        isOpen={recapSemestre !== null}
        onClose={() => setRecapSemestre(null)}
        kind="modules"
        title={
          recapSemestre !== null
            ? `Modules — ${recapSemestre.nom}`
            : "Modules"
        }
        context={
          recapSemestre !== null
            ? {
                title: recapSemestre.nom,
                subtitle: recapFiliere
                  ? `Filière : ${recapFiliere.nom}`
                  : undefined,
                badgeText: formatCountLabel(recapModules.length, "module"),
              }
            : undefined
        }
        items={recapModules}
        showSemestre={false}
        showFiliere={false}
        showProfesseur
        emptyMessage="Aucun module assigné à ce semestre."
      />
    </section>
  );
}
