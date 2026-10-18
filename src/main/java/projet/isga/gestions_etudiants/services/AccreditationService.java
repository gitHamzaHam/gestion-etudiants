package projet.isga.gestions_etudiants.services;

import org.springframework.stereotype.Service;
import projet.isga.gestions_etudiants.entities.Accreditation;
import projet.isga.gestions_etudiants.repositories.AccreditationRepository;

import java.util.List;

@Service
public class AccreditationService implements IAccreditationService {

    private final AccreditationRepository repository;

    public AccreditationService(AccreditationRepository repository) {
        this.repository = repository;
    }

    @Override
    public Accreditation ajouter(Accreditation accreditation) {
        // La fameuse règle métier
        if (accreditation.getNom() == null || accreditation.getNom().trim().isEmpty()) {
            throw new IllegalArgumentException("Le nom de l'accréditation est obligatoire");
        }
        return repository.save(accreditation);
    }

    @Override
    public List<Accreditation> listerTout() {
        return repository.findAll();
    }

    @Override
    public Accreditation trouverParId(Long id) {
        // orElse(null) renverra "null" proprement si l'ID n'est pas trouvé
        return repository.findById(id).orElse(null);
    }

    @Override
    public Accreditation modifier(Accreditation entity) {
        // En Spring Data JPA, "save" sert à la fois pour ajouter et pour modifier !
        return repository.save(entity);
    }

    @Override
    public void supprimer(Long id) {
        // On supprime grâce à l'ID
        repository.deleteById(id);
    }

    @Override
    public List<Accreditation> trouverParNom(String nom) {
        // Attention : pour que cela fonctionne, vous devez ajouter la méthode
        // List<Accreditation> findByNom(String nom);
        // dans votre interface AccreditationRepository !
        return repository.findByNom(nom);
    }
}