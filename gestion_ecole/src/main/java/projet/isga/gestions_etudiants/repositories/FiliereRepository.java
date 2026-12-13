package projet.isga.gestions_etudiants.repositories;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import projet.isga.gestions_etudiants.entities.Filiere;

import java.util.List;
import java.util.Optional;

@Repository
public interface FiliereRepository extends JpaRepository<Filiere, Long> {

    @Override
    @EntityGraph(attributePaths = "accreditation")
    List<Filiere> findAll();

    @Override
    @EntityGraph(attributePaths = "accreditation")
    Optional<Filiere> findById(Long id);

    @EntityGraph(attributePaths = "accreditation")
    List<Filiere> findByNom(String nom);

    @EntityGraph(attributePaths = "accreditation")
    List<Filiere> findByAccreditationId(Long idAccreditation);

    boolean existsByNomAndAccreditationId(String nom, Long idAccreditation);

    boolean existsByNomAndAccreditationIdAndIdNot(String nom, Long idAccreditation, Long id);
}
