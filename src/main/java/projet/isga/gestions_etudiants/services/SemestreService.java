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
        // La fameuse règle métier
        if (semestre.getNom() == null || semestre.getNom().trim().isEmpty()) {
            throw new IllegalArgumentException("Le nom du semestre est obligatoire");
        }
        return repository.save(semestre);
    }

    @Override
    public List<Semestre> listerTout() {
        return repository.findAll();
    }

    @Override
    public Semestre trouverParId(Long id) {
        // orElse(null) renverra "null" proprement si l'ID n'est pas trouvé
        return repository.findById(id).orElse(null);
    }

    @Override
    public Semestre modifier(Semestre entity) {
        // En Spring Data JPA, "save" sert à la fois pour ajouter et pour modifier !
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