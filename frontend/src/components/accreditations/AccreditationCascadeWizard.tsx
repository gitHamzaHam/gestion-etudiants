import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import axios from "axios";
import {
  checkAccreditationNameExists,
  createAccreditationCascade,
} from "../../api/ecoleApi";
import { profsApi } from "../../api/profsApi";
import { useApiMutation } from "../../hooks/useApiMutation";
import type {
  AccreditationCascadeRequest,
  AccreditationCascadeResponse,
} from "../../types/ecole";
import type { Professeur } from "../../types/professeur";
import { formatDateDDMMYYYY } from "../../utils/dateFormat";
import { ContratBadge } from "../ui/ContratBadge";
import { ErrorBanner } from "../ui/ErrorBanner";
import { Modal } from "../ui/Modal";
import "./AccreditationCascadeWizard.css";

interface AccreditationCascadeWizardProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (created: AccreditationCascadeResponse) => void;
}

type WizardStep = 1 | 2 | 3 | 4;

interface ModuleDraft {
  clientId: string;
  nom: string;
  coefficient: string;
  professeurId: string;
}

interface SemestreDraft {
  clientId: string;
  nom: string;
  modules: ModuleDraft[];
}

interface FiliereDraft {
  clientId: string;
  nom: string;
  semestres: SemestreDraft[];
}

interface CascadeDraft {
  nom: string;
  description: string;
  dateDebut: string;
  dateFin: string;
  filieres: FiliereDraft[];
}

interface StepErrors {
  nom?: string;
  description?: string;
  dateDebut?: string;
  dateFin?: string;
  filieres?: string;
  filiereNames: Record<string, string>;
  filiereSemestres: Record<string, string>;
  semestreNames: Record<string, string>;
  semestreModules: Record<string, string>;
  moduleNames: Record<string, string>;
  moduleCoefficients: Record<string, string>;
}

const WIZARD_STEPS: readonly { step: WizardStep; label: string }[] = [
  { step: 1, label: "Accréditation" },
  { step: 2, label: "Filières" },
  { step: 3, label: "Semestres" },
  { step: 4, label: "Modules & Récap" },
];

let nextClientId = 0;

function createClientId(prefix: string): string {
  nextClientId += 1;
  return `${prefix}-${nextClientId}`;
}

function createEmptyModule(): ModuleDraft {
  return {
    clientId: createClientId("mod"),
    nom: "",
    coefficient: "1",
    professeurId: "",
  };
}

function createEmptySemestre(nom = ""): SemestreDraft {
  return {
    clientId: createClientId("sem"),
    nom,
    modules: [],
  };
}

function createEmptyFiliere(): FiliereDraft {
  return {
    clientId: createClientId("fil"),
    nom: "",
    semestres: [],
  };
}

function createInitialDraft(): CascadeDraft {
  return {
    nom: "",
    description: "",
    dateDebut: "",
    dateFin: "",
    filieres: [createEmptyFiliere()],
  };
}

function createEmptyErrors(): StepErrors {
  return {
    filiereNames: {},
    filiereSemestres: {},
    semestreNames: {},
    semestreModules: {},
    moduleNames: {},
    moduleCoefficients: {},
  };
}

function normalizeName(value: string): string {
  return value.trim().toLocaleLowerCase("fr");
}

function findDuplicateIds<T extends { clientId: string; nom: string }>(
  items: readonly T[],
): Set<string> {
  const seen = new Map<string, string>();
  const duplicates = new Set<string>();

  for (const item of items) {
    const normalized = normalizeName(item.nom);
    if (normalized === "") {
      continue;
    }
    const firstId = seen.get(normalized);
    if (firstId !== undefined) {
      duplicates.add(firstId);
      duplicates.add(item.clientId);
    } else {
      seen.set(normalized, item.clientId);
    }
  }

  return duplicates;
}

