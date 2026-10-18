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




    @Override
    public List<Filiere> trouverParAccreditation(Long idAccreditation) {
        return repository.findByAccreditationId(idAccreditation);
    }
}