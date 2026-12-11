import { apiClient } from "./client";
import type {
  Accreditation,
  AccreditationCascadeRequest,
  AccreditationCascadeResponse,
  AccreditationPayload,
  Filiere,
  FiliereCreatePayload,
  FiliereUpdatePayload,
  Module,
  ModuleCreatePayload,
  ModuleUpdatePayload,
  Semestre,
  SemestreCreatePayload,
  SemestreUpdatePayload,
} from "../types/ecole";

const ACCREDITATIONS_BASE = "/gestion-ecole/api/accreditations";
const FILIERES_BASE = "/gestion-ecole/api/filieres";
const SEMESTRES_BASE = "/gestion-ecole/api/semestres";
const MODULES_BASE = "/gestion-ecole/api/modules";

export async function checkAccreditationNameExists(
  nom: string,
): Promise<boolean> {
  const { data } = await apiClient.get<{ exists: boolean }>(
    `${ACCREDITATIONS_BASE}/exists`,
    { params: { nom: nom.trim() } },
  );
  return data.exists === true;
}

export async function createAccreditationCascade(
  payload: AccreditationCascadeRequest,
): Promise<AccreditationCascadeResponse> {
  const { data } = await apiClient.post<AccreditationCascadeResponse>(
    `${ACCREDITATIONS_BASE}/cascade`,
    payload,
  );
  return data;
}

export const accreditationApi = {
  async getAll(signal?: AbortSignal): Promise<Accreditation[]> {
    const { data } = await apiClient.get<Accreditation[]>(ACCREDITATIONS_BASE, {
      signal,
    });
    return data;
  },

  async getById(id: number, signal?: AbortSignal): Promise<Accreditation> {
    const { data } = await apiClient.get<Accreditation>(
      `${ACCREDITATIONS_BASE}/${id}`,
      { signal },
    );
    return data;
  },

  async searchByNom(
    nom: string,
    signal?: AbortSignal,
  ): Promise<Accreditation[]> {
    const { data } = await apiClient.get<Accreditation[]>(
      `${ACCREDITATIONS_BASE}/recherche`,
      { params: { nom }, signal },
    );
    return data;
  },

  async create(payload: AccreditationPayload): Promise<Accreditation> {
    const { data } = await apiClient.post<Accreditation>(
      ACCREDITATIONS_BASE,
      payload,
    );
    return data;
  },

  createCascade: createAccreditationCascade,
  checkExists: checkAccreditationNameExists,

  async update(
    id: number,
    payload: AccreditationPayload,
  ): Promise<Accreditation> {
    const { data } = await apiClient.put<Accreditation>(
      `${ACCREDITATIONS_BASE}/${id}`,
      payload,
    );
    return data;
  },

  async remove(id: number): Promise<void> {
    await apiClient.delete(`${ACCREDITATIONS_BASE}/${id}`);
  },
};

export const filiereApi = {
  async getAll(signal?: AbortSignal): Promise<Filiere[]> {
    const { data } = await apiClient.get<Filiere[]>(FILIERES_BASE, { signal });
    return data;
  },

  async getById(id: number, signal?: AbortSignal): Promise<Filiere> {
    const { data } = await apiClient.get<Filiere>(`${FILIERES_BASE}/${id}`, {
      signal,
    });
    return data;
  },

  async searchByNom(nom: string, signal?: AbortSignal): Promise<Filiere[]> {
    const { data } = await apiClient.get<Filiere[]>(
      `${FILIERES_BASE}/recherche`,
      { params: { nom }, signal },
    );
    return data;
  },

  async getByAccreditation(
    accreditationId: number,
    signal?: AbortSignal,
  ): Promise<Filiere[]> {
    const { data } = await apiClient.get<Filiere[]>(
      `${FILIERES_BASE}/accreditation/${accreditationId}`,
      { signal },
    );
    return data;
  },

  async create(payload: FiliereCreatePayload): Promise<Filiere> {
    const { data } = await apiClient.post<Filiere>(FILIERES_BASE, payload);
    return data;
  },

  async update(id: number, payload: FiliereUpdatePayload): Promise<Filiere> {
    const { data } = await apiClient.put<Filiere>(
      `${FILIERES_BASE}/${id}`,
      payload,
    );
    return data;
  },

  async remove(id: number): Promise<void> {
    await apiClient.delete(`${FILIERES_BASE}/${id}`);
  },
};

export const semestreApi = {
  async getAll(signal?: AbortSignal): Promise<Semestre[]> {
    const { data } = await apiClient.get<Semestre[]>(SEMESTRES_BASE, {
      signal,
    });
    return data;
  },

  async getById(id: number, signal?: AbortSignal): Promise<Semestre> {
    const { data } = await apiClient.get<Semestre>(`${SEMESTRES_BASE}/${id}`, {
      signal,
    });
    return data;
  },

  async getByFiliere(
    filiereId: number,
    signal?: AbortSignal,
  ): Promise<Semestre[]> {
    const { data } = await apiClient.get<Semestre[]>(
      `${SEMESTRES_BASE}/filiere/${filiereId}`,
      { signal },
    );
    return data;
  },

  async searchByNomAndFiliere(
    nom: string,
    idFiliere: number,
    signal?: AbortSignal,
  ): Promise<Semestre[]> {
    const { data } = await apiClient.get<Semestre[]>(
      `${SEMESTRES_BASE}/recherche`,
      { params: { nom, idFiliere }, signal },
    );
    return data;
  },

  async create(payload: SemestreCreatePayload): Promise<Semestre> {
    const { data } = await apiClient.post<Semestre>(SEMESTRES_BASE, payload);
    return data;
  },

  async update(id: number, payload: SemestreUpdatePayload): Promise<Semestre> {
    const { data } = await apiClient.put<Semestre>(
      `${SEMESTRES_BASE}/${id}`,
      payload,
    );
    return data;
  },

  async remove(id: number): Promise<void> {
    await apiClient.delete(`${SEMESTRES_BASE}/${id}`);
  },
};

export const moduleApi = {
  async getAll(signal?: AbortSignal): Promise<Module[]> {
    const { data } = await apiClient.get<Module[]>(MODULES_BASE, { signal });
    return data;
  },

  async getById(id: number, signal?: AbortSignal): Promise<Module> {
    const { data } = await apiClient.get<Module>(`${MODULES_BASE}/${id}`, {
      signal,
    });
    return data;
  },

  async getBySemestre(
    semestreId: number,
    signal?: AbortSignal,
  ): Promise<Module[]> {
    const { data } = await apiClient.get<Module[]>(
      `${MODULES_BASE}/semestre/${semestreId}`,
      { signal },
    );
    return data;
  },

  async getByFiliere(
    filiereId: number,
    signal?: AbortSignal,
  ): Promise<Module[]> {
    const { data } = await apiClient.get<Module[]>(
      `${MODULES_BASE}/filiere/${filiereId}`,
      { signal },
    );
    return data;
  },

  async create(payload: ModuleCreatePayload): Promise<Module> {
    const { data } = await apiClient.post<Module>(MODULES_BASE, payload);
    return data;
  },

  async update(id: number, payload: ModuleUpdatePayload): Promise<Module> {
    const { data } = await apiClient.put<Module>(
      `${MODULES_BASE}/${id}`,
      payload,
    );
    return data;
  },

  async remove(id: number): Promise<void> {
    await apiClient.delete(`${MODULES_BASE}/${id}`);
  },
};
