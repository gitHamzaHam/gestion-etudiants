package projet.isga.gestion_profs.repositories;


import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import projet.isga.gestion_profs.entities.Professeur;



import java.util.List;

@Repository
public interface ProfesseurRepository extends JpaRepository<Professeur, Long> {

    List<Professeur> findByNom(String nom);
    List<Professeur> findByModuleId(Long idModule);

}
