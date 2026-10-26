package projet.isga.gestions_etudiants.services;


import org.springframework.stereotype.Service;
import projet.isga.gestions_etudiants.entities.Module;
import projet.isga.gestions_etudiants.repositories.ModuleRepository;

import java.util.List;


@Service
public class ModuleService implements IModuleService {

    private final ModuleRepository repository;

    public ModuleService(ModuleRepository repository) {
        this.repository = repository;
    }

    @Override
    public Module trouverParId(Long id) {
        return repository.findById(id).orElse(null);
    }

    @Override
    public Module ajouter(Module module) {

        // Vérification des champs obligatoires (nom)

        if (module.getNom() == null || module.getNom().trim().isEmpty()) {
            throw new IllegalArgumentException("Le nom du semestre est obligatoire");
        }

        // Filiere obligatoire pour un semestre

        if (module.getSemestre() == null || module.getSemestre().getId() == null) {
            throw new IllegalArgumentException("Le module doit obligatoirement être rattaché à un semestre");
        }

        // Nom unique par module

        boolean existeDeja = repository.existsByNomAndSemestreId(module.getNom(), module.getSemestre().getId());
        if (existeDeja) {
            throw new IllegalArgumentException("Le module '" + module.getNom() + "' existe déjà pour ce semestre.");
        }

        return repository.save(module);
    }

    @Override
    public List<Module> listerTout() {
        return repository.findAll();
    }

    @Override
    public void supprimer(Long id) {
        repository.deleteById(id);
    }

    @Override
    public List<Module> trouverParNom(String nom){
        return repository.findByNom(nom);
    }

    @Override
    public Module modifier(Module entity) {

        return repository.save(entity);
    }

    @Override
    public List<Module> trouverParSemestre(Long idSemestre) {
        return repository.findBySemestreId(idSemestre);
    }

    @Override
    public List<Module> trouverParFiliere(Long idFiliere){

        return repository.findBySemestreFiliereId(idFiliere);
    }


}
