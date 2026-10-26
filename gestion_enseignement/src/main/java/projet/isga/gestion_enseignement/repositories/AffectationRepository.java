package projet.isga.gestion_enseignement.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import projet.isga.gestion_enseignement.entities.Affectation;

import java.util.List;

public interface AffectationRepository extends JpaRepository<Affectation, Long> {

    List<Affectation> findByProfesseurId(Long idProfesseur);
    List<Affectation> findByModuleId(Long idModule);
}
