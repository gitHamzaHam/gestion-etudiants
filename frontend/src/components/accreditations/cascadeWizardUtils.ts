import type { AccreditationCascadeRequest } from "../../types/ecole";

export type WizardStep = 1 | 2 | 3 | 4 | 5;

export const MAX_SEMESTRES_PER_FILIERE = 10;

export interface ModuleDraft {
  clientId: string;
  nom: string;
  coefficient: string;
  professeurId: string;
}

export interface SemestreDraft {
  clientId: string;
  nom: string;
  modules: ModuleDraft[];
}

export interface FiliereDraft {
  clientId: string;
  nom: string;
  semestres: SemestreDraft[];
}

export interface CascadeDraft {
  nom: string;
  description: string;
  dateDebut: string;
  dateFin: string;
  filieres: FiliereDraft[];
}

export interface StepErrors {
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

export interface WizardWarning {
  moduleClientId: string;
  filiereNom: string;
  semestreNom: string;
  moduleNom: string;
}

let nextClientId = 0;

export function createClientId(prefix: string): string {
  nextClientId += 1;
  return `${prefix}-${nextClientId}`;
}

export function createEmptyModule(): ModuleDraft {
  return {
    clientId: createClientId("mod"),
    nom: "",
    coefficient: "1",
    professeurId: "",
  };
}

export function createEmptySemestre(nom = ""): SemestreDraft {
  return {
    clientId: createClientId("sem"),
    nom,
    modules: [],
  };
}

export function createEmptyFiliere(): FiliereDraft {
  return {
    clientId: createClientId("fil"),
    nom: "",
    semestres: [],
  };
}

export function createInitialDraft(): CascadeDraft {
  return {
    nom: "",
    description: "",
    dateDebut: "",
    dateFin: "",
    filieres: [createEmptyFiliere()],
  };
}

export function createEmptyErrors(): StepErrors {
  return {
    filiereNames: {},
    filiereSemestres: {},
    semestreNames: {},
    semestreModules: {},
    moduleNames: {},
    moduleCoefficients: {},
  };
}

export function normalizeName(value: string): string {
  return value.trim().toLocaleLowerCase("fr");
}

export function hasUnsavedChanges(draft: CascadeDraft): boolean {
  if (
    draft.nom.trim() !== "" ||
    draft.description.trim() !== "" ||
    draft.dateDebut !== "" ||
    draft.dateFin !== ""
  ) {
    return true;
  }

  if (draft.filieres.length !== 1) {
    return true;
  }

  const [onlyFiliere] = draft.filieres;
  return onlyFiliere.nom.trim() !== "" || onlyFiliere.semestres.length > 0;
}

function cloneModule(mod: ModuleDraft): ModuleDraft {
  return {
    ...mod,
    clientId: createClientId("mod"),
  };
}

function cloneSemestre(semestre: SemestreDraft): SemestreDraft {
  return {
    clientId: createClientId("sem"),
    nom: semestre.nom,
    modules: semestre.modules.map(cloneModule),
  };
}

export function resizeFiliereSemestres(
  existing: readonly SemestreDraft[],
  targetCount: number,
): SemestreDraft[] {
  if (!Number.isFinite(targetCount)) {
    return [...existing];
  }

  const clampedCount = Math.max(
    1,
    Math.min(MAX_SEMESTRES_PER_FILIERE, Math.trunc(targetCount)),
  );

  if (clampedCount <= existing.length) {
    return existing.slice(0, clampedCount);
  }

  const result = [...existing];
  const existingNames = new Set(
    result.map((s) => normalizeName(s.nom)).filter(Boolean),
  );

  let nextNumber = 1;
  while (result.length < clampedCount) {
    let candidate = `S${nextNumber}`;
    while (existingNames.has(normalizeName(candidate))) {
      nextNumber += 1;
      candidate = `S${nextNumber}`;
    }
    existingNames.add(normalizeName(candidate));
    result.push(createEmptySemestre(candidate));
    nextNumber += 1;
  }

  return result;
}

export function applySemestresToAllFilieres(
  filieres: readonly FiliereDraft[],
  sourceFiliereId: string,
): FiliereDraft[] {
  const source = filieres.find((f) => f.clientId === sourceFiliereId);
  if (!source || source.semestres.length === 0) {
    return [...filieres];
  }

  return filieres.map((filiere) =>
    filiere.clientId === sourceFiliereId
      ? filiere
      : {
          ...filiere,
          semestres: source.semestres.map(cloneSemestre),
        },
  );
}

export function copySemestresFromFiliere(
  filieres: readonly FiliereDraft[],
  sourceFiliereId: string,
  targetFiliereId: string,
): FiliereDraft[] {
  if (sourceFiliereId === targetFiliereId) {
    return [...filieres];
  }

  const source = filieres.find((f) => f.clientId === sourceFiliereId);
  if (!source || source.semestres.length === 0) {
    return [...filieres];
  }

  return filieres.map((filiere) =>
    filiere.clientId === targetFiliereId
      ? {
          ...filiere,
          semestres: source.semestres.map(cloneSemestre),
        }
      : filiere,
  );
}

export function parseBulkModulesText(
  raw: string,
  existingModules: readonly ModuleDraft[],
): { modules: ModuleDraft[]; errors: string[] } {
  const lines = raw.split(/\r?\n/);
  const errors: string[] = [];
  const modules: ModuleDraft[] = [];
  const seenNames = new Set(
    existingModules.map((m) => normalizeName(m.nom)).filter(Boolean),
  );

  lines.forEach((line, index) => {
    const trimmed = line.trim();
    if (trimmed === "") {
      return;
    }

    const lineNumber = index + 1;
    const parts = trimmed.split(";");
    if (parts.length !== 2) {
      errors.push(
        `Ligne ${lineNumber} : format attendu « Nom; coefficient » (entier 1 à 8).`,
      );
      return;
    }

    const modName = parts[0].trim();
    const coeffRaw = parts[1].trim();
    const coeff = /^\d+$/.test(coeffRaw)
      ? Number.parseInt(coeffRaw, 10)
      : Number.NaN;

    if (
      modName === "" ||
      !Number.isInteger(coeff) ||
      coeff < 1 ||
      coeff > 8
    ) {
      errors.push(
        `Ligne ${lineNumber} : format attendu « Nom; coefficient » (entier 1 à 8).`,
      );
      return;
    }

    const normalized = normalizeName(modName);
    if (seenNames.has(normalized)) {
      errors.push(
        `Ligne ${lineNumber} : le module « ${modName} » existe déjà ou est en doublon.`,
      );
      return;
    }

    seenNames.add(normalized);
    modules.push({
      clientId: createClientId("mod"),
      nom: modName,
      coefficient: String(coeff),
      professeurId: "",
    });
  });

  if (modules.length === 0 && errors.length === 0) {
    errors.push(
      "Saisissez au moins un module au format « Nom; coefficient » (entier 1 à 8).",
    );
  }

  return { modules, errors };
}

function mergeModulesSkippingDuplicates(
  targetModules: readonly ModuleDraft[],
  incomingModules: readonly ModuleDraft[],
): ModuleDraft[] {
  const existingNames = new Set(
    targetModules.map((m) => normalizeName(m.nom)).filter(Boolean),
  );
  const appended: ModuleDraft[] = [];

  for (const mod of incomingModules) {
    const normalized = normalizeName(mod.nom);
    if (normalized !== "" && existingNames.has(normalized)) {
      continue;
    }
    if (normalized !== "") {
      existingNames.add(normalized);
    }
    appended.push(cloneModule(mod));
  }

  return appended.length > 0 ? [...targetModules, ...appended] : [...targetModules];
}

export function duplicateSelectedModulesToSemestres(
  filieres: readonly FiliereDraft[],
  sourceFiliereId: string,
  sourceSemestreId: string,
  selectedModuleIds: ReadonlySet<string>,
): FiliereDraft[] {
  const sourceFiliere = filieres.find((f) => f.clientId === sourceFiliereId);
  const sourceSemestre = sourceFiliere?.semestres.find(
    (s) => s.clientId === sourceSemestreId,
  );
  if (!sourceFiliere || !sourceSemestre) {
    return [...filieres];
  }

  const selectedModules = sourceSemestre.modules.filter((m) =>
    selectedModuleIds.has(m.clientId),
  );
  if (selectedModules.length === 0) {
    return [...filieres];
  }

  return filieres.map((filiere) =>
    filiere.clientId === sourceFiliereId
      ? {
          ...filiere,
          semestres: filiere.semestres.map((semestre) =>
            semestre.clientId === sourceSemestreId
              ? semestre
              : {
                  ...semestre,
                  modules: mergeModulesSkippingDuplicates(
                    semestre.modules,
                    selectedModules,
                  ),
                },
          ),
        }
      : filiere,
  );
}

export function copyModulesToOtherFilieres(
  filieres: readonly FiliereDraft[],
  sourceFiliereId: string,
  sourceSemestreId: string,
  semIndex: number,
  selectedModuleIds?: ReadonlySet<string>,
): FiliereDraft[] {
  const sourceFiliere = filieres.find((f) => f.clientId === sourceFiliereId);
  const sourceSemestre = sourceFiliere?.semestres.find(
    (s) => s.clientId === sourceSemestreId,
  );
  if (!sourceFiliere || !sourceSemestre) {
    return [...filieres];
  }

  const selectedInSemestre =
    selectedModuleIds && selectedModuleIds.size > 0
      ? sourceSemestre.modules.filter((m) => selectedModuleIds.has(m.clientId))
      : [];
  const modulesToCopy =
    selectedInSemestre.length > 0 ? selectedInSemestre : sourceSemestre.modules;

  if (modulesToCopy.length === 0) {
    return [...filieres];
  }

  const sourceNorm = normalizeName(sourceSemestre.nom);

  return filieres.map((filiere) => {
    if (filiere.clientId === sourceFiliereId || filiere.semestres.length === 0) {
      return filiere;
    }

    const matchByNameIndex =
      sourceNorm !== ""
        ? filiere.semestres.findIndex((s) => normalizeName(s.nom) === sourceNorm)
        : -1;
    const targetIndex =
      matchByNameIndex >= 0
        ? matchByNameIndex
        : semIndex < filiere.semestres.length
          ? semIndex
          : -1;

    if (targetIndex < 0) {
      return filiere;
    }

    return {
      ...filiere,
      semestres: filiere.semestres.map((semestre, index) =>
        index === targetIndex
          ? {
              ...semestre,
              modules: mergeModulesSkippingDuplicates(
                semestre.modules,
                modulesToCopy,
              ),
            }
          : semestre,
      ),
    };
  });
}

export function collectWizardWarnings(draft: CascadeDraft): WizardWarning[] {
  const warnings: WizardWarning[] = [];

  draft.filieres.forEach((filiere, fIndex) => {
    const filiereNom = filiere.nom.trim() || `Filière ${fIndex + 1}`;
    filiere.semestres.forEach((semestre, sIndex) => {
      const semestreNom = semestre.nom.trim() || `Semestre ${sIndex + 1}`;
      semestre.modules.forEach((mod, mIndex) => {
        if (mod.professeurId.trim() === "") {
          warnings.push({
            moduleClientId: mod.clientId,
            filiereNom,
            semestreNom,
            moduleNom: mod.nom.trim() || `Module ${mIndex + 1}`,
          });
        }
      });
    });
  });

  return warnings;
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

export function computeStepValidation(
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

      if (filiere.semestres.length > MAX_SEMESTRES_PER_FILIERE) {
        const msg = `La filière '${filiereLabel}' ne peut pas dépasser ${MAX_SEMESTRES_PER_FILIERE} semestres.`;
        errors.filiereSemestres[filiere.clientId] = msg;
        messages.push(msg);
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

  if (targetStep === 4) {
    currentDraft.filieres.forEach((filiere, filiereIndex) => {
      const filiereLabel =
        filiere.nom.trim() || `Filière ${filiereIndex + 1}`;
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

  return { errors, messages };
}

export function buildPayload(
  draft: CascadeDraft,
): AccreditationCascadeRequest {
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
