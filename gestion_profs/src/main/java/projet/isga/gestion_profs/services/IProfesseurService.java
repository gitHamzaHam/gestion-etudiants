package projet.isga.gestion_profs.services;

import projet.isga.gestion_profs.dtos.ProfesseurRequestDTO;
import projet.isga.gestion_profs.dtos.ProfesseurResponseDTO;

import java.util.List;

public interface IProfesseurService {

    ProfesseurResponseDTO ajouter(ProfesseurRequestDTO request);

    List<ProfesseurResponseDTO> listerTout();

    ProfesseurResponseDTO trouverParId(Long id);

    ProfesseurResponseDTO modifier(Long id, ProfesseurRequestDTO request);

    void supprimer(Long id);

    List<ProfesseurResponseDTO> trouverParNom(String nom);

    List<ProfesseurResponseDTO> trouverParIds(List<Long> ids);
}
