package projet.isga.gestion_enseignement.services;

import jakarta.validation.Valid;

import projet.isga.gestion_enseignement.dto.AffectationResponseDTO;
import projet.isga.gestion_enseignement.entities.Affectation;
import java.util.List;

public interface IAffectationService {

    Affectation creerAffectation(Affectation affectation);

    List<Affectation> afficherTout();

    List<Affectation> trouverParProfesseur(Long professeurId);

    List<Affectation> trouverParModule(Long moduleId);

    Affectation updateAffectation(Long id, @Valid Affectation affectation);

    Affectation trouverParId(Long id);

    void supprimerAffectation(Long id);

    AffectationResponseDTO getAffectationComplete(Long id);
}
