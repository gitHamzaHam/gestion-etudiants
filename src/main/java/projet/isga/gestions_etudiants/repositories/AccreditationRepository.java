package projet.isga.gestions_etudiants.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import projet.isga.gestions_etudiants.entities.Accreditation;

import java.util.List;

@Repository
public interface AccreditationRepository extends JpaRepository<Accreditation, Long> {


    List<Accreditation> findByNom(String nom);

}