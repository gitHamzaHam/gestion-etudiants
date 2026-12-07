package projet.isga.gestions_etudiants.services;

import projet.isga.gestions_etudiants.entities.Module;

import java.util.List;

public interface IModuleService extends IService<Module, Long> {

    List<Module> trouverParNom(String nom);

    List<Module> trouverParSemestre(Long idSemestre);

    List<Module> trouverParFiliere(Long idFiliere);
}
