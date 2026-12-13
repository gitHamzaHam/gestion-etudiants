package projet.isga.gestions_etudiants.repositories;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import projet.isga.gestions_etudiants.entities.Module;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface ModuleRepository extends JpaRepository<Module, Long> {

    @Override
    @EntityGraph(attributePaths = {"semestre", "semestre.filiere", "semestre.filiere.accreditation"})
    List<Module> findAll();

    @Override
    @EntityGraph(attributePaths = {"semestre", "semestre.filiere", "semestre.filiere.accreditation"})
    Optional<Module> findById(Long id);

    @EntityGraph(attributePaths = {"semestre", "semestre.filiere", "semestre.filiere.accreditation"})
    List<Module> findByNom(String nom);

    @EntityGraph(attributePaths = {"semestre", "semestre.filiere", "semestre.filiere.accreditation"})
    List<Module> findByNomContainingIgnoreCase(String nom);

    @EntityGraph(attributePaths = {"semestre", "semestre.filiere", "semestre.filiere.accreditation"})
    List<Module> findBySemestreId(Long idSemestre);

    @EntityGraph(attributePaths = {"semestre", "semestre.filiere", "semestre.filiere.accreditation"})
    List<Module> findByNomContainingIgnoreCaseAndSemestreId(String nom, Long idSemestre);

    @EntityGraph(attributePaths = {"semestre", "semestre.filiere", "semestre.filiere.accreditation"})
    List<Module> findByIdIn(Collection<Long> ids);

    @EntityGraph(attributePaths = {"semestre", "semestre.filiere", "semestre.filiere.accreditation"})
    @Query("select m from Module m join m.semestre s where s.filiere.id = :idFiliere")
    List<Module> findByFiliereId(@Param("idFiliere") Long idFiliere);

    boolean existsByNomAndSemestreId(String nom, Long idSemestre);

    boolean existsByNomAndSemestreIdAndIdNot(String nom, Long idSemestre, Long id);
}
