package projet.isga.gestions_etudiants.repositories;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import projet.isga.gestions_etudiants.entities.Accreditation;

import java.util.List;
import java.util.Optional;

@Repository
public interface AccreditationRepository extends JpaRepository<Accreditation, Long> {

    // Les filières sont exposées dans le JSON : on les charge avec la requête principale (1 seule requête, pas de N+1).

    @Override
    @EntityGraph(attributePaths = "filieres")
    List<Accreditation> findAll();

    @Override
    @EntityGraph(attributePaths = "filieres")
    Optional<Accreditation> findById(Long id);

    @EntityGraph(attributePaths = "filieres")
    List<Accreditation> findByNom(String nom);

    boolean existsByNom(String nom);

    boolean existsByNomAndIdNot(String nom, Long id);

    boolean existsByNomIgnoreCase(String nom);

    boolean existsByNomIgnoreCaseAndIdNot(String nom, Long id);
}
