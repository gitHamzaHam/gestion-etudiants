package projet.isga.gestions_etudiants.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import projet.isga.gestions_etudiants.entities.Module;

import java.util.List;

@Repository
public interface ModuleRepository extends JpaRepository<Module, Long> {

    List<Module> findByNom(String nom);

    List<Module> findBySemestreId(Long idSemestre);

    // Jointure explicite module -> semestre : une seule requête (le semestre n'est pas exposé dans le JSON).
    @Query("select m from Module m join m.semestre s where s.filiere.id = :idFiliere")
    List<Module> findByFiliereId(@Param("idFiliere") Long idFiliere);

    boolean existsByNomAndSemestreId(String nom, Long idSemestre);

    boolean existsByNomAndSemestreIdAndIdNot(String nom, Long idSemestre, Long id);
}
