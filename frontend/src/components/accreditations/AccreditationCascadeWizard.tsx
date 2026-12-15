import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";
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
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { ContratBadge } from "../ui/ContratBadge";
import { ErrorBanner } from "../ui/ErrorBanner";
import { Modal } from "../ui/Modal";
import {
  MAX_SEMESTRES_PER_FILIERE,
  applySemestresToAllFilieres,
  buildPayload,
  collectWizardWarnings,
  computeStepValidation,
  copyModulesToOtherFilieres,
  copySemestresFromFiliere,
  createEmptyErrors,
  createEmptyFiliere,
  createEmptyModule,
  createEmptySemestre,
  createInitialDraft,
  duplicateSelectedModulesToSemestres,
  hasUnsavedChanges,
  parseBulkModulesText,
  resizeFiliereSemestres,
} from "./cascadeWizardUtils";
import type {
  CascadeDraft,
  ModuleDraft,
  StepErrors,
  WizardStep,
} from "./cascadeWizardUtils";
import "./AccreditationCascadeWizard.css";

interface AccreditationCascadeWizardProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (created: AccreditationCascadeResponse) => void;
}

const WIZARD_STEPS: readonly { step: WizardStep; label: string }[] = [
  { step: 1, label: "Accréditation" },
  { step: 2, label: "Filières" },
  { step: 3, label: "Semestres" },
  { step: 4, label: "Modules" },
  { step: 5, label: "Récapitulatif" },
];

function RemoveIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  );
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
  const [isConfirmAbandonOpen, setIsConfirmAbandonOpen] = useState(false);
  const [professeurs, setProfesseurs] = useState<Professeur[]>([]);
  const [professeursLoading, setProfesseursLoading] = useState(false);

  const [openCountPopoverFiliereId, setOpenCountPopoverFiliereId] = useState<
    string | null
  >(null);
  const [countInputValue, setCountInputValue] = useState("4");
  const [copySourceByFiliere, setCopySourceByFiliere] = useState<
    Record<string, string>
  >({});

  const [selectedModuleIds, setSelectedModuleIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [openBulkSemestreId, setOpenBulkSemestreId] = useState<string | null>(
    null,
  );
  const [bulkTextBySemestre, setBulkTextBySemestre] = useState<
    Record<string, string>
  >({});
  const [bulkErrorsBySemestre, setBulkErrorsBySemestre] = useState<
    Record<string, string[]>
  >({});

  const isValidatingRef = useRef(false);
  const isMountedRef = useRef(true);
  const hasLoadedProfsRef = useRef(false);
  const errorBannerRef = useRef<HTMLDivElement | null>(null);
  const semestreInputRefs = useRef<Map<string, HTMLInputElement>>(new Map());
  const pendingFocusSemestreIdRef = useRef<string | null>(null);
  const popoverWrapperRef = useRef<HTMLDivElement | null>(null);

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

  useEffect(() => {
    const pendingId = pendingFocusSemestreIdRef.current;
    if (!pendingId) {
      return;
    }
    const input = semestreInputRefs.current.get(pendingId);
    if (input) {
      input.focus();
      pendingFocusSemestreIdRef.current = null;
    }
  }, [draft.filieres]);

  useEffect(() => {
    if (openCountPopoverFiliereId === null) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (
        popoverWrapperRef.current &&
        event.target instanceof Node &&
        !popoverWrapperRef.current.contains(event.target)
      ) {
        setOpenCountPopoverFiliereId(null);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [openCountPopoverFiliereId]);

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

  const resetWizardState = () => {
    setStep(1);
    setDraft(createInitialDraft());
    setErrors(createEmptyErrors());
    setStepErrorMessages([]);
    setIsCheckingName(false);
    setIsConfirmAbandonOpen(false);
    setOpenCountPopoverFiliereId(null);
    setCountInputValue("4");
    setCopySourceByFiliere({});
    setSelectedModuleIds(new Set());
    setOpenBulkSemestreId(null);
    setBulkTextBySemestre({});
    setBulkErrorsBySemestre({});
    mutation.resetError();
  };

  const mutation = useApiMutation<
    AccreditationCascadeResponse,
    AccreditationCascadeRequest
  >(createAccreditationCascade, {
    onSuccess: (created) => {
      resetWizardState();
      onClose();
      onCreated(created);
    },
  });

  const isBusy = isCheckingName || mutation.isSubmitting;

  const clearStepErrorBanner = () => {
    setStepErrorMessages((prev) => (prev.length > 0 ? [] : prev));
  };

  const handleRequestClose = () => {
    if (isBusy) {
      return;
    }
    if (!hasUnsavedChanges(draft)) {
      resetWizardState();
      onClose();
      return;
    }
    setIsConfirmAbandonOpen(true);
  };

  const handleConfirmAbandon = () => {
    setIsConfirmAbandonOpen(false);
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

  const warnings = useMemo(() => collectWizardWarnings(draft), [draft]);

  const warningsByModuleId = useMemo(() => {
    const ids = new Set<string>();
    for (const w of warnings) {
      ids.add(w.moduleClientId);
    }
    return ids;
  }, [warnings]);

  const goToStep = (targetStep: WizardStep) => {
    if (isBusy || isValidatingRef.current || targetStep >= step) {
      return;
    }
    setOpenCountPopoverFiliereId(null);
    setOpenBulkSemestreId(null);
    setErrors(createEmptyErrors());
    setStepErrorMessages([]);
    setStep(targetStep);
  };

  const handlePrevious = () => {
    if (isBusy || isValidatingRef.current || step === 1) {
      return;
    }
    setOpenCountPopoverFiliereId(null);
    setOpenBulkSemestreId(null);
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

        if (step < 5) {
          setOpenCountPopoverFiliereId(null);
          setOpenBulkSemestreId(null);
          setErrors(createEmptyErrors());
          setStepErrorMessages([]);
          setStep((prev) => (prev + 1) as WizardStep);
          return;
        }

        for (const priorStep of [1, 2, 3, 4] as const) {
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

  const clearFiliereSemestresError = (filiereClientId: string) => {
    if (errors.filiereSemestres[filiereClientId] !== undefined) {
      setErrors((prev) => {
        const nextSemestres = { ...prev.filiereSemestres };
        delete nextSemestres[filiereClientId];
        return { ...prev, filiereSemestres: nextSemestres };
      });
    }
  };

  const handleResizeSemestres = (
    filiereClientId: string,
    targetCount: number,
  ) => {
    setDraft((prev) => ({
      ...prev,
      filieres: prev.filieres.map((filiere) =>
        filiere.clientId === filiereClientId
          ? {
              ...filiere,
              semestres: resizeFiliereSemestres(filiere.semestres, targetCount),
            }
          : filiere,
      ),
    }));
    clearStepErrorBanner();
    clearFiliereSemestresError(filiereClientId);
    setOpenCountPopoverFiliereId(null);
  };

  const handleInsertSemestreAfter = (
    filiereClientId: string,
    afterIndex: number,
  ) => {
    const currentFiliere = draft.filieres.find(
      (f) => f.clientId === filiereClientId,
    );
    if (
      !currentFiliere ||
      currentFiliere.semestres.length >= MAX_SEMESTRES_PER_FILIERE
    ) {
      return;
    }

    const newSemestre = createEmptySemestre();
    pendingFocusSemestreIdRef.current = newSemestre.clientId;

    setDraft((prev) => ({
      ...prev,
      filieres: prev.filieres.map((filiere) => {
        if (
          filiere.clientId !== filiereClientId ||
          filiere.semestres.length >= MAX_SEMESTRES_PER_FILIERE
        ) {
          return filiere;
        }
        const nextSemestres = [...filiere.semestres];
        nextSemestres.splice(afterIndex + 1, 0, newSemestre);
        return {
          ...filiere,
          semestres: nextSemestres,
        };
      }),
    }));
    clearStepErrorBanner();
    clearFiliereSemestresError(filiereClientId);
  };

  const handleAddFirstSemestre = (filiereClientId: string) => {
    const newSemestre = createEmptySemestre("S1");
    pendingFocusSemestreIdRef.current = newSemestre.clientId;

    setDraft((prev) => ({
      ...prev,
      filieres: prev.filieres.map((filiere) =>
        filiere.clientId === filiereClientId
          ? {
              ...filiere,
              semestres: [...filiere.semestres, newSemestre],
            }
          : filiere,
      ),
    }));
    clearStepErrorBanner();
    clearFiliereSemestresError(filiereClientId);
  };

  const handleApplySemestresToAll = (sourceFiliereId: string) => {
    setDraft((prev) => ({
      ...prev,
      filieres: applySemestresToAllFilieres(prev.filieres, sourceFiliereId),
    }));
    clearStepErrorBanner();
    setErrors((prev) => ({
      ...prev,
      filiereSemestres: {},
      semestreNames: {},
    }));
  };

  const handleCopySemestresFromFiliere = (
    sourceFiliereId: string,
    targetFiliereId: string,
  ) => {
    setDraft((prev) => ({
      ...prev,
      filieres: copySemestresFromFiliere(
        prev.filieres,
        sourceFiliereId,
        targetFiliereId,
      ),
    }));
    clearStepErrorBanner();
    clearFiliereSemestresError(targetFiliereId);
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
    setSelectedModuleIds((prev) => {
      if (!prev.has(moduleClientId)) return prev;
      const next = new Set(prev);
      next.delete(moduleClientId);
      return next;
    });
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

  const handleToggleModuleSelection = (moduleClientId: string) => {
    setSelectedModuleIds((prev) => {
      const next = new Set(prev);
      if (next.has(moduleClientId)) {
        next.delete(moduleClientId);
      } else {
        next.add(moduleClientId);
      }
      return next;
    });
  };

  const handleDuplicateSelectedModules = (
    filiereClientId: string,
    semestreClientId: string,
  ) => {
    setDraft((prev) => ({
      ...prev,
      filieres: duplicateSelectedModulesToSemestres(
        prev.filieres,
        filiereClientId,
        semestreClientId,
        selectedModuleIds,
      ),
    }));
    clearStepErrorBanner();
    setErrors((prev) => ({ ...prev, semestreModules: {} }));
  };

  const handleCopyModulesToOtherFilieres = (
    filiereClientId: string,
    semestreClientId: string,
    semIndex: number,
  ) => {
    setDraft((prev) => ({
      ...prev,
      filieres: copyModulesToOtherFilieres(
        prev.filieres,
        filiereClientId,
        semestreClientId,
        semIndex,
        selectedModuleIds,
      ),
    }));
    clearStepErrorBanner();
    setErrors((prev) => ({ ...prev, semestreModules: {} }));
  };

  const handleApplyBulkModules = (
    filiereClientId: string,
    semestreClientId: string,
    existingModules: readonly ModuleDraft[],
  ) => {
    const raw = bulkTextBySemestre[semestreClientId] ?? "";
    const { modules, errors: parseErrors } = parseBulkModulesText(
      raw,
      existingModules,
    );

    if (parseErrors.length > 0) {
      setBulkErrorsBySemestre((prev) => ({
        ...prev,
        [semestreClientId]: parseErrors,
      }));
      return;
    }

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
                      modules: [...semestre.modules, ...modules],
                    }
                  : semestre,
              ),
            }
          : filiere,
      ),
    }));

    setBulkTextBySemestre((prev) => ({ ...prev, [semestreClientId]: "" }));
    setBulkErrorsBySemestre((prev) => {
      const next = { ...prev };
      delete next[semestreClientId];
      return next;
    });
    setOpenBulkSemestreId(null);
    clearStepErrorBanner();
    if (errors.semestreModules[semestreClientId] !== undefined) {
      setErrors((prev) => {
        const nextModules = { ...prev.semestreModules };
        delete nextModules[semestreClientId];
        return { ...prev, semestreModules: nextModules };
      });
    }
  };

  const handleCountPopoverKeyDown = (
    event: KeyboardEvent<HTMLInputElement>,
    filiereClientId: string,
  ) => {
    if (event.key === "Enter") {
      event.preventDefault();
      event.stopPropagation();
      const parsed = Number.parseInt(countInputValue, 10);
      if (Number.isFinite(parsed)) {
        handleResizeSemestres(filiereClientId, parsed);
      }
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      setOpenCountPopoverFiliereId(null);
    }
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={handleRequestClose}
        title="Nouveau parcours complet"
        size="xl"
        className="cascade-wizard-modal"
        closeOnBackdropClick={false}
        closeOnEscape={!isBusy}
        footer={
          <div className="cascade-wizard__footer-group">
            <button
              type="button"
              className="page-shell__action-btn"
              onClick={handleRequestClose}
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
                  : step < 5
                    ? "Suivant"
                    : mutation.isSubmitting
                      ? "Création en cours..."
                      : "Créer le parcours complet"}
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
                    <span
                      className="cascade-wizard__step-badge"
                      aria-hidden="true"
                    >
                      {isCompleted ? "✓" : stepNumber}
                    </span>
                    <span className="cascade-wizard__step-label">{label}</span>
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

          <div className="cascade-wizard__content">
            {mutation.error !== null ? (
              <ErrorBanner error={mutation.error} />
            ) : null}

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
                        Renseignez l&apos;intitulé, la description et la période
                        de validité.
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
                      aria-describedby={
                        errors.nom ? `${nomInputId}-error` : undefined
                      }
                      disabled={isBusy}
                    />
                    {errors.nom ? (
                      <span
                        id={`${nomInputId}-error`}
                        className="cascade-wizard__field-error"
                        role="alert"
                      >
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
                      aria-describedby={
                        errors.description
                          ? `${descriptionInputId}-error`
                          : undefined
                      }
                      disabled={isBusy}
                    />
                    {errors.description ? (
                      <span
                        id={`${descriptionInputId}-error`}
                        className="cascade-wizard__field-error"
                        role="alert"
                      >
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
                        aria-describedby={
                          errors.dateDebut
                            ? `${dateDebutInputId}-error`
                            : undefined
                        }
                        disabled={isBusy}
                      />
                      {errors.dateDebut ? (
                        <span
                          id={`${dateDebutInputId}-error`}
                          className="cascade-wizard__field-error"
                          role="alert"
                        >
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
                            setErrors((prev) => ({
                              ...prev,
                              dateFin: undefined,
                            }));
                          }
                        }}
                        aria-invalid={errors.dateFin !== undefined}
                        aria-describedby={
                          errors.dateFin ? `${dateFinInputId}-error` : undefined
                        }
                        disabled={isBusy}
                      />
                      {errors.dateFin ? (
                        <span
                          id={`${dateFinInputId}-error`}
                          className="cascade-wizard__field-error"
                          role="alert"
                        >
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
                    <button
                      type="button"
                      className="cascade-wizard__empty-action"
                      onClick={handleAddFiliere}
                      disabled={isBusy}
                    >
                      Aucune filière ajoutée — cliquez ici pour ajouter une
                      filière.
                    </button>
                  ) : (
                    <div className="cascade-wizard__list">
                      {draft.filieres.map((filiere, index) => {
                        const inputId = `${formId}-filiere-${filiere.clientId}`;
                        const errorId = `${inputId}-error`;
                        const fieldError = errors.filiereNames[filiere.clientId];
                        return (
                          <div
                            key={filiere.clientId}
                            className="cascade-wizard__card cascade-wizard__removable"
                          >
                            <div className="cascade-wizard__card-header">
                              <label
                                htmlFor={inputId}
                                className="cascade-wizard__card-title"
                              >
                                Filière {index + 1}
                              </label>
                              <button
                                type="button"
                                className="cascade-wizard__remove-btn"
                                aria-label="Supprimer la filière"
                                title="Supprimer la filière"
                                onClick={() =>
                                  handleRemoveFiliere(filiere.clientId)
                                }
                                disabled={isBusy}
                              >
                                <RemoveIcon />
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
                                aria-describedby={
                                  fieldError ? errorId : undefined
                                }
                                disabled={isBusy}
                              />
                              {fieldError ? (
                                <span
                                  id={errorId}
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
                        Configurez les semestres de chaque filière (1 à{" "}
                        {MAX_SEMESTRES_PER_FILIERE} semestres). Appuyez sur
                        Entrée sur une ligne pour ajouter la suivante.
                      </p>
                    </div>
                  </div>

                  <div className="cascade-wizard__list">
                    {draft.filieres.map((filiere, filiereIndex) => {
                      const isCountPopoverOpen =
                        openCountPopoverFiliereId === filiere.clientId;
                      const countInputId = `${formId}-sem-count-${filiere.clientId}`;
                      const popoverId = `${formId}-sem-popover-${filiere.clientId}`;
                      const otherFilieresWithSemestres = draft.filieres.filter(
                        (f) =>
                          f.clientId !== filiere.clientId &&
                          f.semestres.length > 0,
                      );
                      const canCopyFromOther =
                        draft.filieres.length >= 2 &&
                        otherFilieresWithSemestres.length > 0;
                      const selectedCopySourceId =
                        otherFilieresWithSemestres.find(
                          (f) =>
                            f.clientId ===
                            copySourceByFiliere[filiere.clientId],
                        )?.clientId ??
                        otherFilieresWithSemestres[0]?.clientId ??
                        "";
                      const canApplyToAll =
                        draft.filieres.length >= 2 &&
                        filiere.semestres.length > 0;

                      return (
                        <div
                          key={filiere.clientId}
                          className="cascade-wizard__card"
                        >
                          <div className="cascade-wizard__card-header">
                            <h4 className="cascade-wizard__card-title">
                              {filiere.nom.trim() ||
                                `Filière ${filiereIndex + 1}`}
                            </h4>
                            <div className="cascade-wizard__card-actions">
                              <div
                                className="cascade-wizard__popover-anchor"
                                ref={
                                  isCountPopoverOpen ? popoverWrapperRef : null
                                }
                              >
                                <button
                                  type="button"
                                  className="page-shell__btn-sm"
                                  aria-expanded={isCountPopoverOpen}
                                  aria-controls={popoverId}
                                  onClick={() => {
                                    if (isCountPopoverOpen) {
                                      setOpenCountPopoverFiliereId(null);
                                    } else {
                                      setCountInputValue(
                                        String(
                                          Math.min(
                                            MAX_SEMESTRES_PER_FILIERE,
                                            Math.max(
                                              1,
                                              filiere.semestres.length || 4,
                                            ),
                                          ),
                                        ),
                                      );
                                      setOpenCountPopoverFiliereId(
                                        filiere.clientId,
                                      );
                                    }
                                  }}
                                  disabled={isBusy}
                                >
                                  Nombre de semestres
                                </button>

                                {isCountPopoverOpen ? (
                                  <div
                                    id={popoverId}
                                    className="cascade-wizard__popover"
                                    role="dialog"
                                    aria-label="Nombre de semestres"
                                  >
                                    <div className="cascade-wizard__popover-row">
                                      <label
                                        htmlFor={countInputId}
                                        className="form-label"
                                      >
                                        Nombre (1–{MAX_SEMESTRES_PER_FILIERE})
                                      </label>
                                      <div className="cascade-wizard__popover-input-group">
                                        <input
                                          id={countInputId}
                                          type="number"
                                          min={1}
                                          max={MAX_SEMESTRES_PER_FILIERE}
                                          step={1}
                                          className="form-input cascade-wizard__popover-input"
                                          value={countInputValue}
                                          onChange={(e) =>
                                            setCountInputValue(e.target.value)
                                          }
                                          onKeyDown={(e) =>
                                            handleCountPopoverKeyDown(
                                              e,
                                              filiere.clientId,
                                            )
                                          }
                                        />
                                        <button
                                          type="button"
                                          className="page-shell__btn-sm"
                                          onClick={() => {
                                            const parsed = Number.parseInt(
                                              countInputValue,
                                              10,
                                            );
                                            if (Number.isFinite(parsed)) {
                                              handleResizeSemestres(
                                                filiere.clientId,
                                                parsed,
                                              );
                                            }
                                          }}
                                        >
                                          Appliquer
                                        </button>
                                      </div>
                                    </div>
                                    <div className="cascade-wizard__popover-shortcuts">
                                      <button
                                        type="button"
                                        className="page-shell__btn-sm"
                                        onClick={() =>
                                          handleResizeSemestres(
                                            filiere.clientId,
                                            4,
                                          )
                                        }
                                      >
                                        S1–S4
                                      </button>
                                      <button
                                        type="button"
                                        className="page-shell__btn-sm"
                                        onClick={() =>
                                          handleResizeSemestres(
                                            filiere.clientId,
                                            6,
                                          )
                                        }
                                      >
                                        S1–S6
                                      </button>
                                      <button
                                        type="button"
                                        className="page-shell__btn-sm"
                                        onClick={() =>
                                          handleResizeSemestres(
                                            filiere.clientId,
                                            10,
                                          )
                                        }
                                      >
                                        S1–S10
                                      </button>
                                    </div>
                                  </div>
                                ) : null}
                              </div>

                              <button
                                type="button"
                                className="page-shell__btn-sm"
                                onClick={() =>
                                  handleApplySemestresToAll(filiere.clientId)
                                }
                                disabled={isBusy || !canApplyToAll}
                              >
                                Appliquer à toutes les filières
                              </button>

                              <div className="cascade-wizard__copy-group">
                                <select
                                  className="form-select cascade-wizard__copy-select"
                                  aria-label={`Filière source pour ${filiere.nom.trim() || `Filière ${filiereIndex + 1}`}`}
                                  value={selectedCopySourceId}
                                  onChange={(e) =>
                                    setCopySourceByFiliere((prev) => ({
                                      ...prev,
                                      [filiere.clientId]: e.target.value,
                                    }))
                                  }
                                  disabled={isBusy || !canCopyFromOther}
                                >
                                  {otherFilieresWithSemestres.length === 0 ? (
                                    <option value="">Aucune source</option>
                                  ) : (
                                    otherFilieresWithSemestres.map((other) => {
                                      const otherIdx = draft.filieres.findIndex(
                                        (f) => f.clientId === other.clientId,
                                      );
                                      return (
                                        <option
                                          key={other.clientId}
                                          value={other.clientId}
                                        >
                                          {other.nom.trim() ||
                                            `Filière ${otherIdx + 1}`}
                                        </option>
                                      );
                                    })
                                  )}
                                </select>
                                <button
                                  type="button"
                                  className="page-shell__btn-sm"
                                  onClick={() => {
                                    if (selectedCopySourceId !== "") {
                                      handleCopySemestresFromFiliere(
                                        selectedCopySourceId,
                                        filiere.clientId,
                                      );
                                    }
                                  }}
                                  disabled={isBusy || !canCopyFromOther}
                                >
                                  Copier depuis une autre filière
                                </button>
                              </div>
                            </div>
                          </div>

                          {errors.filiereSemestres[filiere.clientId] ? (
                            <div className="cascade-wizard__alert" role="alert">
                              {errors.filiereSemestres[filiere.clientId]}
                            </div>
                          ) : null}

                          {filiere.semestres.length === 0 ? (
                            <button
                              type="button"
                              className="cascade-wizard__empty-action"
                              onClick={() =>
                                handleAddFirstSemestre(filiere.clientId)
                              }
                              disabled={isBusy}
                            >
                              Aucun semestre — cliquez ici pour ajouter S1 ou
                              utilisez « Nombre de semestres ».
                            </button>
                          ) : (
                            <div className="cascade-wizard__semestre-list">
                              {filiere.semestres.map((semestre, semIndex) => {
                                const inputId = `${formId}-semestre-${semestre.clientId}`;
                                const errorId = `${inputId}-error`;
                                const fieldError =
                                  errors.semestreNames[semestre.clientId];
                                return (
                                  <div
                                    key={semestre.clientId}
                                    className="cascade-wizard__semestre-row cascade-wizard__removable"
                                  >
                                    <div className="cascade-wizard__semestre-field">
                                      <label
                                        htmlFor={inputId}
                                        className="sr-only"
                                      >
                                        Semestre {semIndex + 1}
                                      </label>
                                      <input
                                        ref={(el) => {
                                          if (el) {
                                            semestreInputRefs.current.set(
                                              semestre.clientId,
                                              el,
                                            );
                                          } else {
                                            semestreInputRefs.current.delete(
                                              semestre.clientId,
                                            );
                                          }
                                        }}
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
                                        onKeyDown={(e) => {
                                          if (e.key === "Enter") {
                                            e.preventDefault();
                                            handleInsertSemestreAfter(
                                              filiere.clientId,
                                              semIndex,
                                            );
                                          }
                                        }}
                                        placeholder={`S${semIndex + 1}`}
                                        aria-invalid={fieldError !== undefined}
                                        aria-describedby={
                                          fieldError ? errorId : undefined
                                        }
                                        disabled={isBusy}
                                      />
                                      {fieldError ? (
                                        <span
                                          id={errorId}
                                          className="cascade-wizard__field-error"
                                          role="alert"
                                        >
                                          {fieldError}
                                        </span>
                                      ) : null}
                                    </div>
                                    <button
                                      type="button"
                                      className="cascade-wizard__remove-btn"
                                      aria-label="Supprimer le semestre"
                                      title="Supprimer le semestre"
                                      onClick={() =>
                                        handleRemoveSemestre(
                                          filiere.clientId,
                                          semestre.clientId,
                                        )
                                      }
                                      disabled={isBusy}
                                    >
                                      <RemoveIcon />
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : null}

              {step === 4 ? (
                <>
                  <div className="cascade-wizard__section-header">
                    <div>
                      <h3 className="cascade-wizard__section-title">
                        Modules par semestre
                      </h3>
                      <p className="cascade-wizard__section-subtitle">
                        Ajoutez les modules un par un ou importez-les en masse
                        avec « Remplir ».
                      </p>
                    </div>
                  </div>

                  <div className="cascade-wizard__list">
                    {draft.filieres.map((filiere, filiereIndex) => (
                      <div
                        key={filiere.clientId}
                        className="cascade-wizard__card"
                      >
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
                          filiere.semestres.map((semestre, semIndex) => {
                            const isBulkOpen =
                              openBulkSemestreId === semestre.clientId;
                            const bulkTextareaId = `${formId}-bulk-${semestre.clientId}`;
                            const bulkErrors =
                              bulkErrorsBySemestre[semestre.clientId] ?? [];
                            const selectedCountInSemestre =
                              semestre.modules.filter((m) =>
                                selectedModuleIds.has(m.clientId),
                              ).length;
                            const canDuplicateToSemestres =
                              filiere.semestres.length >= 2 &&
                              selectedCountInSemestre > 0;
                            const canCopyToOtherFilieres =
                              draft.filieres.some(
                                (other) =>
                                  other.clientId !== filiere.clientId &&
                                  other.semestres.length > 0,
                              ) && semestre.modules.length > 0;

                            return (
                              <div
                                key={semestre.clientId}
                                className="cascade-wizard__subcard"
                              >
                                <div className="cascade-wizard__card-header">
                                  <span className="cascade-wizard__card-title">
                                    {semestre.nom.trim() ||
                                      `Semestre ${semIndex + 1}`}
                                  </span>
                                  <div className="cascade-wizard__card-actions">
                                    <button
                                      type="button"
                                      className="page-shell__btn-sm"
                                      aria-expanded={isBulkOpen}
                                      onClick={() =>
                                        setOpenBulkSemestreId((prev) =>
                                          prev === semestre.clientId
                                            ? null
                                            : semestre.clientId,
                                        )
                                      }
                                      disabled={isBusy}
                                    >
                                      Remplir
                                    </button>
                                    {semestre.modules.length > 0 ? (
                                      <>
                                        <button
                                          type="button"
                                          className="page-shell__btn-sm"
                                          onClick={() =>
                                            handleDuplicateSelectedModules(
                                              filiere.clientId,
                                              semestre.clientId,
                                            )
                                          }
                                          disabled={
                                            isBusy || !canDuplicateToSemestres
                                          }
                                        >
                                          Dupliquer les modules sélectionnés
                                          vers les autres semestres
                                        </button>
                                        <button
                                          type="button"
                                          className="page-shell__btn-sm"
                                          onClick={() =>
                                            handleCopyModulesToOtherFilieres(
                                              filiere.clientId,
                                              semestre.clientId,
                                              semIndex,
                                            )
                                          }
                                          disabled={
                                            isBusy || !canCopyToOtherFilieres
                                          }
                                        >
                                          Copier vers les autres filières
                                        </button>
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
                                      </>
                                    ) : null}
                                  </div>
                                </div>

                                {isBulkOpen ? (
                                  <div className="cascade-wizard__bulk-panel">
                                    <label
                                      htmlFor={bulkTextareaId}
                                      className="form-label"
                                    >
                                      Saisie groupée (un module par ligne : Nom;
                                      coefficient)
                                    </label>
                                    <textarea
                                      id={bulkTextareaId}
                                      className={`form-textarea${bulkErrors.length > 0 ? " cascade-wizard__input--invalid" : ""}`}
                                      value={
                                        bulkTextBySemestre[semestre.clientId] ??
                                        ""
                                      }
                                      onChange={(e) => {
                                        const value = e.target.value;
                                        setBulkTextBySemestre((prev) => ({
                                          ...prev,
                                          [semestre.clientId]: value,
                                        }));
                                        if (
                                          bulkErrorsBySemestre[
                                            semestre.clientId
                                          ] !== undefined
                                        ) {
                                          setBulkErrorsBySemestre((prev) => {
                                            const next = { ...prev };
                                            delete next[semestre.clientId];
                                            return next;
                                          });
                                        }
                                      }}
                                      placeholder={
                                        "Algorithmique; 4\nBases de données; 3"
                                      }
                                      aria-invalid={bulkErrors.length > 0}
                                      aria-describedby={
                                        bulkErrors.length > 0
                                          ? `${bulkTextareaId}-errors`
                                          : undefined
                                      }
                                      disabled={isBusy}
                                    />
                                    {bulkErrors.length > 0 ? (
                                      <ul
                                        id={`${bulkTextareaId}-errors`}
                                        className="cascade-wizard__bulk-errors"
                                        role="alert"
                                      >
                                        {bulkErrors.map((err, errIdx) => (
                                          <li key={`${errIdx}-${err}`}>{err}</li>
                                        ))}
                                      </ul>
                                    ) : null}
                                    <div className="cascade-wizard__bulk-actions">
                                      <button
                                        type="button"
                                        className="page-shell__btn-sm"
                                        onClick={() =>
                                          setOpenBulkSemestreId(null)
                                        }
                                        disabled={isBusy}
                                      >
                                        Fermer
                                      </button>
                                      <button
                                        type="button"
                                        className="page-shell__btn-sm page-shell__action-btn--primary"
                                        onClick={() =>
                                          handleApplyBulkModules(
                                            filiere.clientId,
                                            semestre.clientId,
                                            semestre.modules,
                                          )
                                        }
                                        disabled={isBusy}
                                      >
                                        Ajouter les lignes
                                      </button>
                                    </div>
                                  </div>
                                ) : null}

                                {errors.semestreModules[semestre.clientId] ? (
                                  <div
                                    className="cascade-wizard__alert"
                                    role="alert"
                                  >
                                    {errors.semestreModules[semestre.clientId]}
                                  </div>
                                ) : null}

                                {semestre.modules.length === 0 ? (
                                  <button
                                    type="button"
                                    className="cascade-wizard__empty-action"
                                    onClick={() =>
                                      handleAddModule(
                                        filiere.clientId,
                                        semestre.clientId,
                                      )
                                    }
                                    disabled={isBusy}
                                  >
                                    Aucun module — cliquez ici pour ajouter un
                                    module
                                  </button>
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
                                          className="cascade-wizard__module-grid cascade-wizard__removable"
                                        >
                                          <div className="cascade-wizard__module-check">
                                            <input
                                              type="checkbox"
                                              className="cascade-wizard__checkbox"
                                              checked={selectedModuleIds.has(
                                                mod.clientId,
                                              )}
                                              onChange={() =>
                                                handleToggleModuleSelection(
                                                  mod.clientId,
                                                )
                                              }
                                              aria-label={`Sélectionner le module ${mod.nom.trim() || modIndex + 1}`}
                                              disabled={isBusy}
                                            />
                                          </div>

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
                                              aria-invalid={
                                                nameError !== undefined
                                              }
                                              aria-describedby={
                                                nameError
                                                  ? `${nomId}-error`
                                                  : undefined
                                              }
                                              disabled={isBusy}
                                            />
                                            {nameError ? (
                                              <span
                                                id={`${nomId}-error`}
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
                                                  {
                                                    coefficient: e.target.value,
                                                  },
                                                )
                                              }
                                              aria-invalid={
                                                coeffError !== undefined
                                              }
                                              aria-describedby={
                                                coeffError
                                                  ? `${coeffId}-error`
                                                  : undefined
                                              }
                                              disabled={isBusy}
                                            />
                                            {coeffError ? (
                                              <span
                                                id={`${coeffId}-error`}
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
                                                  {
                                                    professeurId:
                                                      e.target.value,
                                                  },
                                                )
                                              }
                                              disabled={
                                                isBusy || professeursLoading
                                              }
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
                                            className="cascade-wizard__remove-btn cascade-wizard__module-remove"
                                            aria-label="Supprimer le module"
                                            title="Supprimer le module"
                                            onClick={() =>
                                              handleRemoveModule(
                                                filiere.clientId,
                                                semestre.clientId,
                                                mod.clientId,
                                              )
                                            }
                                            disabled={isBusy}
                                          >
                                            <RemoveIcon />
                                          </button>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            );
                          })
                        )}
                      </div>
                    ))}
                  </div>
                </>
              ) : null}

              {step === 5 ? (
                <>
                  <div className="cascade-wizard__section-header">
                    <div>
                      <h3 className="cascade-wizard__section-title">
                        Récapitulatif avant création
                      </h3>
                      <p className="cascade-wizard__section-subtitle">
                        Vérifiez la hiérarchie complète de votre parcours avant
                        de valider la création.
                      </p>
                    </div>
                  </div>

                  {warnings.length > 0 ? (
                    <div
                      className="cascade-wizard__warning-callout"
                      role="note"
                    >
                      <div className="cascade-wizard__warning-callout-body">
                        <strong className="cascade-wizard__warning-callout-title">
                          {warnings.length} module
                          {warnings.length > 1 ? "s" : ""} sans professeur
                          assigné
                        </strong>
                        <p className="cascade-wizard__warning-callout-text">
                          L&apos;affectation d&apos;un professeur reste
                          optionnelle et pourra être complétée plus tard.
                        </p>
                      </div>
                      <button
                        type="button"
                        className="page-shell__btn-sm"
                        onClick={() => goToStep(4)}
                        disabled={isBusy}
                      >
                        Revenir aux modules
                      </button>
                    </div>
                  ) : null}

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
                            <span className="cascade-wizard__tree-tag">
                              Filière
                            </span>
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
                                        const hasWarning =
                                          warningsByModuleId.has(mod.clientId);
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
                                              ) : hasWarning ? (
                                                <span className="cascade-wizard__warning-pill">
                                                  Sans professeur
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
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={isConfirmAbandonOpen}
        onClose={() => setIsConfirmAbandonOpen(false)}
        onConfirm={handleConfirmAbandon}
        title="Abandonner la création ?"
        message="Vous avez des modifications non enregistrées. Voulez-vous vraiment fermer l'assistant et perdre votre saisie ?"
        confirmLabel="Abandonner"
        cancelLabel="Continuer la saisie"
      />
    </>
  );
}
