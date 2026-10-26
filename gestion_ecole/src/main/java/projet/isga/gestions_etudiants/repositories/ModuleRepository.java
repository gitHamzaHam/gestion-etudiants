package projet.isga.gestions_etudiants.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import projet.isga.gestions_etudiants.entities.Module;
import projet.isga.gestions_etudiants.entities.Semestre;

import java.util.List;


public interface ModuleRepository extends JpaRepository<Module, Long> {


    List<Module> findByNom(String nom);

    List<Module> findBySemestreId(Long idSemestre);

    boolean existsByNomAndSemestreId(String nom, Long semestreId);


    List<Module> findBySemestreFiliereId(Long idFiliere);
}
