package projet.isga.gestions_etudiants.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import projet.isga.gestions_etudiants.entities.Filiere;

import java.util.List;

@Repository
public interface FiliereRepository extends JpaRepository<Filiere, Long> {

    List<Filiere> findByNom(String nom);

    List<Filiere> findByAccreditationId(Long idAccreditation);

    boolean existsByNomAndAccreditationId(String nom, Long idAccreditation);

    boolean existsByNomAndAccreditationIdAndIdNot(String nom, Long idAccreditation, Long id);
}
