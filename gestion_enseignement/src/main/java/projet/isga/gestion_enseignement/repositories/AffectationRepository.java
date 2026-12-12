package projet.isga.gestion_enseignement.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import projet.isga.gestion_enseignement.entities.Affectation;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface AffectationRepository extends JpaRepository<Affectation, Long> {

    List<Affectation> findByProfesseurId(Long idProfesseur);

    List<Affectation> findByModuleId(Long idModule);

    List<Affectation> findByModuleIdIn(Collection<Long> moduleIds);

    boolean existsByProfesseurIdAndModuleId(Long professeurId, Long moduleId);

    boolean existsByProfesseurIdAndModuleIdAndIdNot(Long professeurId, Long moduleId, Long id);

    Optional<Affectation> findByProfesseurIdAndModuleId(Long professeurId, Long moduleId);

    void deleteByModuleIdAndProfesseurIdNot(Long moduleId, Long professeurId);
}
