export interface IdRef {
  id: number;
}

export interface Module {
  id: number;
  nom: string;
  coefficient: number;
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
}

export interface ModuleUpdatePayload {
  nom: string;
  coefficient: number;
  semestre?: IdRef;
}
