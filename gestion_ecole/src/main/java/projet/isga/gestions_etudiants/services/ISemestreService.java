package projet.isga.gestions_etudiants.services;

import projet.isga.gestions_etudiants.entities.Semestre;

import java.util.List;

public interface ISemestreService extends IService<Semestre, Long> {

    List<Semestre> trouverParFiliereId(Long idFiliere);

    List<Semestre> trouverParNom(String nom, Long idFiliere);
}
