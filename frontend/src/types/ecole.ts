import type { TypeContrat } from "./professeur";

export interface IdRef {
  id: number;
}

export interface Module {
  id: number;
  nom: string;
  coefficient: number;
  semestreId?: number | null;
  semestreNom?: string | null;
  filiereId?: number | null;
  filiereNom?: string | null;
  accreditationId?: number | null;
  accreditationNom?: string | null;
  professeurId?: number | null;
  professeurNomComplet?: string | null;
  professeurTypeContrat?: TypeContrat | null;
}

export interface Semestre {
  id: number;
  nom: string;
  modules: Module[];
}

export interface Filiere {
  id: number;
  nom: string;
}

export interface Accreditation {
  id: number;
  nom: string;
  description: string;
  dateDebut: string;
  dateFin: string;
  filieres: Filiere[];
}

export interface AccreditationPayload {
  nom: string;
  description: string;
  dateDebut: string;
  dateFin: string;
}

export interface FiliereCreatePayload {
  nom: string;
  accreditation: IdRef;
}

export interface FiliereUpdatePayload {
  nom: string;
  accreditation?: IdRef;
}

export interface SemestreCreatePayload {
  nom: string;
  filiere: IdRef;
}

export interface SemestreUpdatePayload {
  nom: string;
  filiere?: IdRef;
}

export interface ModuleCreatePayload {
  nom: string;
  coefficient: number;
  semestre: IdRef;
  professeurId?: number | null;
}

export interface ModuleUpdatePayload {
  nom: string;
  coefficient: number;
  semestre?: IdRef;
  professeurId?: number | null;
}

export interface ModuleCascadeRequest {
  nom: string;
  coefficient: number;
  professeurId?: number | null;
}

export interface SemestreCascadeRequest {
  nom: string;
  modules: ModuleCascadeRequest[];
}

export interface FiliereCascadeRequest {
  nom: string;
  semestres: SemestreCascadeRequest[];
}

export interface AccreditationCascadeRequest {
  nom: string;
  description: string;
  dateDebut: string;
  dateFin: string;
  filieres: FiliereCascadeRequest[];
}

export interface ModuleCascadeResponse {
  id: number;
  nom: string;
  coefficient: number;
  professeurId?: number | null;
}

export interface SemestreCascadeResponse {
  id: number;
  nom: string;
  modules: ModuleCascadeResponse[];
}

export interface FiliereCascadeResponse {
  id: number;
  nom: string;
  semestres: SemestreCascadeResponse[];
}

export interface AccreditationCascadeResponse {
  id: number;
  nom: string;
  description: string;
  dateDebut: string;
  dateFin: string;
  filieresCount: number;
  semestresCount: number;
  modulesCount: number;
  filieres: FiliereCascadeResponse[];
}
