package projet.isga.gestions_etudiants.repositories;

import org.springframework.data.jpa.repository.JpaRepository;


import projet.isga.gestions_etudiants.entities.Filiere;

import java.util.List;


public interface FiliereRepository extends JpaRepository<Filiere, Long> {


    public Filiere findByNom(String nom);
    public List<Filiere> findByAccreditationId(long id);
}