function computeStepValidation(
  targetStep: WizardStep,
  currentDraft: CascadeDraft,
): { errors: StepErrors; messages: string[] } {
  const errors = createEmptyErrors();
  const messages: string[] = [];

  if (targetStep === 1) {
    if (currentDraft.nom.trim() === "") {
      const msg = "Le nom de l'accréditation est obligatoire.";
      errors.nom = msg;
      messages.push(msg);
    }
    if (currentDraft.description.trim() === "") {
      const msg = "La description de l'accréditation est obligatoire.";
      errors.description = msg;
      messages.push(msg);
    }
    if (currentDraft.dateDebut === "" || currentDraft.dateFin === "") {
      if (currentDraft.dateDebut === "") {
        errors.dateDebut = "La date de début est obligatoire.";
      }
      if (currentDraft.dateFin === "") {
        errors.dateFin = "La date de fin est obligatoire.";
      }
      messages.push("Les dates de début et de fin sont obligatoires.");
    } else {
      const startDate = new Date(currentDraft.dateDebut);
      const endDate = new Date(currentDraft.dateFin);
      if (
        Number.isNaN(startDate.getTime()) ||
        Number.isNaN(endDate.getTime()) ||
        !(endDate > startDate)
      ) {
        const msg = "La date de fin doit être postérieure à la date de début.";
        errors.dateFin = msg;
        messages.push(msg);
      }
    }
    return { errors, messages };
  }

  if (targetStep === 2) {
    if (currentDraft.filieres.length === 0) {
      const msg = "Ajoutez au moins une filière pour continuer.";
      errors.filieres = msg;
      messages.push(msg);
      return { errors, messages };
    }

    const duplicateIds = findDuplicateIds(currentDraft.filieres);
    const reportedDuplicates = new Set<string>();
    currentDraft.filieres.forEach((filiere, index) => {
      const trimmed = filiere.nom.trim();
      if (trimmed === "") {
        errors.filiereNames[filiere.clientId] =
          "Le nom de la filière est obligatoire.";
        messages.push(`Le nom de la filière ${index + 1} est obligatoire.`);
      } else if (duplicateIds.has(filiere.clientId)) {
        const msg = `La filière '${trimmed}' est en doublon.`;
        errors.filiereNames[filiere.clientId] = msg;
        const normalized = normalizeName(trimmed);
        if (!reportedDuplicates.has(normalized)) {
          reportedDuplicates.add(normalized);
          messages.push(msg);
        }
      }
    });
    return { errors, messages };
  }

  if (targetStep === 3) {
    currentDraft.filieres.forEach((filiere, filiereIndex) => {
      const filiereLabel =
        filiere.nom.trim() || `Filière ${filiereIndex + 1}`;
      if (filiere.semestres.length === 0) {
        const msg = `La filière '${filiereLabel}' doit contenir au moins un semestre.`;
        errors.filiereSemestres[filiere.clientId] = msg;
        messages.push(msg);
        return;
      }

      const duplicateIds = findDuplicateIds(filiere.semestres);
      const reportedDuplicates = new Set<string>();
      filiere.semestres.forEach((semestre, semIndex) => {
        const trimmed = semestre.nom.trim();
        if (trimmed === "") {
          errors.semestreNames[semestre.clientId] =
            "Le nom du semestre est obligatoire.";
          messages.push(
            `Le nom du semestre ${semIndex + 1} de la filière '${filiereLabel}' est obligatoire.`,
          );
        } else if (duplicateIds.has(semestre.clientId)) {
          const msg = `Le semestre '${trimmed}' est en doublon dans la filière '${filiereLabel}'.`;
          errors.semestreNames[semestre.clientId] = msg;
          const normalized = normalizeName(trimmed);
          if (!reportedDuplicates.has(normalized)) {
            reportedDuplicates.add(normalized);
            messages.push(msg);
          }
        }
      });
    });
    return { errors, messages };
  }

  currentDraft.filieres.forEach((filiere, filiereIndex) => {
    const filiereLabel = filiere.nom.trim() || `Filière ${filiereIndex + 1}`;
    if (filiere.semestres.length === 0) {
      const msg = `La filière '${filiereLabel}' doit contenir au moins un semestre.`;
      errors.filiereSemestres[filiere.clientId] = msg;
      messages.push(msg);
      return;
    }

    filiere.semestres.forEach((semestre, semIndex) => {
      const semestreLabel =
        semestre.nom.trim() || `Semestre ${semIndex + 1}`;
      if (semestre.modules.length === 0) {
        const msg = `Le semestre '${semestreLabel}' de la filière '${filiereLabel}' doit contenir au moins un module.`;
        errors.semestreModules[semestre.clientId] = msg;
        messages.push(msg);
        return;
      }

      const duplicateIds = findDuplicateIds(semestre.modules);
      const reportedDuplicates = new Set<string>();
      semestre.modules.forEach((mod, modIndex) => {
        const modTrimmed = mod.nom.trim();
        const modLabel = modTrimmed || `Module ${modIndex + 1}`;
        if (modTrimmed === "") {
          errors.moduleNames[mod.clientId] =
            "Le nom du module est obligatoire.";
          messages.push(
            `Le nom du module ${modIndex + 1} dans le semestre '${semestreLabel}' de la filière '${filiereLabel}' est obligatoire.`,
          );
        } else if (duplicateIds.has(mod.clientId)) {
          const msg = `Le module '${modTrimmed}' est en doublon dans le semestre '${semestreLabel}' de la filière '${filiereLabel}'.`;
          errors.moduleNames[mod.clientId] = msg;
          const normalized = normalizeName(modTrimmed);
          if (!reportedDuplicates.has(normalized)) {
            reportedDuplicates.add(normalized);
            messages.push(msg);
          }
        }

        const coeffText = mod.coefficient.trim();
        const parsedCoeff = /^\d+$/.test(coeffText)
          ? Number.parseInt(coeffText, 10)
          : Number.NaN;
        if (
          !Number.isInteger(parsedCoeff) ||
          parsedCoeff <= 0 ||
          parsedCoeff > 8
        ) {
          const coeffMsg = `Le coefficient du module '${modLabel}' doit être compris entre 1 et 8.`;
          errors.moduleCoefficients[mod.clientId] = coeffMsg;
          messages.push(coeffMsg);
        }
      });
    });
  });

  return { errors, messages };
}

function buildPayload(draft: CascadeDraft): AccreditationCascadeRequest {
  return {
    nom: draft.nom.trim(),
    description: draft.description.trim(),
    dateDebut: draft.dateDebut,
    dateFin: draft.dateFin,
    filieres: draft.filieres.map((filiere) => ({
      nom: filiere.nom.trim(),
      semestres: filiere.semestres.map((semestre) => ({
        nom: semestre.nom.trim(),
        modules: semestre.modules.map((mod) => ({
          nom: mod.nom.trim(),
          coefficient: Number.parseInt(mod.coefficient.trim(), 10),
          professeurId: mod.professeurId ? Number(mod.professeurId) : null,
        })),
      })),
    })),
  };
}

