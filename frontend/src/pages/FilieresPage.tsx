import { useId, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { accreditationApi, filiereApi } from "../api/ecoleApi";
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
import { useHighlightParam } from "../hooks/useHighlightParam";
import type {
  Accreditation,
  Filiere,
  FiliereCreatePayload,
  FiliereUpdatePayload,
} from "../types/ecole";
import "./PageShell.css";

const EMPTY_FILIERES: readonly Filiere[] = [];
const EMPTY_ACCREDITATIONS: readonly Accreditation[] = [];

type FiliereMutationVariables =
  | { mode: "create"; payload: FiliereCreatePayload }
  | { mode: "edit"; id: number; payload: FiliereUpdatePayload };

export function FilieresPage() {
  const formId = useId();
  const nomInputId = useId();
  const accreditationSelectId = useId();
  const filterAccreditationId = useId();

  const { highlightedId, context, clearHighlight } = useHighlightParam();

  const [searchNom, setSearchNom] = useState("");
  const [selectedAccreditationId, setSelectedAccreditationId] = useState("");
  const debouncedNom = useDebounce(searchNom, 300);
  const trimmedNom = debouncedNom.trim();

  const accreditationsResource = useApiResource((signal) =>
    accreditationApi.getAll(signal),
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

  const items = data ?? EMPTY_FILIERES;
  const accreditations = accreditationsResource.data ?? EMPTY_ACCREDITATIONS;
  const isAccLoading = accreditationsResource.isLoading;

  const accreditationByFiliereId = useMemo(() => {
    const map = new Map<number, Accreditation>();
    for (const acc of accreditations) {
      for (const filiere of acc.filieres) {
        map.set(filiere.id, acc);
      }
    }
    return map;
  }, [accreditations]);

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

  const columns = useMemo<readonly DataTableColumn<Filiere>[]>(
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
        key: "accreditation",
        header: "Accréditation",
        render: (item) => {
          const acc = accreditationByFiliereId.get(item.id);
          if (!acc) {
            return <span className="page-shell__relation-empty">—</span>;
          }
          return (
            <Link
              to={`/accreditations?highlight=${acc.id}&filiere=${encodeURIComponent(item.nom)}`}
              className="page-shell__relation-link"
            >
              {acc.nom}
            </Link>
          );
        },
      },
    ],
    [accreditationByFiliereId],
  );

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
      },
    },
  );

  const openCreateModal = () => {
    saveMutation.resetError();
    setEditingItem(null);
    setNom("");
    setAccreditationId(selectedAccreditationId);
    setIsFormOpen(true);
  };

  const openEditModal = (item: Filiere) => {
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
    if (deletingItem !== null) {
      void deleteMutation.mutate(deletingItem.id);
    }
  };

  const handleResetFilters = () => {
    setSearchNom("");
    setSelectedAccreditationId("");
  };

  const handleRefresh = () => {
    refetch();
    accreditationsResource.refetch();
  };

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

        <DataTable
          columns={columns}
          data={items}
          keyExtractor={(item) => item.id}
          isLoading={isLoading}
          emptyMessage="Aucune filière trouvée."
          ariaLabel="Liste des filières"
          highlightedKey={highlightedId}
          onClearHighlight={clearHighlight}
          highlightMessage={highlightMessage}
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
    </section>
  );
}
