import { useId, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { accreditationApi } from "../api/ecoleApi";
import { AccreditationCascadeWizard } from "../components/accreditations/AccreditationCascadeWizard";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { DataTable } from "../components/ui/DataTable";
import type { DataTableColumn } from "../components/ui/DataTable";
import { ErrorBanner } from "../components/ui/ErrorBanner";
import { FilterBar } from "../components/ui/FilterBar";
import { Modal } from "../components/ui/Modal";
import { PageHeader } from "../components/ui/PageHeader";
import { RowActionButtons } from "../components/ui/RowActionButtons";
import { StatsRow } from "../components/ui/StatsRow";
import type { StatCardItem } from "../components/ui/StatsRow";
import { useApiMutation } from "../hooks/useApiMutation";
import { useApiResource } from "../hooks/useApiResource";
import { useDebounce } from "../hooks/useDebounce";
import { useHighlightParam } from "../hooks/useHighlightParam";
import type { Accreditation, AccreditationPayload } from "../types/ecole";
import { formatDateDDMMYYYY } from "../utils/dateFormat";
import "./PageShell.css";

const EMPTY_ACCREDITATIONS: readonly Accreditation[] = [];

function getLocalTodayIso(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const ACCREDITATION_COLUMNS: readonly DataTableColumn<Accreditation>[] = [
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
    key: "description",
    header: "Description",
    render: (item) => item.description,
  },
  {
    key: "dateDebut",
    header: "Date de début",
    render: (item) => formatDateDDMMYYYY(item.dateDebut),
  },
  {
    key: "dateFin",
    header: "Date de fin",
    render: (item) => formatDateDDMMYYYY(item.dateFin),
  },
  {
    key: "filieres",
    header: "Filières",
    render: (item) => item.filieres.length,
    align: "end",
  },
];

export function AccreditationsPage() {
  const formId = useId();
  const nomInputId = useId();
  const descriptionInputId = useId();
  const dateDebutInputId = useId();
  const dateFinInputId = useId();

  const { highlightedId, context, clearHighlight } = useHighlightParam();

  const [searchNom, setSearchNom] = useState("");
  const debouncedNom = useDebounce(searchNom, 300);
  const trimmedNom = debouncedNom.trim();

  const { data, isLoading, error, refetch } = useApiResource(
    (signal) =>
      trimmedNom !== ""
        ? accreditationApi.searchByNom(trimmedNom, signal)
        : accreditationApi.getAll(signal),
    [trimmedNom],
  );

  const items = data ?? EMPTY_ACCREDITATIONS;

  const statsItems = useMemo<readonly StatCardItem[]>(() => {
    const today = getLocalTodayIso();
    const attachedFilieres = items.reduce(
      (sum, item) => sum + item.filieres.length,
      0,
    );
    const activeCount = items.filter(
      (item) =>
        item.dateDebut.slice(0, 10) <= today &&
        item.dateFin.slice(0, 10) >= today,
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
  }, [items]);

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
        refetch();
      },
    },
  );

  const deleteMutation = useApiMutation<void, number>(
    (id) => accreditationApi.remove(id),
    {
      onSuccess: () => {
        setDeletingItem(null);
        refetch();
      },
    },
  );

  const openCreateModal = () => {
    saveMutation.resetError();
    setEditingItem(null);
    setNom("");
    setDescription("");
    setDateDebut("");
    setDateFin("");
    setIsFormOpen(true);
  };

  const openEditModal = (item: Accreditation) => {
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
    if (deletingItem !== null) {
      void deleteMutation.mutate(deletingItem.id);
    }
  };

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
              onClick={refetch}
              disabled={isLoading}
            >
              Actualiser
            </button>
            <button
              type="button"
              className="page-shell__action-btn"
              onClick={() => setIsWizardOpen(true)}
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
          </div>
        }
      />

      {error !== null ? (
        <ErrorBanner error={error} onRetry={refetch} />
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

        <DataTable
          columns={ACCREDITATION_COLUMNS}
          data={items}
          keyExtractor={(item) => item.id}
          isLoading={isLoading}
          emptyMessage="Aucune accréditation trouvée."
          ariaLabel="Liste des accréditations"
          highlightedKey={highlightedId}
          onClearHighlight={clearHighlight}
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
        onCreated={refetch}
      />
    </section>
  );
}
