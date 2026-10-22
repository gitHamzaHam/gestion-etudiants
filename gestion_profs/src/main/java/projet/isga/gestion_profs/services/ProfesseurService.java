package projet.isga.gestion_profs.services;


import org.springframework.stereotype.Service;
import projet.isga.gestion_profs.entities.Professeur;
import projet.isga.gestion_profs.repositories.ProfesseurRepository;


import java.util.List;

@Service
public class ProfesseurService implements IProfesseurService {

    private final ProfesseurRepository repository;

    public ProfesseurService(ProfesseurRepository repository) {
        this.repository = repository;
    }

    @Override
    public Professeur ajouter(Professeur professeur) {
// Vérification des champs obligatoires (nom)
        if (professeur.getNom() == null || professeur.getNom().trim().isEmpty()) {
            throw new IllegalArgumentException("Le nom du professeur est obligatoire");
        }
        return repository.save(professeur);
    }

    @Override
    public List<Professeur> listerTout() {
        return repository.findAll();
    }

    @Override
    public Professeur trouverParId(Long id) {

        return repository.findById(id).orElse(null);
    }

    @Override
    public Professeur modifier(Professeur entity) {

        return repository.save(entity);
    }

    @Override
    public void supprimer(Long id) {

        repository.deleteById(id);
    }

    @Override
    public List<Professeur> trouverParNom(String nom) {

        return repository.findByNom(nom);

    }
    @Override
    public List<Professeur> trouverParModuleId(Long idModule) {

        return repository.findByModuleId(idModule);

    }


}
