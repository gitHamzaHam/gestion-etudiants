package projet.isga.gestions_etudiants.repositories;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import projet.isga.gestions_etudiants.entities.Semestre;

import java.util.List;
import java.util.Optional;

@Repository
public interface SemestreRepository extends JpaRepository<Semestre, Long> {

    // Les modules sont exposés dans le JSON : on les charge avec la requête principale (pas de N+1).

    @Override
    @EntityGraph(attributePaths = {"modules", "filiere", "filiere.accreditation"})
    List<Semestre> findAll();

    @Override
    @EntityGraph(attributePaths = {"modules", "filiere", "filiere.accreditation"})
    Optional<Semestre> findById(Long id);

    @EntityGraph(attributePaths = {"modules", "filiere", "filiere.accreditation"})
    List<Semestre> findByFiliereId(Long idFiliere);

    @EntityGraph(attributePaths = {"modules", "filiere", "filiere.accreditation"})
    List<Semestre> findByNomAndFiliereId(String nom, Long idFiliere);

    boolean existsByNomAndFiliereId(String nom, Long idFiliere);

    boolean existsByNomAndFiliereIdAndIdNot(String nom, Long idFiliere, Long id);
}
