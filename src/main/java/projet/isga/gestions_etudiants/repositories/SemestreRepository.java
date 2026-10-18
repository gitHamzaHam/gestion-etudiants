package projet.isga.gestions_etudiants.repositories;

import org.springframework.stereotype.Repository;
import projet.isga.gestions_etudiants.entities.Semestre;
import org.springframework.data.jpa.repository.JpaRepository;

import  java.util.List;

@Repository
public interface SemestreRepository extends JpaRepository<Semestre, Long> {
    List<Semestre> findByFiliereId(Long idFiliere);
}
