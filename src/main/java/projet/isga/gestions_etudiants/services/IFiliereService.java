package projet.isga.gestions_etudiants.services;

import projet.isga.gestions_etudiants.entities.Filiere;
import java.util.List;

public interface IFiliereService extends IService<Filiere, Long> {

    List<Filiere> trouverParNom(String nom);
    List<Filiere> trouverParAccreditation(Long idAccreditation);


}