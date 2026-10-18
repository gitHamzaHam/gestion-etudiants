package projet.isga.gestions_etudiants.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import projet.isga.gestions_etudiants.entities.Module;



public interface ModuleRepository extends JpaRepository<Module, Long> {


}
