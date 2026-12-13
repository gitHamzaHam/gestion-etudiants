import { apiClient } from "./client";
import type {
  Affectation,
  AssignModuleRequest,
  Professeur,
  ProfesseurParcours,
  ProfesseurRequest,
} from "../types/professeur";

const PROFS_BASE = "/gestion-profs/api/professeurs";
const ENSEIGNEMENTS_BASE = "/gestion-enseignement/api/enseignements";

export const profsApi = {
  async getAll(signal?: AbortSignal): Promise<Professeur[]> {
    const { data } = await apiClient.get<Professeur[]>(PROFS_BASE, { signal });
    return data;
  },

  async getById(id: number, signal?: AbortSignal): Promise<Professeur> {
    const { data } = await apiClient.get<Professeur>(`${PROFS_BASE}/${id}`, {
      signal,
    });
    return data;
  },

  async searchByNom(nom: string, signal?: AbortSignal): Promise<Professeur[]> {
    const { data } = await apiClient.get<Professeur[]>(
      `${PROFS_BASE}/nom/${encodeURIComponent(nom.trim())}`,
      { signal },
    );
    return data;
  },

  async create(payload: ProfesseurRequest): Promise<Professeur> {
    const { data } = await apiClient.post<Professeur>(PROFS_BASE, payload);
    return data;
  },

  async update(id: number, payload: ProfesseurRequest): Promise<Professeur> {
    const { data } = await apiClient.put<Professeur>(
      `${PROFS_BASE}/${id}`,
      payload,
    );
    return data;
  },

  async remove(id: number): Promise<void> {
    await apiClient.delete(`${PROFS_BASE}/${id}`);
  },

  async getParcours(
    professeurId: number,
    signal?: AbortSignal,
  ): Promise<ProfesseurParcours> {
    const { data } = await apiClient.get<ProfesseurParcours>(
      `${ENSEIGNEMENTS_BASE}/professeur/${professeurId}/parcours`,
      { signal },
    );
    return data;
  },

  async assignProfesseur(payload: AssignModuleRequest): Promise<Affectation> {
    const { data } = await apiClient.put<Affectation>(
      `${ENSEIGNEMENTS_BASE}/assign`,
      payload,
    );
    return data;
  },

  async unassignModule(moduleId: number): Promise<void> {
    const { data } = await apiClient.get<Affectation[]>(
      `${ENSEIGNEMENTS_BASE}/module/${moduleId}`,
    );
    if (data.length === 0) {
      return;
    }
    await Promise.all(
      data.map((aff) => apiClient.delete(`${ENSEIGNEMENTS_BASE}/${aff.id}`)),
    );
  },
};
