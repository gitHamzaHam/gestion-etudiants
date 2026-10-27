package projet.isga.gestions_etudiants.services;

import org.springframework.stereotype.Service;
import projet.isga.gestions_etudiants.entities.Accreditation;
import projet.isga.gestions_etudiants.repositories.AccreditationRepository;
import projet.isga.gestions_etudiants.services.IService;


import java.util.List;

@Service
public class AccreditationService implements IAccreditationService {

    private final AccreditationRepository repository;

    public AccreditationService(AccreditationRepository repository) {
        this.repository = repository;
    }

    @Override
    public Accreditation ajouter(Accreditation accreditation) {

// Vérification des champs obligatoires (nom)
        if (accreditation.getNom() == null || accreditation.getNom().trim().isEmpty()) {
            throw new IllegalArgumentException("Le nom de l'accréditation est obligatoire");
        }
// Nom unique
        List<Accreditation> existantes = repository.findByNom(accreditation.getNom());
        if (!existantes.isEmpty()) {
            throw new IllegalArgumentException("Un accreditation avec ce nom existe déjà");
        }

        if (accreditation.getDescription() == null || accreditation.getDescription().trim().isEmpty()) {
            throw new IllegalArgumentException("La description de l'accréditation est obligatoire");
        }

        if (accreditation.getDateDebut() == null || accreditation.getDateDebut().trim().isEmpty()) {
            throw new IllegalArgumentException("La date de début est obligatoire");
        }


        if (accreditation.getDateFin() == null || accreditation.getDateFin().trim().isEmpty()) {
            throw new IllegalArgumentException("La date de fin est obligatoire");
        }


        if (accreditation.getDateDebut().compareTo(accreditation.getDateFin()) > 0) {
            throw new IllegalArgumentException("La date de début ne peut pas être ultérieure à la date de fin");
        }





        return repository.save(accreditation);
    }

    @Override
    public List<Accreditation> listerTout() {
        return repository.findAll();
    }

    @Override
    public Accreditation trouverParId(Long id) {

        return repository.findById(id).orElse(null);
    }

    @Override
    public Accreditation modifier(Accreditation entity) {

        return repository.save(entity);
    }

    @Override
    public void supprimer(Long id) {

        repository.deleteById(id);
    }

    @Override
    public List<Accreditation> trouverParNom(String nom) {

        return repository.findByNom(nom);
    }
}