export function AccreditationCascadeWizard({
  isOpen,
  onClose,
  onCreated,
}: AccreditationCascadeWizardProps) {
  const formId = useId();
  const nomInputId = useId();
  const descriptionInputId = useId();
  const dateDebutInputId = useId();
  const dateFinInputId = useId();

  const [step, setStep] = useState<WizardStep>(1);
  const [draft, setDraft] = useState<CascadeDraft>(() => createInitialDraft());
  const [errors, setErrors] = useState<StepErrors>(() => createEmptyErrors());
  const [stepErrorMessages, setStepErrorMessages] = useState<string[]>([]);
  const [isCheckingName, setIsCheckingName] = useState(false);
  const [professeurs, setProfesseurs] = useState<Professeur[]>([]);
  const [professeursLoading, setProfesseursLoading] = useState(false);

  const isValidatingRef = useRef(false);
  const isMountedRef = useRef(true);
  const hasLoadedProfsRef = useRef(false);
  const errorBannerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!isOpen || hasLoadedProfsRef.current) {
      return;
    }

    const controller = new AbortController();
    setProfesseursLoading(true);

    profsApi
      .getAll(controller.signal)
      .then((list) => {
        if (controller.signal.aborted) return;
        hasLoadedProfsRef.current = true;
        setProfesseurs(list);
        setProfesseursLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || axios.isCancel(err)) return;
        setProfesseursLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [isOpen]);

  const professeurById = useMemo(() => {
    const map = new Map<number, Professeur>();
    for (const prof of professeurs) {
      map.set(prof.id, prof);
    }
    return map;
  }, [professeurs]);

  useEffect(() => {
    if (stepErrorMessages.length > 0) {
      errorBannerRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }
  }, [stepErrorMessages]);

  const mutation = useApiMutation<
    AccreditationCascadeResponse,
    AccreditationCascadeRequest
  >(createAccreditationCascade, {
    onSuccess: (created) => {
      setStep(1);
      setDraft(createInitialDraft());
      setErrors(createEmptyErrors());
      setStepErrorMessages([]);
      setIsCheckingName(false);
      mutation.resetError();
      onClose();
      onCreated(created);
    },
  });

  const isBusy = isCheckingName || mutation.isSubmitting;

  const clearStepErrorBanner = () => {
    setStepErrorMessages((prev) => (prev.length > 0 ? [] : prev));
  };

  const resetWizardState = () => {
    setStep(1);
    setDraft(createInitialDraft());
    setErrors(createEmptyErrors());
    setStepErrorMessages([]);
    setIsCheckingName(false);
    mutation.resetError();
  };

  const handleClose = () => {
    if (isBusy) {
      return;
    }
    resetWizardState();
    onClose();
  };

  const totalStats = useMemo(() => {
    let semestres = 0;
    let modules = 0;
    for (const filiere of draft.filieres) {
      semestres += filiere.semestres.length;
      for (const semestre of filiere.semestres) {
        modules += semestre.modules.length;
      }
    }
    return {
      filieres: draft.filieres.length,
      semestres,
      modules,
    };
  }, [draft.filieres]);

  const goToStep = (targetStep: WizardStep) => {
    if (isBusy || isValidatingRef.current || targetStep >= step) {
      return;
    }
    setErrors(createEmptyErrors());
    setStepErrorMessages([]);
    setStep(targetStep);
  };

  const handlePrevious = () => {
    if (isBusy || isValidatingRef.current || step === 1) {
      return;
    }
    setErrors(createEmptyErrors());
    setStepErrorMessages([]);
    setStep((prev) => (prev - 1) as WizardStep);
  };

  const validateStep = async (targetStep: WizardStep): Promise<string[]> => {
    const { errors: nextErrors, messages } = computeStepValidation(
      targetStep,
      draft,
    );

    if (targetStep === 1 && messages.length === 0) {
      const trimmedNom = draft.nom.trim();
      setIsCheckingName(true);
      try {
        const exists = await checkAccreditationNameExists(trimmedNom);
        if (exists) {
          const duplicateMsg = `Une accréditation avec le nom '${trimmedNom}' existe déjà.`;
          nextErrors.nom = duplicateMsg;
          messages.push(duplicateMsg);
        }
      } catch {
        messages.push(
          "Impossible de vérifier la disponibilité du nom auprès du serveur.",
        );
      } finally {
        if (isMountedRef.current) {
          setIsCheckingName(false);
        }
      }
    }

    if (isMountedRef.current) {
      setErrors(nextErrors);
    }
    return messages;
  };

  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isBusy || isValidatingRef.current) {
      return;
    }

    isValidatingRef.current = true;
    void (async () => {
      try {
        const causes = await validateStep(step);
        if (!isMountedRef.current) {
          return;
        }
        if (causes.length > 0) {
          setStepErrorMessages(causes);
          return;
        }

        if (step < 4) {
          setErrors(createEmptyErrors());
          setStepErrorMessages([]);
          setStep((prev) => (prev + 1) as WizardStep);
          return;
        }

        for (const priorStep of [1, 2, 3] as const) {
          const priorCauses = await validateStep(priorStep);
          if (!isMountedRef.current) {
            return;
          }
          if (priorCauses.length > 0) {
            setStepErrorMessages(priorCauses);
            setStep(priorStep);
            return;
          }
        }

        setErrors(createEmptyErrors());
        setStepErrorMessages([]);
        void mutation.mutate(buildPayload(draft));
      } finally {
        isValidatingRef.current = false;
      }
    })();
  };

  const handleAddFiliere = () => {
    setDraft((prev) => ({
      ...prev,
      filieres: [...prev.filieres, createEmptyFiliere()],
    }));
    clearStepErrorBanner();
    setErrors((prev) => ({ ...prev, filieres: undefined }));
  };

  const handleUpdateFiliereNom = (filiereClientId: string, value: string) => {
    setDraft((prev) => ({
      ...prev,
      filieres: prev.filieres.map((filiere) =>
        filiere.clientId === filiereClientId
          ? { ...filiere, nom: value }
          : filiere,
      ),
    }));
    clearStepErrorBanner();
    if (errors.filiereNames[filiereClientId] !== undefined) {
      setErrors((prev) => {
        const nextNames = { ...prev.filiereNames };
        delete nextNames[filiereClientId];
        return { ...prev, filiereNames: nextNames };
      });
    }
  };

  const handleRemoveFiliere = (filiereClientId: string) => {
    setDraft((prev) => ({
      ...prev,
      filieres: prev.filieres.filter(
        (filiere) => filiere.clientId !== filiereClientId,
      ),
    }));
    clearStepErrorBanner();
    setErrors((prev) => {
      const nextNames = { ...prev.filiereNames };
      const nextSemestres = { ...prev.filiereSemestres };
      delete nextNames[filiereClientId];
      delete nextSemestres[filiereClientId];
      return {
        ...prev,
        filiereNames: nextNames,
        filiereSemestres: nextSemestres,
      };
    });
  };

  const handleAddSemestre = (filiereClientId: string) => {
    setDraft((prev) => ({
      ...prev,
      filieres: prev.filieres.map((filiere) =>
        filiere.clientId === filiereClientId
          ? {
              ...filiere,
              semestres: [...filiere.semestres, createEmptySemestre()],
            }
          : filiere,
      ),
    }));
    clearStepErrorBanner();
    if (errors.filiereSemestres[filiereClientId] !== undefined) {
      setErrors((prev) => {
        const nextSemestres = { ...prev.filiereSemestres };
        delete nextSemestres[filiereClientId];
        return { ...prev, filiereSemestres: nextSemestres };
      });
    }
  };

  const handleGenerateSemestres = (
    filiereClientId: string,
    maxNumber: 4 | 6,
  ) => {
    setDraft((prev) => ({
      ...prev,
      filieres: prev.filieres.map((filiere) => {
        if (filiere.clientId !== filiereClientId) {
          return filiere;
        }
        const existingNames = new Set(
          filiere.semestres.map((s) => normalizeName(s.nom)),
        );
        const generated: SemestreDraft[] = [];
        for (let i = 1; i <= maxNumber; i += 1) {
          const nom = `S${i}`;
          if (!existingNames.has(normalizeName(nom))) {
            generated.push(createEmptySemestre(nom));
            existingNames.add(normalizeName(nom));
          }
        }
        if (generated.length === 0) {
          return filiere;
        }
        return {
          ...filiere,
          semestres: [...filiere.semestres, ...generated],
        };
      }),
    }));
    clearStepErrorBanner();
    if (errors.filiereSemestres[filiereClientId] !== undefined) {
      setErrors((prev) => {
        const nextSemestres = { ...prev.filiereSemestres };
        delete nextSemestres[filiereClientId];
        return { ...prev, filiereSemestres: nextSemestres };
      });
    }
  };

  const handleUpdateSemestreNom = (
    filiereClientId: string,
    semestreClientId: string,
    value: string,
  ) => {
    setDraft((prev) => ({
      ...prev,
      filieres: prev.filieres.map((filiere) =>
        filiere.clientId === filiereClientId
          ? {
              ...filiere,
              semestres: filiere.semestres.map((semestre) =>
                semestre.clientId === semestreClientId
                  ? { ...semestre, nom: value }
                  : semestre,
              ),
            }
          : filiere,
      ),
    }));
    clearStepErrorBanner();
    if (errors.semestreNames[semestreClientId] !== undefined) {
      setErrors((prev) => {
        const nextNames = { ...prev.semestreNames };
        delete nextNames[semestreClientId];
        return { ...prev, semestreNames: nextNames };
      });
    }
  };

  const handleRemoveSemestre = (
    filiereClientId: string,
    semestreClientId: string,
  ) => {
    setDraft((prev) => ({
      ...prev,
      filieres: prev.filieres.map((filiere) =>
        filiere.clientId === filiereClientId
          ? {
              ...filiere,
              semestres: filiere.semestres.filter(
                (semestre) => semestre.clientId !== semestreClientId,
              ),
            }
          : filiere,
      ),
    }));
    clearStepErrorBanner();
    setErrors((prev) => {
      const nextNames = { ...prev.semestreNames };
      const nextModules = { ...prev.semestreModules };
      delete nextNames[semestreClientId];
      delete nextModules[semestreClientId];
      return {
        ...prev,
        semestreNames: nextNames,
        semestreModules: nextModules,
      };
    });
  };

  const handleAddModule = (
    filiereClientId: string,
    semestreClientId: string,
  ) => {
    setDraft((prev) => ({
      ...prev,
      filieres: prev.filieres.map((filiere) =>
        filiere.clientId === filiereClientId
          ? {
              ...filiere,
              semestres: filiere.semestres.map((semestre) =>
                semestre.clientId === semestreClientId
                  ? {
                      ...semestre,
                      modules: [...semestre.modules, createEmptyModule()],
                    }
                  : semestre,
              ),
            }
          : filiere,
      ),
    }));
    clearStepErrorBanner();
    if (errors.semestreModules[semestreClientId] !== undefined) {
      setErrors((prev) => {
        const nextModules = { ...prev.semestreModules };
        delete nextModules[semestreClientId];
        return { ...prev, semestreModules: nextModules };
      });
    }
  };

  const handleUpdateModule = (
    filiereClientId: string,
    semestreClientId: string,
    moduleClientId: string,
    patch: Partial<Pick<ModuleDraft, "nom" | "coefficient" | "professeurId">>,
  ) => {
    setDraft((prev) => ({
      ...prev,
      filieres: prev.filieres.map((filiere) =>
        filiere.clientId === filiereClientId
          ? {
              ...filiere,
              semestres: filiere.semestres.map((semestre) =>
                semestre.clientId === semestreClientId
                  ? {
                      ...semestre,
                      modules: semestre.modules.map((mod) =>
                        mod.clientId === moduleClientId
                          ? { ...mod, ...patch }
                          : mod,
                      ),
                    }
                  : semestre,
              ),
            }
          : filiere,
      ),
    }));
    clearStepErrorBanner();
    setErrors((prev) => {
      const nextNames = { ...prev.moduleNames };
      const nextCoeffs = { ...prev.moduleCoefficients };
      if (patch.nom !== undefined) {
        delete nextNames[moduleClientId];
      }
      if (patch.coefficient !== undefined) {
        delete nextCoeffs[moduleClientId];
      }
      return {
        ...prev,
        moduleNames: nextNames,
        moduleCoefficients: nextCoeffs,
      };
    });
  };

  const handleRemoveModule = (
    filiereClientId: string,
    semestreClientId: string,
    moduleClientId: string,
  ) => {
    setDraft((prev) => ({
      ...prev,
      filieres: prev.filieres.map((filiere) =>
        filiere.clientId === filiereClientId
          ? {
              ...filiere,
              semestres: filiere.semestres.map((semestre) =>
                semestre.clientId === semestreClientId
                  ? {
                      ...semestre,
                      modules: semestre.modules.filter(
                        (mod) => mod.clientId !== moduleClientId,
                      ),
                    }
                  : semestre,
              ),
            }
          : filiere,
      ),
    }));
    clearStepErrorBanner();
    setErrors((prev) => {
      const nextNames = { ...prev.moduleNames };
      const nextCoeffs = { ...prev.moduleCoefficients };
      delete nextNames[moduleClientId];
      delete nextCoeffs[moduleClientId];
      return {
        ...prev,
        moduleNames: nextNames,
        moduleCoefficients: nextCoeffs,
      };
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Nouveau parcours complet"
      size="xl"
      closeOnBackdropClick={false}
      footer={
        <div className="cascade-wizard__footer-group">
          <button
            type="button"
            className="page-shell__action-btn"
            onClick={handleClose}
            disabled={isBusy}
          >
            Annuler
          </button>
          <div className="cascade-wizard__footer-actions">
            {step > 1 ? (
              <button
                type="button"
                className="page-shell__action-btn"
                onClick={handlePrevious}
                disabled={isBusy}
              >
                Précédent
              </button>
            ) : null}
            <button
              type="submit"
              form={formId}
              className="page-shell__action-btn page-shell__action-btn--primary"
              disabled={isBusy}
            >
              {isCheckingName
                ? "Vérification..."
                : step < 4
                  ? "Suivant"
                  : mutation.isSubmitting
                    ? "Création en cours..."
                    : "Créer l'accréditation"}
            </button>
          </div>
        </div>
      }
    >
      <div className="cascade-wizard">
        <nav
          className="cascade-wizard__stepper"
          aria-label="Étapes de création"
        >
          <ol className="cascade-wizard__steps">
            {WIZARD_STEPS.map(({ step: stepNumber, label }) => {
              const isActive = step === stepNumber;
              const isCompleted = stepNumber < step;
              const isUpcoming = stepNumber > step;
              const itemClasses = [
                "cascade-wizard__step",
                isActive ? "cascade-wizard__step--active" : "",
                isCompleted ? "cascade-wizard__step--completed" : "",
                isUpcoming ? "cascade-wizard__step--upcoming" : "",
              ]
                .filter(Boolean)
                .join(" ");

              const content = (
                <>
                  <span className="cascade-wizard__step-badge" aria-hidden="true">
                    {isCompleted ? "✓" : stepNumber}
                  </span>
                  <span className="cascade-wizard__step-text">
                    <span className="cascade-wizard__step-kicker">
                      Étape {stepNumber}
                    </span>
                    <span className="cascade-wizard__step-label">{label}</span>
                  </span>
                </>
              );

              return (
                <li
                  key={stepNumber}
                  className={itemClasses}
                  aria-current={isActive ? "step" : undefined}
                >
                  {isCompleted ? (
                    <button
                      type="button"
                      className="cascade-wizard__step-inner"
                      onClick={() => goToStep(stepNumber)}
                      disabled={isBusy}
                    >
                      {content}
                    </button>
                  ) : isUpcoming ? (
                    <button
                      type="button"
                      className="cascade-wizard__step-inner"
                      disabled
                      aria-disabled="true"
                    >
                      {content}
                    </button>
                  ) : (
                    <div className="cascade-wizard__step-inner">{content}</div>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>

        {mutation.error !== null ? <ErrorBanner error={mutation.error} /> : null}

        <form
          id={formId}
          className="cascade-wizard__form"
          noValidate
          onSubmit={handleFormSubmit}
        >
          {stepErrorMessages.length > 0 ? (
            <div
              ref={errorBannerRef}
              className="cascade-wizard__error-banner"
              role="alert"
              aria-live="assertive"
            >
              <p className="cascade-wizard__error-banner-title">
                Veuillez corriger les erreurs suivantes avant de continuer :
              </p>
              <ul className="cascade-wizard__error-banner-list">
                {stepErrorMessages.map((msg, idx) => (
                  <li key={`${idx}-${msg}`}>{msg}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {step === 1 ? (
            <>
              <div className="cascade-wizard__section-header">
                <div>
                  <h3 className="cascade-wizard__section-title">
                    Informations de l&apos;accréditation
                  </h3>
                  <p className="cascade-wizard__section-subtitle">
                    Renseignez l&apos;intitulé, la description et la période de
                    validité.
                  </p>
                </div>
              </div>

              <div className="form-field">
                <label htmlFor={nomInputId} className="form-label">
                  Nom
                </label>
                <input
                  id={nomInputId}
                  type="text"
                  className={`form-input${errors.nom ? " cascade-wizard__input--invalid" : ""}`}
                  value={draft.nom}
                  onChange={(e) => {
                    const value = e.target.value;
                    setDraft((prev) => ({ ...prev, nom: value }));
                    clearStepErrorBanner();
                    if (errors.nom !== undefined) {
                      setErrors((prev) => ({ ...prev, nom: undefined }));
                    }
                  }}
                  placeholder="Ex. Accréditation Génie Logiciel 2026"
                  aria-invalid={errors.nom !== undefined}
                  disabled={isBusy}
                />
                {errors.nom ? (
                  <span className="cascade-wizard__field-error" role="alert">
                    {errors.nom}
                  </span>
                ) : null}
              </div>

              <div className="form-field">
                <label htmlFor={descriptionInputId} className="form-label">
                  Description
                </label>
                <textarea
                  id={descriptionInputId}
                  className={`form-textarea${errors.description ? " cascade-wizard__input--invalid" : ""}`}
                  value={draft.description}
                  onChange={(e) => {
                    const value = e.target.value;
                    setDraft((prev) => ({ ...prev, description: value }));
                    clearStepErrorBanner();
                    if (errors.description !== undefined) {
                      setErrors((prev) => ({
                        ...prev,
                        description: undefined,
                      }));
                    }
                  }}
                  placeholder="Décrivez le cycle ou le programme accrédité…"
                  aria-invalid={errors.description !== undefined}
                  disabled={isBusy}
                />
                {errors.description ? (
                  <span className="cascade-wizard__field-error" role="alert">
                    {errors.description}
                  </span>
                ) : null}
              </div>

              <div className="cascade-wizard__grid-2">
                <div className="form-field">
                  <label htmlFor={dateDebutInputId} className="form-label">
                    Date de début
                  </label>
                  <input
                    id={dateDebutInputId}
                    type="date"
                    className={`form-input${errors.dateDebut ? " cascade-wizard__input--invalid" : ""}`}
                    value={draft.dateDebut}
                    onChange={(e) => {
                      const value = e.target.value;
                      setDraft((prev) => ({ ...prev, dateDebut: value }));
                      clearStepErrorBanner();
                      if (
                        errors.dateDebut !== undefined ||
                        errors.dateFin !== undefined
                      ) {
                        setErrors((prev) => ({
                          ...prev,
                          dateDebut: undefined,
                          dateFin: undefined,
                        }));
                      }
                    }}
                    aria-invalid={errors.dateDebut !== undefined}
                    disabled={isBusy}
                  />
                  {errors.dateDebut ? (
                    <span className="cascade-wizard__field-error" role="alert">
                      {errors.dateDebut}
                    </span>
                  ) : null}
                </div>

                <div className="form-field">
                  <label htmlFor={dateFinInputId} className="form-label">
                    Date de fin
                  </label>
                  <input
                    id={dateFinInputId}
                    type="date"
                    className={`form-input${errors.dateFin ? " cascade-wizard__input--invalid" : ""}`}
                    value={draft.dateFin}
                    onChange={(e) => {
                      const value = e.target.value;
                      setDraft((prev) => ({ ...prev, dateFin: value }));
                      clearStepErrorBanner();
                      if (errors.dateFin !== undefined) {
                        setErrors((prev) => ({ ...prev, dateFin: undefined }));
                      }
                    }}
                    aria-invalid={errors.dateFin !== undefined}
                    disabled={isBusy}
                  />
                  {errors.dateFin ? (
                    <span className="cascade-wizard__field-error" role="alert">
                      {errors.dateFin}
                    </span>
                  ) : null}
                </div>
              </div>
            </>
          ) : null}

          {step === 2 ? (
            <>
              <div className="cascade-wizard__section-header">
                <div>
                  <h3 className="cascade-wizard__section-title">
                    Filières rattachées
                  </h3>
                  <p className="cascade-wizard__section-subtitle">
                    Ajoutez au moins une filière à rattacher à cette
                    accréditation.
                  </p>
                </div>
                <button
                  type="button"
                  className="page-shell__action-btn"
                  onClick={handleAddFiliere}
                  disabled={isBusy}
                >
                  + Ajouter une filière
                </button>
              </div>

              {errors.filieres ? (
                <div className="cascade-wizard__alert" role="alert">
                  {errors.filieres}
                </div>
              ) : null}

              {draft.filieres.length === 0 ? (
                <div className="cascade-wizard__empty-note">
                  Aucune filière ajoutée. Cliquez sur « + Ajouter une filière »
                  pour commencer.
                </div>
              ) : (
                <div className="cascade-wizard__list">
                  {draft.filieres.map((filiere, index) => {
                    const inputId = `${formId}-filiere-${filiere.clientId}`;
                    const fieldError = errors.filiereNames[filiere.clientId];
                    return (
                      <div key={filiere.clientId} className="cascade-wizard__card">
                        <div className="cascade-wizard__card-header">
                          <label
                            htmlFor={inputId}
                            className="cascade-wizard__card-title"
                          >
                            Filière {index + 1}
                          </label>
                          <button
                            type="button"
                            className="page-shell__btn-sm page-shell__btn-danger"
                            onClick={() =>
                              handleRemoveFiliere(filiere.clientId)
                            }
                            disabled={isBusy}
                          >
                            Supprimer
                          </button>
                        </div>
                        <div className="form-field">
                          <input
                            id={inputId}
                            type="text"
                            className={`form-input${fieldError ? " cascade-wizard__input--invalid" : ""}`}
                            value={filiere.nom}
                            onChange={(e) =>
                              handleUpdateFiliereNom(
                                filiere.clientId,
                                e.target.value,
                              )
                            }
                            placeholder="Ex. Ingénierie des Systèmes d'Information"
                            aria-invalid={fieldError !== undefined}
                            disabled={isBusy}
                          />
                          {fieldError ? (
                            <span
                              className="cascade-wizard__field-error"
                              role="alert"
                            >
                              {fieldError}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : null}

          {step === 3 ? (
            <>
              <div className="cascade-wizard__section-header">
                <div>
                  <h3 className="cascade-wizard__section-title">
                    Semestres par filière
                  </h3>
                  <p className="cascade-wizard__section-subtitle">
                    Ajoutez les semestres manuellement ou générez rapidement
                    S1–S4 / S1–S6.
                  </p>
                </div>
              </div>

              <div className="cascade-wizard__list">
                {draft.filieres.map((filiere, filiereIndex) => (
                  <div key={filiere.clientId} className="cascade-wizard__card">
                    <div className="cascade-wizard__card-header">
                      <h4 className="cascade-wizard__card-title">
                        {filiere.nom.trim() || `Filière ${filiereIndex + 1}`}
                      </h4>
                      <div className="cascade-wizard__card-actions">
                        <button
                          type="button"
                          className="page-shell__btn-sm"
                          onClick={() =>
                            handleGenerateSemestres(filiere.clientId, 4)
                          }
                          disabled={isBusy}
                        >
                          Générer S1–S4
                        </button>
                        <button
                          type="button"
                          className="page-shell__btn-sm"
                          onClick={() =>
                            handleGenerateSemestres(filiere.clientId, 6)
                          }
                          disabled={isBusy}
                        >
                          Générer S1–S6
                        </button>
                        <button
                          type="button"
                          className="page-shell__btn-sm"
                          onClick={() => handleAddSemestre(filiere.clientId)}
                          disabled={isBusy}
                        >
                          + Ajouter un semestre
                        </button>
                      </div>
                    </div>

                    {errors.filiereSemestres[filiere.clientId] ? (
                      <div className="cascade-wizard__alert" role="alert">
                        {errors.filiereSemestres[filiere.clientId]}
                      </div>
                    ) : null}

                    {filiere.semestres.length === 0 ? (
                      <div className="cascade-wizard__empty-note">
                        Aucun semestre pour cette filière.
                      </div>
                    ) : (
                      <div className="cascade-wizard__list">
                        {filiere.semestres.map((semestre, semIndex) => {
                          const inputId = `${formId}-semestre-${semestre.clientId}`;
                          const fieldError =
                            errors.semestreNames[semestre.clientId];
                          return (
                            <div
                              key={semestre.clientId}
                              className="cascade-wizard__row"
                            >
                              <div className="cascade-wizard__row-main">
                                <label htmlFor={inputId} className="form-label">
                                  Semestre {semIndex + 1}
                                </label>
                                <input
                                  id={inputId}
                                  type="text"
                                  className={`form-input${fieldError ? " cascade-wizard__input--invalid" : ""}`}
                                  value={semestre.nom}
                                  onChange={(e) =>
                                    handleUpdateSemestreNom(
                                      filiere.clientId,
                                      semestre.clientId,
                                      e.target.value,
                                    )
                                  }
                                  placeholder={`Ex. S${semIndex + 1}`}
                                  aria-invalid={fieldError !== undefined}
                                  disabled={isBusy}
                                />
                                {fieldError ? (
                                  <span
                                    className="cascade-wizard__field-error"
                                    role="alert"
                                  >
                                    {fieldError}
                                  </span>
                                ) : null}
                              </div>
                              <button
                                type="button"
                                className="page-shell__btn-sm page-shell__btn-danger cascade-wizard__module-remove"
                                onClick={() =>
                                  handleRemoveSemestre(
                                    filiere.clientId,
                                    semestre.clientId,
                                  )
                                }
                                disabled={isBusy}
                              >
                                Supprimer
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          ) : null}

          {step === 4 ? (
            <>
              <div className="cascade-wizard__section-header">
                <div>
                  <h3 className="cascade-wizard__section-title">
                    Modules &amp; Récapitulatif
                  </h3>
                  <p className="cascade-wizard__section-subtitle">
                    Ajoutez les modules de chaque semestre puis vérifiez la
                    structure avant création.
                  </p>
                </div>
              </div>

              <div className="cascade-wizard__list">
                {draft.filieres.map((filiere, filiereIndex) => (
                  <div key={filiere.clientId} className="cascade-wizard__card">
                    <h4 className="cascade-wizard__card-title">
                      {filiere.nom.trim() || `Filière ${filiereIndex + 1}`}
                    </h4>

                    {errors.filiereSemestres[filiere.clientId] ? (
                      <div className="cascade-wizard__alert" role="alert">
                        {errors.filiereSemestres[filiere.clientId]}
                      </div>
                    ) : null}

                    {filiere.semestres.length === 0 ? (
                      <div className="cascade-wizard__empty-note">
                        Aucun semestre configuré pour cette filière.
                      </div>
                    ) : (
                      filiere.semestres.map((semestre, semIndex) => (
                        <div
                          key={semestre.clientId}
                          className="cascade-wizard__subcard"
                        >
                          <div className="cascade-wizard__card-header">
                            <span className="cascade-wizard__card-title">
                              {semestre.nom.trim() ||
                                `Semestre ${semIndex + 1}`}
                            </span>
                            <button
                              type="button"
                              className="page-shell__btn-sm"
                              onClick={() =>
                                handleAddModule(
                                  filiere.clientId,
                                  semestre.clientId,
                                )
                              }
                              disabled={isBusy}
                            >
                              + Ajouter un module
                            </button>
                          </div>

                          {errors.semestreModules[semestre.clientId] ? (
                            <div className="cascade-wizard__alert" role="alert">
                              {errors.semestreModules[semestre.clientId]}
                            </div>
                          ) : null}

                          {semestre.modules.length === 0 ? (
                            <div className="cascade-wizard__empty-note">
                              Aucun module dans ce semestre.
                            </div>
                          ) : (
                            <div className="cascade-wizard__list">
                              {semestre.modules.map((mod, modIndex) => {
                                const nomId = `${formId}-mod-nom-${mod.clientId}`;
                                const coeffId = `${formId}-mod-coeff-${mod.clientId}`;
                                const profId = `${formId}-mod-prof-${mod.clientId}`;
                                const nameError =
                                  errors.moduleNames[mod.clientId];
                                const coeffError =
                                  errors.moduleCoefficients[mod.clientId];

                                return (
                                  <div
                                    key={mod.clientId}
                                    className="cascade-wizard__module-grid"
                                  >
                                    <div className="form-field">
                                      <label
                                        htmlFor={nomId}
                                        className="form-label"
                                      >
                                        Module {modIndex + 1}
                                      </label>
                                      <input
                                        id={nomId}
                                        type="text"
                                        className={`form-input${nameError ? " cascade-wizard__input--invalid" : ""}`}
                                        value={mod.nom}
                                        onChange={(e) =>
                                          handleUpdateModule(
                                            filiere.clientId,
                                            semestre.clientId,
                                            mod.clientId,
                                            { nom: e.target.value },
                                          )
                                        }
                                        placeholder="Ex. Architecture Logicielle"
                                        aria-invalid={nameError !== undefined}
                                        disabled={isBusy}
                                      />
                                      {nameError ? (
                                        <span
                                          className="cascade-wizard__field-error"
                                          role="alert"
                                        >
                                          {nameError}
                                        </span>
                                      ) : null}
                                    </div>

                                    <div className="form-field">
                                      <label
                                        htmlFor={coeffId}
                                        className="form-label"
                                      >
                                        Coefficient
                                      </label>
                                      <input
                                        id={coeffId}
                                        type="number"
                                        min={1}
                                        max={8}
                                        step={1}
                                        className={`form-input${coeffError ? " cascade-wizard__input--invalid" : ""}`}
                                        value={mod.coefficient}
                                        onChange={(e) =>
                                          handleUpdateModule(
                                            filiere.clientId,
                                            semestre.clientId,
                                            mod.clientId,
                                            { coefficient: e.target.value },
                                          )
                                        }
                                        aria-invalid={coeffError !== undefined}
                                        disabled={isBusy}
                                      />
                                      {coeffError ? (
                                        <span
                                          className="cascade-wizard__field-error"
                                          role="alert"
                                        >
                                          {coeffError}
                                        </span>
                                      ) : null}
                                    </div>

                                    <div className="form-field">
                                      <label
                                        htmlFor={profId}
                                        className="form-label"
                                      >
                                        Professeur (optionnel)
                                      </label>
                                      <select
                                        id={profId}
                                        className="form-select"
                                        value={mod.professeurId}
                                        onChange={(e) =>
                                          handleUpdateModule(
                                            filiere.clientId,
                                            semestre.clientId,
                                            mod.clientId,
                                            { professeurId: e.target.value },
                                          )
                                        }
                                        disabled={isBusy || professeursLoading}
                                      >
                                        <option value="">
                                          Aucun professeur
                                        </option>
                                        {professeurs.map((prof) => (
                                          <option
                                            key={prof.id}
                                            value={String(prof.id)}
                                          >
                                            {prof.nomComplet}
                                          </option>
                                        ))}
                                      </select>
                                    </div>

                                    <button
                                      type="button"
                                      className="page-shell__btn-sm page-shell__btn-danger cascade-wizard__module-remove"
                                      onClick={() =>
                                        handleRemoveModule(
                                          filiere.clientId,
                                          semestre.clientId,
                                          mod.clientId,
                                        )
                                      }
                                      disabled={isBusy}
                                    >
                                      Supprimer
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                ))}
              </div>

              <section
                className="cascade-wizard__summary"
                aria-label="Récapitulatif arborescent"
              >
                <div className="cascade-wizard__summary-meta">
                  <h4 className="cascade-wizard__summary-title">
                    {draft.nom.trim() || "Accréditation"}
                  </h4>
                  <span className="cascade-wizard__summary-period">
                    {formatDateDDMMYYYY(draft.dateDebut)} →{" "}
                    {formatDateDDMMYYYY(draft.dateFin)}
                  </span>
                </div>

                {draft.description.trim() !== "" ? (
                  <p className="cascade-wizard__summary-desc">
                    {draft.description.trim()}
                  </p>
                ) : null}

                <div className="cascade-wizard__summary-counts">
                  <span className="cascade-wizard__count-pill">
                    {totalStats.filieres} filière
                    {totalStats.filieres > 1 ? "s" : ""}
                  </span>
                  <span className="cascade-wizard__count-pill">
                    {totalStats.semestres} semestre
                    {totalStats.semestres > 1 ? "s" : ""}
                  </span>
                  <span className="cascade-wizard__count-pill">
                    {totalStats.modules} module
                    {totalStats.modules > 1 ? "s" : ""}
                  </span>
                </div>

                <ul className="cascade-wizard__tree">
                  {draft.filieres.map((filiere, fIndex) => (
                    <li
                      key={filiere.clientId}
                      className="cascade-wizard__tree-node"
                    >
                      <span className="cascade-wizard__tree-label">
                        <span className="cascade-wizard__tree-tag">Filière</span>
                        <strong>
                          {filiere.nom.trim() || `Filière ${fIndex + 1}`}
                        </strong>
                      </span>

                      {filiere.semestres.length > 0 ? (
                        <ul>
                          {filiere.semestres.map((semestre, sIndex) => (
                            <li
                              key={semestre.clientId}
                              className="cascade-wizard__tree-node"
                            >
                              <span className="cascade-wizard__tree-label">
                                <span className="cascade-wizard__tree-tag">
                                  Semestre
                                </span>
                                <span>
                                  {semestre.nom.trim() ||
                                    `Semestre ${sIndex + 1}`}
                                </span>
                              </span>

                              {semestre.modules.length > 0 ? (
                                <ul>
                                  {semestre.modules.map((mod, mIndex) => {
                                    const selectedProf =
                                      mod.professeurId !== ""
                                        ? professeurById.get(
                                            Number(mod.professeurId),
                                          )
                                        : undefined;
                                    return (
                                      <li
                                        key={mod.clientId}
                                        className="cascade-wizard__tree-node"
                                      >
                                        <span className="cascade-wizard__tree-label">
                                          <span className="cascade-wizard__tree-tag">
                                            Module
                                          </span>
                                          <span>
                                            {mod.nom.trim() ||
                                              `Module ${mIndex + 1}`}
                                          </span>
                                          <span className="cascade-wizard__tree-coeff">
                                            Coeff.{" "}
                                            {mod.coefficient.trim() || "?"}
                                          </span>
                                          {selectedProf ? (
                                            <span className="cascade-wizard__tree-prof">
                                              <span>
                                                {selectedProf.nomComplet}
                                              </span>
                                              <ContratBadge
                                                typeContrat={
                                                  selectedProf.typeContrat
                                                }
                                                size="sm"
                                              />
                                            </span>
                                          ) : null}
                                        </span>
                                      </li>
                                    );
                                  })}
                                </ul>
                              ) : null}
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </section>
            </>
          ) : null}
        </form>
      </div>
    </Modal>
  );
}
