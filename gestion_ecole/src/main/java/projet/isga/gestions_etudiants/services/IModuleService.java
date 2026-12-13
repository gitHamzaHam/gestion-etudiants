package projet.isga.gestions_etudiants.services;

import projet.isga.gestions_etudiants.dtos.ModuleRequestDTO;
import projet.isga.gestions_etudiants.dtos.ModuleResponseDTO;
import projet.isga.gestions_etudiants.entities.Module;

import java.util.List;

public interface IModuleService extends IService<Module, Long> {

    ModuleResponseDTO creer(ModuleRequestDTO request);

    ModuleResponseDTO modifier(Long id, ModuleRequestDTO request);

    List<ModuleResponseDTO> listerToutEnrichi();

    ModuleResponseDTO trouverParIdEnrichi(Long id);

    List<ModuleResponseDTO> rechercherEnrichi(String nom, Long semestreId);

    List<ModuleResponseDTO> trouverParSemestreEnrichi(Long idSemestre);

    List<ModuleResponseDTO> trouverParFiliereEnrichi(Long idFiliere);

    List<ModuleResponseDTO> trouverParIdsPourParcours(List<Long> ids);

    List<Module> trouverParNom(String nom);

    List<Module> trouverParSemestre(Long idSemestre);

    List<Module> trouverParFiliere(Long idFiliere);
}
