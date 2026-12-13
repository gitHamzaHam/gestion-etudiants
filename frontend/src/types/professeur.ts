export type TypeContrat = "PERMANENT" | "TEMPORAIRE";

export interface Professeur {
  id: number;
  nom: string;
  prenom: string;
  nomComplet: string;
  email: string;
  telephone: string;
  typeContrat: TypeContrat;
}

export interface ProfesseurRequest {
  nom: string;
  prenom: string;
  email: string;
  telephone: string;
  typeContrat: TypeContrat;
}

export interface ModuleParcoursItem {
  id: number;
  nom: string;
  coefficient: number;
  semestreId: number;
  semestreNom: string;
  filiereId: number;
  filiereNom: string;
  accreditationId: number;
  accreditationNom: string;
  anneeAcademique: string | null;
  typeCours: string | null;
}

export interface SemestreParcours {
  id: number;
  nom: string;
  filiereId: number;
  filiereNom: string;
}

export interface FiliereParcours {
  id: number;
  nom: string;
  accreditationId: number;
  accreditationNom: string;
}

export interface AccreditationParcours {
  id: number;
  nom: string;
  description: string | null;
  dateDebut: string | null;
  dateFin: string | null;
}

export interface ProfesseurParcours {
  professeurId: number;
  professeurNomComplet: string;
  typeContrat: TypeContrat | string;
  modules: ModuleParcoursItem[];
  semestres: SemestreParcours[];
  filieres: FiliereParcours[];
  accreditations: AccreditationParcours[];
}

export interface AssignModuleRequest {
  professeurId: number;
  moduleId: number;
  anneeAcademique?: string;
  typeCours?: string;
}

export interface Affectation {
  id: number;
  professeurId: number;
  moduleId: number;
  anneeAcademique: string;
  typeCours: string;
}
