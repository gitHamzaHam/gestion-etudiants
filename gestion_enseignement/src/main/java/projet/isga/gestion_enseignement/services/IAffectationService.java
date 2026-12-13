package projet.isga.gestion_enseignement.services;

import projet.isga.gestion_enseignement.dto.AffectationRequestDTO;
import projet.isga.gestion_enseignement.dto.AffectationResponseDTO;
import projet.isga.gestion_enseignement.dto.ModuleProfesseurDTO;
import projet.isga.gestion_enseignement.dto.ProfesseurParcoursResponseDTO;
import projet.isga.gestion_enseignement.entities.Affectation;

import java.util.List;

public interface IAffectationService {

    Affectation creerAffectation(AffectationRequestDTO request);

    List<Affectation> creerEnBatch(List<AffectationRequestDTO> requests);

    Affectation assignerProfesseurAuModule(AffectationRequestDTO request);

    List<Affectation> afficherTout();

    List<Affectation> trouverParProfesseur(Long professeurId);

    List<Affectation> trouverParModule(Long moduleId);

    Affectation updateAffectation(Long id, AffectationRequestDTO request);

    Affectation trouverParId(Long id);

    void supprimerAffectation(Long id);

    AffectationResponseDTO getAffectationComplete(Long id);

    List<ModuleProfesseurDTO> trouverProfesseursParModules(List<Long> moduleIds);

    ProfesseurParcoursResponseDTO getParcoursProfesseur(Long professeurId);
}
