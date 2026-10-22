package projet.isga.gestion_profs.services;


import projet.isga.gestion_profs.entities.Professeur;

import  java.util.List;


public interface IProfesseurService extends IService<Professeur, Long> {

    List<Professeur> trouverParNom(String nom);
    List<Professeur> trouverParModuleId(Long idModule);
}
