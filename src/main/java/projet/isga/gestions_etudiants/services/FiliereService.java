package projet.isga.gestions_etudiants.services;

import org.springframework.stereotype.Service;
import projet.isga.gestions_etudiants.entities.Filiere;
import projet.isga.gestions_etudiants.repositories.FiliereRepository;

import java.util.List;

@Service
public class FiliereService implements IFiliereService {

    private final FiliereRepository repository;

    public FiliereService(FiliereRepository repository) {
        this.repository = repository;
    }

    // --- Les 5 méthodes héritées de IService ---

    @Override
    public Filiere ajouter(Filiere filiere) {
        return repository.save(filiere);
    }

    @Override
    public List<Filiere> listerTout() {
        return repository.findAll();
    }

    @Override
    public Filiere trouverParId(Long id) {
        // orElse(null) évite de faire planter l'application si l'ID n'existe pas
        return repository.findById(id).orElse(null);
    }

    @Override
    public Filiere modifier(Filiere filiere) {
        return repository.save(filiere);
    }

    @Override
    public void supprimer(Long id) {
        repository.deleteById(id);
    }

    // --- La méthode spécifique héritée de IFiliereService ---

    @Override
    public List<Filiere> trouverParAccreditation(Long idAccreditation) {
        return repository.findByAccreditationId(idAccreditation);
    }
}