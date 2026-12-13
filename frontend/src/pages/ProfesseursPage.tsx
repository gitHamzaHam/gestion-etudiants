import { useCallback, useEffect, useId, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { moduleApi } from "../api/ecoleApi";
import { profsApi } from "../api/profsApi";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { ContratBadge } from "../components/ui/ContratBadge";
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
import { useAuth } from "../hooks/useAuth";
import { useDebounce } from "../hooks/useDebounce";
import { useHighlightParam } from "../hooks/useHighlightParam";
import { toApiError } from "../types/problemDetail";
import type { ApiError } from "../types/problemDetail";
import type { Module } from "../types/ecole";
import type {
  AccreditationParcours,
  Affectation,
  AssignModuleRequest,
  FiliereParcours,
  ModuleParcoursItem,
  Professeur,
  ProfesseurParcours,
  ProfesseurRequest,
  SemestreParcours,
  TypeContrat,
} from "../types/professeur";
import { formatDateDDMMYYYY } from "../utils/dateFormat";
import { formatCountLabel } from "../utils/formatCount";
import "./PageShell.css";
import "./ProfesseursPage.css";

const EMPTY_PROFESSEURS: readonly Professeur[] = [];
const EMPTY_MODULES: readonly Module[] = [];

type ProfesseurMutationVariables =
  | { mode: "create"; payload: ProfesseurRequest }
  | { mode: "edit"; id: number; payload: ProfesseurRequest };

interface FormErrors {
  nom?: string;
  prenom?: string;
  email?: string;
  telephone?: string;
  typeContrat?: string;
}

interface ParcoursSemestreNode {
  semestre: SemestreParcours;
  modules: ModuleParcoursItem[];
}

interface ParcoursFiliereNode {
  filiere: FiliereParcours;
  semestres: ParcoursSemestreNode[];
}

interface ParcoursAccreditationNode {
  accreditation: AccreditationParcours;
  filieres: ParcoursFiliereNode[];
}

function buildParcoursTree(
  parcours: ProfesseurParcours,
): ParcoursAccreditationNode[] {
  const accreditationMap = new Map<number, AccreditationParcours>();
  for (const acc of parcours.accreditations) {
    accreditationMap.set(acc.id, acc);
  }
  for (const fil of parcours.filieres) {
    if (!accreditationMap.has(fil.accreditationId)) {
      accreditationMap.set(fil.accreditationId, {
        id: fil.accreditationId,
        nom: fil.accreditationNom,
        description: null,
        dateDebut: null,
        dateFin: null,
      });
    }
  }
  for (const mod of parcours.modules) {
    if (!accreditationMap.has(mod.accreditationId)) {
      accreditationMap.set(mod.accreditationId, {
        id: mod.accreditationId,
        nom: mod.accreditationNom,
        description: null,
        dateDebut: null,
        dateFin: null,
      });
    }
  }

  const filiereMap = new Map<number, FiliereParcours>();
  for (const fil of parcours.filieres) {
    filiereMap.set(fil.id, fil);
  }
  for (const mod of parcours.modules) {
    if (!filiereMap.has(mod.filiereId)) {
      filiereMap.set(mod.filiereId, {
        id: mod.filiereId,
        nom: mod.filiereNom,
        accreditationId: mod.accreditationId,
        accreditationNom: mod.accreditationNom,
      });
    }
  }

  const semestreMap = new Map<number, SemestreParcours>();
  for (const sem of parcours.semestres) {
    semestreMap.set(sem.id, sem);
  }
  for (const mod of parcours.modules) {
    if (!semestreMap.has(mod.semestreId)) {
      semestreMap.set(mod.semestreId, {
        id: mod.semestreId,
        nom: mod.semestreNom,
        filiereId: mod.filiereId,
        filiereNom: mod.filiereNom,
      });
    }
  }

  const modulesBySemestreId = new Map<number, ModuleParcoursItem[]>();
  for (const mod of parcours.modules) {
    const existing = modulesBySemestreId.get(mod.semestreId);
    if (existing) {
      existing.push(mod);
    } else {
      modulesBySemestreId.set(mod.semestreId, [mod]);
    }
  }

  const semestresByFiliereId = new Map<number, ParcoursSemestreNode[]>();
  for (const sem of semestreMap.values()) {
    const node: ParcoursSemestreNode = {
      semestre: sem,
      modules: modulesBySemestreId.get(sem.id) ?? [],
    };
    const existing = semestresByFiliereId.get(sem.filiereId);
    if (existing) {
      existing.push(node);
    } else {
      semestresByFiliereId.set(sem.filiereId, [node]);
    }
  }

  const filieresByAccId = new Map<number, ParcoursFiliereNode[]>();
  for (const fil of filiereMap.values()) {
    const node: ParcoursFiliereNode = {
      filiere: fil,
      semestres: semestresByFiliereId.get(fil.id) ?? [],
    };
    const existing = filieresByAccId.get(fil.accreditationId);
    if (existing) {
      existing.push(node);
    } else {
      filieresByAccId.set(fil.accreditationId, [node]);
    }
  }

  return Array.from(accreditationMap.values()).map((accreditation) => ({
    accreditation,
    filieres: filieresByAccId.get(accreditation.id) ?? [],
  }));
}

function validateProfesseurForm(values: {
  nom: string;
  prenom: string;
  email: string;
  telephone: string;
  typeContrat: string;
}): FormErrors {
  const errors: FormErrors = {};

  if (values.nom.trim() === "") {
    errors.nom = "Le nom est obligatoire.";
  }
  if (values.prenom.trim() === "") {
    errors.prenom = "Le prénom est obligatoire.";
  }

  const cleanEmail = values.email.trim();
  if (cleanEmail === "") {
    errors.email = "L'email est obligatoire.";
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    errors.email = "Veuillez saisir une adresse email valide.";
  }

  if (values.telephone.trim() === "") {
    errors.telephone = "Le numéro de téléphone est obligatoire.";
  }

  if (
    values.typeContrat !== "PERMANENT" &&
    values.typeContrat !== "TEMPORAIRE"
  ) {
    errors.typeContrat = "Le type de contrat est obligatoire.";
  }

  return errors;
}

function ParcoursChevronIcon() {
  return (
    <svg
      className="parcours-tree__chevron"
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
      <path d="M9 18l6-6-6-6" />
    </svg>
  );
}

export function ProfesseursPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "ROLE_ADMIN";
  const navigate = useNavigate();

  const { highlightedId, focusId, isFocused, clearHighlight } =
    useHighlightParam();

  const formId = useId();
  const nomInputId = useId();
  const prenomInputId = useId();
  const emailInputId = useId();
  const telephoneInputId = useId();
  const typeContratSelectId = useId();
  const filterContratId = useId();
  const assignSelectId = useId();

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedContrat, setSelectedContrat] = useState("");
  const debouncedQuery = useDebounce(searchQuery, 300);

  const { data, isLoading, error, refetch } = useApiResource((signal) =>
    profsApi.getAll(signal),
  );
  const modulesResource = useApiResource((signal) => moduleApi.getAll(signal));

  const allProfesseurs = data ?? EMPTY_PROFESSEURS;
  const allModules = modulesResource.data ?? EMPTY_MODULES;

  const modulesByProfesseurId = useMemo(() => {
    const map = new Map<number, Module[]>();
    for (const mod of allModules) {
      if (mod.professeurId == null) continue;
      const existing = map.get(mod.professeurId);
      if (existing) {
        existing.push(mod);
      } else {
        map.set(mod.professeurId, [mod]);
      }
    }
    return map;
  }, [allModules]);

  const filteredProfesseurs = useMemo(() => {
    const query = debouncedQuery.trim().toLowerCase();
    return allProfesseurs.filter((item) => {
      if (selectedContrat !== "" && item.typeContrat !== selectedContrat) {
        return false;
      }
      if (query === "") {
        return true;
      }
      return (
        item.nomComplet.toLowerCase().includes(query) ||
        item.nom.toLowerCase().includes(query) ||
        item.prenom.toLowerCase().includes(query) ||
        item.email.toLowerCase().includes(query) ||
        item.telephone.toLowerCase().includes(query)
      );
    });
  }, [allProfesseurs, debouncedQuery, selectedContrat]);

  const displayedProfesseurs = useMemo(
    () =>
      focusId !== null
        ? filteredProfesseurs.filter((item) => item.id === focusId)
        : filteredProfesseurs,
    [filteredProfesseurs, focusId],
  );

  const highlightMessage = useMemo(() => {
    if (highlightedId === null) {
      return undefined;
    }
    const highlightedProf = data?.find((item) => item.id === highlightedId);
    return highlightedProf?.nomComplet ?? undefined;
  }, [highlightedId, data]);

  const statsItems = useMemo<readonly StatCardItem[]>(() => {
    const permanentCount = filteredProfesseurs.filter(
      (item) => item.typeContrat === "PERMANENT",
    ).length;
    const temporaireCount = filteredProfesseurs.filter(
      (item) => item.typeContrat === "TEMPORAIRE",
    ).length;

    return [
      {
        id: "total-professeurs",
        label: "Total professeurs",
        value: filteredProfesseurs.length,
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
            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
        ),
      },
      {
        id: "professeurs-permanents",
        label: "Permanents",
        value: permanentCount,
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
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
            <path d="m9 11 3 3L22 4" />
          </svg>
        ),
      },
      {
        id: "professeurs-temporaires",
        label: "Temporaires",
        value: temporaireCount,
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
            <circle cx="12" cy="12" r="10" />
            <path d="M12 6v6l4 2" />
          </svg>
        ),
      },
    ];
  }, [filteredProfesseurs]);

  const filterSelects = useMemo<readonly FilterSelectConfig[]>(
    () => [
      {
        id: filterContratId,
        label: "Type de contrat",
        value: selectedContrat,
        onChange: setSelectedContrat,
        placeholder: "Tous les contrats",
        options: [
          { value: "PERMANENT", label: "Permanent à l'établissement" },
          { value: "TEMPORAIRE", label: "Temporaire" },
        ],
      },
    ],
    [filterContratId, selectedContrat],
  );

  // Create / Edit Modal state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Professeur | null>(null);
  const [nom, setNom] = useState("");
  const [prenom, setPrenom] = useState("");
  const [email, setEmail] = useState("");
  const [telephone, setTelephone] = useState("");
  const [typeContrat, setTypeContrat] = useState<TypeContrat | "">("");
  const [formErrors, setFormErrors] = useState<FormErrors>({});

  // Delete dialog state
  const [deletingItem, setDeletingItem] = useState<Professeur | null>(null);

  // Modules recap modal state
  const [recapProf, setRecapProf] = useState<Professeur | null>(null);

  // Parcours modal state
  const [parcoursProf, setParcoursProf] = useState<Professeur | null>(null);
  const [parcoursData, setParcoursData] = useState<ProfesseurParcours | null>(
    null,
  );
  const [parcoursLoading, setParcoursLoading] = useState(false);
  const [parcoursError, setParcoursError] = useState<ApiError | null>(null);
  const [parcoursReloadKey, setParcoursReloadKey] = useState(0);
  const [selectedAssignModuleId, setSelectedAssignModuleId] = useState("");

  useEffect(() => {
    if (parcoursProf === null) {
      return;
    }

    const controller = new AbortController();

    profsApi
      .getParcours(parcoursProf.id, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setParcoursData(result);
        setParcoursLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || axios.isCancel(err)) return;
        setParcoursError(toApiError(err));
        setParcoursLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [parcoursProf, parcoursReloadKey]);

  const saveMutation = useApiMutation<Professeur, ProfesseurMutationVariables>(
    (variables) =>
      variables.mode === "edit"
        ? profsApi.update(variables.id, variables.payload)
        : profsApi.create(variables.payload),
    {
      onSuccess: () => {
        setIsFormOpen(false);
        setEditingItem(null);
        setFormErrors({});
        refetch();
        modulesResource.refetch();
      },
    },
  );

  const deleteMutation = useApiMutation<void, number>(
    (id) => profsApi.remove(id),
    {
      onSuccess: () => {
        setDeletingItem(null);
        refetch();
        modulesResource.refetch();
      },
    },
  );

  const assignModuleMutation = useApiMutation<Affectation, AssignModuleRequest>(
    (payload) => profsApi.assignProfesseur(payload),
    {
      onSuccess: () => {
        setSelectedAssignModuleId("");
        if (parcoursProf !== null) {
          setParcoursLoading(true);
          setParcoursError(null);
          setParcoursReloadKey((prev) => prev + 1);
        }
        modulesResource.refetch();
      },
    },
  );
  const { resetError: resetAssignModuleError } = assignModuleMutation;

  const openParcoursModal = useCallback(
    (prof: Professeur) => {
      resetAssignModuleError();
      setSelectedAssignModuleId("");
      setParcoursProf(prof);
      setParcoursLoading(true);
      setParcoursError(null);
      setParcoursData(null);
      setParcoursReloadKey((prev) => prev + 1);
    },
    [resetAssignModuleError],
  );

  const closeParcoursModal = () => {
    setParcoursProf(null);
    setParcoursData(null);
    setParcoursError(null);
    setParcoursLoading(false);
    setSelectedAssignModuleId("");
    assignModuleMutation.resetError();
  };

  const retryParcours = () => {
    if (parcoursProf !== null) {
      setParcoursLoading(true);
      setParcoursError(null);
      setParcoursData(null);
      setParcoursReloadKey((prev) => prev + 1);
    }
  };

  const handleParcoursNavigate = (to: string) => {
    closeParcoursModal();
    navigate(to);
  };

  const handleAssignModuleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (
      !isAdmin ||
      parcoursProf === null ||
      selectedAssignModuleId === "" ||
      assignModuleMutation.isSubmitting
    ) {
      return;
    }
    void assignModuleMutation.mutate({
      professeurId: parcoursProf.id,
      moduleId: Number(selectedAssignModuleId),
    });
  };

  const assignedModuleIds = useMemo(() => {
    const ids = new Set<number>();
    if (parcoursData !== null) {
      for (const mod of parcoursData.modules) {
        ids.add(mod.id);
      }
    } else if (parcoursProf !== null) {
      const profMods = modulesByProfesseurId.get(parcoursProf.id);
      if (profMods) {
        for (const mod of profMods) {
          ids.add(mod.id);
        }
      }
    }
    return ids;
  }, [parcoursData, parcoursProf, modulesByProfesseurId]);

  const assignableModules = useMemo(
    () =>
      allModules
        .filter((mod) => !assignedModuleIds.has(mod.id))
        .sort((a, b) => a.nom.localeCompare(b.nom, "fr")),
    [allModules, assignedModuleIds],
  );

  const openCreateModal = () => {
    if (!isAdmin) return;
    saveMutation.resetError();
    setEditingItem(null);
    setNom("");
    setPrenom("");
    setEmail("");
    setTelephone("");
    setTypeContrat("");
    setFormErrors({});
    setIsFormOpen(true);
  };

  const openEditModal = (item: Professeur) => {
    if (!isAdmin) return;
    saveMutation.resetError();
    setEditingItem(item);
    setNom(item.nom);
    setPrenom(item.prenom);
    setEmail(item.email);
    setTelephone(item.telephone);
    setTypeContrat(item.typeContrat);
    setFormErrors({});
    setIsFormOpen(true);
  };

  const closeFormModal = () => {
    if (!saveMutation.isSubmitting) {
      setIsFormOpen(false);
      setEditingItem(null);
      setFormErrors({});
      saveMutation.resetError();
    }
  };

  const openDeleteDialog = (item: Professeur) => {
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
    if (!isAdmin || saveMutation.isSubmitting) return;

    const validationErrors = validateProfesseurForm({
      nom,
      prenom,
      email,
      telephone,
      typeContrat,
    });
    if (Object.keys(validationErrors).length > 0) {
      setFormErrors(validationErrors);
      return;
    }

    setFormErrors({});
    const payload: ProfesseurRequest = {
      nom: nom.trim(),
      prenom: prenom.trim(),
      email: email.trim(),
      telephone: telephone.trim(),
      typeContrat: typeContrat as TypeContrat,
    };

    if (editingItem !== null) {
      void saveMutation.mutate({
        mode: "edit",
        id: editingItem.id,
        payload,
      });
      return;
    }

    void saveMutation.mutate({
      mode: "create",
      payload,
    });
  };

  const handleConfirmDelete = () => {
    if (!isAdmin || deletingItem === null) return;
    void deleteMutation.mutate(deletingItem.id);
  };

  const handleResetFilters = () => {
    setSearchQuery("");
    setSelectedContrat("");
  };

  const handleRefresh = () => {
    refetch();
    modulesResource.refetch();
  };

  const columns = useMemo<readonly DataTableColumn<Professeur>[]>(
    () => [
      {
        key: "nomComplet",
        header: "Nom complet",
        render: (item) => (
          <button
            type="button"
            className="professeurs-name-btn"
            onClick={() => openParcoursModal(item)}
            title={`Voir le parcours d'enseignement de ${item.nomComplet}`}
          >
            {item.nomComplet}
          </button>
        ),
      },
      {
        key: "email",
        header: "Email",
        render: (item) => item.email,
      },
      {
        key: "telephone",
        header: "Téléphone",
        render: (item) => item.telephone,
      },
      {
        key: "typeContrat",
        header: "Contrat",
        render: (item) => <ContratBadge typeContrat={item.typeContrat} />,
      },
      {
        key: "modules",
        header: "Modules",
        render: (item) => {
          const count = modulesByProfesseurId.get(item.id)?.length ?? 0;
          return (
            <button
              type="button"
              className={`table-count-badge${count === 0 ? " table-count-badge--empty" : ""}`}
              onClick={() => setRecapProf(item)}
              aria-label={`Voir les modules de ${item.nomComplet} (${formatCountLabel(count, "module")})`}
            >
              {formatCountLabel(count, "module")}
            </button>
          );
        },
        align: "end",
      },
    ],
    [modulesByProfesseurId, openParcoursModal],
  );

  const parcoursTree = useMemo(
    () => (parcoursData !== null ? buildParcoursTree(parcoursData) : []),
    [parcoursData],
  );

  return (
    <section className="page-shell" aria-labelledby="professeurs-title">
      <PageHeader
        title="Professeurs"
        subtitle="Gestion du corps professoral, des contrats et de leur parcours d'enseignement."
        titleId="professeurs-title"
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

      {modulesResource.error !== null ? (
        <ErrorBanner
          error={modulesResource.error}
          onRetry={modulesResource.refetch}
        />
      ) : null}

      <StatsRow
        items={statsItems}
        isLoading={isLoading}
        ariaLabel="Statistiques des professeurs"
      />

      <div className="page-shell__card">
        <FilterBar
          searchValue={searchQuery}
          onSearchChange={setSearchQuery}
          searchLabel="Rechercher un professeur"
          searchPlaceholder="Nom, prénom, email ou téléphone…"
          selects={filterSelects}
          onReset={handleResetFilters}
          hasActiveFilters={searchQuery !== "" || selectedContrat !== ""}
          ariaLabel="Filtrer les professeurs"
        />

        <DataTable
          columns={columns}
          data={displayedProfesseurs}
          keyExtractor={(item) => item.id}
          isLoading={isLoading}
          emptyMessage="Aucun professeur trouvé."
          ariaLabel="Liste des professeurs"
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
                      aria-label={`Assigner un module à ${item.nomComplet}`}
                      title={`Assigner un module à ${item.nomComplet}`}
                      onClick={() => openParcoursModal(item)}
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
                        <path d="M12 2L2 7l10 5 10-5-10-5z" />
                        <path d="M2 17l10 5 10-5" />
                        <path d="M2 12l10 5 10-5" />
                      </svg>
                    </button>
                    <RowActionButtons
                      editLabel={`Modifier ${item.nomComplet}`}
                      deleteLabel={`Supprimer ${item.nomComplet}`}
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
            title={
              editingItem !== null
                ? "Modifier le professeur"
                : "Nouveau professeur"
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
            <form
              id={formId}
              className="crud-form"
              noValidate
              onSubmit={handleFormSubmit}
            >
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
                  className={`form-input${formErrors.nom ? " professeurs-input--invalid" : ""}`}
                  value={nom}
                  onChange={(e) => {
                    setNom(e.target.value);
                    if (formErrors.nom !== undefined) {
                      setFormErrors((prev) => ({ ...prev, nom: undefined }));
                    }
                  }}
                  aria-invalid={formErrors.nom !== undefined}
                  disabled={saveMutation.isSubmitting}
                />
                {formErrors.nom ? (
                  <span className="professeurs-field-error" role="alert">
                    {formErrors.nom}
                  </span>
                ) : null}
              </div>

              <div className="form-field">
                <label htmlFor={prenomInputId} className="form-label">
                  Prénom
                </label>
                <input
                  id={prenomInputId}
                  type="text"
                  className={`form-input${formErrors.prenom ? " professeurs-input--invalid" : ""}`}
                  value={prenom}
                  onChange={(e) => {
                    setPrenom(e.target.value);
                    if (formErrors.prenom !== undefined) {
                      setFormErrors((prev) => ({ ...prev, prenom: undefined }));
                    }
                  }}
                  aria-invalid={formErrors.prenom !== undefined}
                  disabled={saveMutation.isSubmitting}
                />
                {formErrors.prenom ? (
                  <span className="professeurs-field-error" role="alert">
                    {formErrors.prenom}
                  </span>
                ) : null}
              </div>

              <div className="form-field">
                <label htmlFor={emailInputId} className="form-label">
                  Email
                </label>
                <input
                  id={emailInputId}
                  type="email"
                  className={`form-input${formErrors.email ? " professeurs-input--invalid" : ""}`}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (formErrors.email !== undefined) {
                      setFormErrors((prev) => ({ ...prev, email: undefined }));
                    }
                  }}
                  aria-invalid={formErrors.email !== undefined}
                  disabled={saveMutation.isSubmitting}
                />
                {formErrors.email ? (
                  <span className="professeurs-field-error" role="alert">
                    {formErrors.email}
                  </span>
                ) : null}
              </div>

              <div className="form-field">
                <label htmlFor={telephoneInputId} className="form-label">
                  Téléphone
                </label>
                <input
                  id={telephoneInputId}
                  type="tel"
                  className={`form-input${formErrors.telephone ? " professeurs-input--invalid" : ""}`}
                  value={telephone}
                  onChange={(e) => {
                    setTelephone(e.target.value);
                    if (formErrors.telephone !== undefined) {
                      setFormErrors((prev) => ({
                        ...prev,
                        telephone: undefined,
                      }));
                    }
                  }}
                  aria-invalid={formErrors.telephone !== undefined}
                  disabled={saveMutation.isSubmitting}
                />
                {formErrors.telephone ? (
                  <span className="professeurs-field-error" role="alert">
                    {formErrors.telephone}
                  </span>
                ) : null}
              </div>

              <div className="form-field">
                <label htmlFor={typeContratSelectId} className="form-label">
                  Type de contrat
                </label>
                <select
                  id={typeContratSelectId}
                  className={`form-select${formErrors.typeContrat ? " professeurs-input--invalid" : ""}`}
                  value={typeContrat}
                  onChange={(e) => {
                    setTypeContrat(e.target.value as TypeContrat | "");
                    if (formErrors.typeContrat !== undefined) {
                      setFormErrors((prev) => ({
                        ...prev,
                        typeContrat: undefined,
                      }));
                    }
                  }}
                  aria-invalid={formErrors.typeContrat !== undefined}
                  disabled={saveMutation.isSubmitting}
                >
                  <option value="">Sélectionner un type de contrat…</option>
                  <option value="PERMANENT">Permanent à l&apos;établissement</option>
                  <option value="TEMPORAIRE">Temporaire</option>
                </select>
                {formErrors.typeContrat ? (
                  <span className="professeurs-field-error" role="alert">
                    {formErrors.typeContrat}
                  </span>
                ) : null}
              </div>
            </form>
          </Modal>

          <ConfirmDialog
            isOpen={deletingItem !== null}
            onClose={closeDeleteDialog}
            onConfirm={handleConfirmDelete}
            title="Supprimer le professeur"
            message={
              deletingItem !== null
                ? `Voulez-vous vraiment supprimer le professeur « ${deletingItem.nomComplet} » ?`
                : ""
            }
            isSubmitting={deleteMutation.isSubmitting}
            error={deleteMutation.error}
          />
        </>
      ) : null}

      <Modal
        isOpen={parcoursProf !== null}
        onClose={closeParcoursModal}
        title={
          parcoursProf !== null
            ? `Parcours d'enseignement — ${parcoursProf.nomComplet}`
            : "Parcours d'enseignement"
        }
        size="lg"
      >
        {parcoursProf !== null ? (
          <div className="parcours-modal">
            <div className="parcours-modal__summary">
              <div className="parcours-modal__summary-info">
                <strong className="parcours-modal__prof-name">
                  {parcoursData?.professeurNomComplet ?? parcoursProf.nomComplet}
                </strong>
                <span className="parcours-modal__prof-meta">
                  {parcoursProf.email} · {parcoursProf.telephone}
                </span>
              </div>
              <ContratBadge
                typeContrat={
                  parcoursData?.typeContrat ?? parcoursProf.typeContrat
                }
              />
            </div>

            {isAdmin ? (
              <form
                className="parcours-assign"
                onSubmit={handleAssignModuleSubmit}
              >
                <label htmlFor={assignSelectId} className="form-label">
                  Assigner un module
                </label>
                {assignModuleMutation.error !== null ? (
                  <ErrorBanner error={assignModuleMutation.error} />
                ) : null}
                <div className="parcours-assign__controls">
                  <select
                    id={assignSelectId}
                    className="form-select"
                    value={selectedAssignModuleId}
                    onChange={(e) => setSelectedAssignModuleId(e.target.value)}
                    disabled={
                      assignModuleMutation.isSubmitting ||
                      modulesResource.isLoading ||
                      assignableModules.length === 0
                    }
                  >
                    <option value="">
                      {assignableModules.length === 0
                        ? "Tous les modules sont déjà assignés à ce professeur"
                        : "Sélectionner un module…"}
                    </option>
                    {assignableModules.map((mod) => (
                      <option key={mod.id} value={String(mod.id)}>
                        {mod.nom}
                        {mod.semestreNom ? ` (${mod.semestreNom})` : ""}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="page-shell__action-btn page-shell__action-btn--primary"
                    disabled={
                      assignModuleMutation.isSubmitting ||
                      selectedAssignModuleId === ""
                    }
                  >
                    {assignModuleMutation.isSubmitting
                      ? "Assignation…"
                      : "Assigner"}
                  </button>
                </div>
              </form>
            ) : null}

            {parcoursError !== null && parcoursData !== null ? (
              <ErrorBanner error={parcoursError} onRetry={retryParcours} />
            ) : null}

            {parcoursLoading && parcoursData === null ? (
              <div className="parcours-modal__status" role="status">
                Chargement du parcours d&apos;enseignement…
              </div>
            ) : parcoursError !== null && parcoursData === null ? (
              <ErrorBanner error={parcoursError} onRetry={retryParcours} />
            ) : parcoursData !== null && parcoursData.modules.length === 0 ? (
              <div className="parcours-modal__empty" role="status">
                Ce professeur n&apos;est encore assigné à aucun module.
              </div>
            ) : parcoursData !== null ? (
              <ul className="parcours-tree" aria-label="Arborescence du parcours">
                {parcoursTree.map(({ accreditation, filieres }) => (
                  <li
                    key={accreditation.id}
                    className="parcours-tree__accreditation"
                  >
                    <div className="parcours-tree__acc-header">
                      <button
                        type="button"
                        className="parcours-tree__node-btn"
                        onClick={() =>
                          handleParcoursNavigate(
                            `/accreditations?focusId=${accreditation.id}`,
                          )
                        }
                        aria-label={`Ouvrir l'accréditation ${accreditation.nom}`}
                      >
                        <span className="parcours-tree__tag">Accréditation</span>
                        <strong>{accreditation.nom}</strong>
                        <ParcoursChevronIcon />
                      </button>
                      {accreditation.dateDebut || accreditation.dateFin ? (
                        <span className="parcours-tree__dates">
                          {formatDateDDMMYYYY(accreditation.dateDebut)} →{" "}
                          {formatDateDDMMYYYY(accreditation.dateFin)}
                        </span>
                      ) : null}
                    </div>
                    {accreditation.description ? (
                      <p className="parcours-tree__acc-desc">
                        {accreditation.description}
                      </p>
                    ) : null}

                    {filieres.length > 0 ? (
                      <ul className="parcours-tree__children">
                        {filieres.map(({ filiere, semestres }) => (
                          <li key={filiere.id} className="parcours-tree__filiere">
                            <button
                              type="button"
                              className="parcours-tree__node-btn"
                              onClick={() =>
                                handleParcoursNavigate(
                                  `/filieres?focusId=${filiere.id}`,
                                )
                              }
                              aria-label={`Ouvrir la filière ${filiere.nom}`}
                            >
                              <span className="parcours-tree__tag">Filière</span>
                              <strong>{filiere.nom}</strong>
                              <ParcoursChevronIcon />
                            </button>

                            {semestres.length > 0 ? (
                              <ul className="parcours-tree__children">
                                {semestres.map(({ semestre, modules }) => (
                                  <li
                                    key={semestre.id}
                                    className="parcours-tree__semestre"
                                  >
                                    <button
                                      type="button"
                                      className="parcours-tree__node-btn"
                                      onClick={() =>
                                        handleParcoursNavigate(
                                          `/semestres?focusId=${semestre.id}`,
                                        )
                                      }
                                      aria-label={`Ouvrir le semestre ${semestre.nom}`}
                                    >
                                      <span className="parcours-tree__tag">
                                        Semestre
                                      </span>
                                      <span>{semestre.nom}</span>
                                      <ParcoursChevronIcon />
                                    </button>

                                    {modules.length > 0 ? (
                                      <ul className="parcours-tree__modules">
                                        {modules.map((mod) => (
                                          <li
                                            key={mod.id}
                                            className="parcours-tree__module parcours-tree__module--clickable"
                                          >
                                            <button
                                              type="button"
                                              className="parcours-tree__module-btn"
                                              onClick={() =>
                                                handleParcoursNavigate(
                                                  `/modules?focusId=${mod.id}`,
                                                )
                                              }
                                              aria-label={`Ouvrir le module ${mod.nom}`}
                                            >
                                              <span className="parcours-tree__module-name">
                                                {mod.nom}
                                              </span>
                                              <div className="parcours-tree__module-meta">
                                                <span className="parcours-tree__pill">
                                                  Coeff. {mod.coefficient}
                                                </span>
                                                {mod.anneeAcademique ? (
                                                  <span className="parcours-tree__pill">
                                                    {mod.anneeAcademique}
                                                  </span>
                                                ) : null}
                                                {mod.typeCours ? (
                                                  <span className="parcours-tree__pill parcours-tree__pill--accent">
                                                    {mod.typeCours}
                                                  </span>
                                                ) : null}
                                                <ParcoursChevronIcon />
                                              </div>
                                            </button>
                                          </li>
                                        ))}
                                      </ul>
                                    ) : null}
                                  </li>
                                ))}
                              </ul>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </Modal>

      <EntityRecapModal
        isOpen={recapProf !== null}
        onClose={() => setRecapProf(null)}
        kind="modules"
        title={
          recapProf !== null ? `Modules — ${recapProf.nomComplet}` : "Modules"
        }
        context={
          recapProf !== null
            ? {
                title: recapProf.nomComplet,
                subtitle: `${recapProf.email} · ${recapProf.telephone}`,
                typeContrat: recapProf.typeContrat,
              }
            : undefined
        }
        items={
          recapProf !== null
            ? (modulesByProfesseurId.get(recapProf.id) ?? EMPTY_MODULES)
            : EMPTY_MODULES
        }
        showSemestre
        showFiliere
        showProfesseur={false}
        emptyMessage="Aucun module assigné à ce professeur."
      />
    </section>
  );
}
