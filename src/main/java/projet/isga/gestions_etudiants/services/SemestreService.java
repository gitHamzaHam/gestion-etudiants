package projet.isga.gestions_etudiants.services;

import org.springframework.stereotype.Service;
import projet.isga.gestions_etudiants.entities.Semestre;
import projet.isga.gestions_etudiants.repositories.SemestreRepository;

import java.util.List;

@Service

public class SemestreService implements ISemestreService {

    private final SemestreRepository repository;

    public SemestreService(SemestreRepository repository) {
        this.repository = repository;
    }

    @Override
    public Semestre ajouter(Semestre semestre) {

        // Vérification des champs obligatoires (nom)

        if (semestre.getNom() == null || semestre.getNom().trim().isEmpty()) {
            throw new IllegalArgumentException("Le nom du semestre est obligatoire");
        }

        // Filiere obligatoire pour un semestre

        if (semestre.getFiliere() == null || semestre.getFiliere().getId() == null) {
            throw new IllegalArgumentException("Le semestre doit obligatoirement être rattaché à une filière");
        }

        // Nom unique par filiere

        boolean existeDeja = repository.existsByNomAndFiliereId(semestre.getNom(), semestre.getFiliere().getId());
        if (existeDeja) {
            throw new IllegalArgumentException("Le semestre '" + semestre.getNom() + "' existe déjà pour cette filière.");
        }

        return repository.save(semestre);
    }

    @Override
    public List<Semestre> listerTout() {
        return repository.findAll();
    }

    @Override
    public List<Semestre> trouverParNom(String nom, Long idFiliere) {
        return repository.findByNom(nom, idFiliere);
    }

    @Override
    public Semestre trouverParId(Long id) {

        return repository.findById(id).orElse(null);
    }

    @Override
    public Semestre modifier(Semestre entity) {

        return repository.save(entity);
    }

    @Override
    public void supprimer(Long id) {
        // On supprime grâce à l'ID
        repository.deleteById(id);
    }

    @Override
    public List<Semestre> trouverParFiliereId(long idFiliere) {

        return repository.findByFiliereId(idFiliere);
    }
}