package projet.isga.gestions_etudiants.services;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import projet.isga.gestions_etudiants.entities.Accreditation;
import projet.isga.gestions_etudiants.exceptions.ConflictException;
import projet.isga.gestions_etudiants.exceptions.ResourceNotFoundException;
import projet.isga.gestions_etudiants.repositories.AccreditationRepository;

import java.util.List;

@Service
@Transactional(readOnly = true)
public class AccreditationService implements IAccreditationService {

    private static final String RESSOURCE = "Accréditation";

    private final AccreditationRepository repository;

    public AccreditationService(AccreditationRepository repository) {
        this.repository = repository;
    }

    @Override
    @Transactional
    public Accreditation ajouter(Accreditation accreditation) {
        valider(accreditation);
        if (repository.existsByNom(accreditation.getNom())) {
            throw new ConflictException("Une accréditation avec le nom '" + accreditation.getNom() + "' existe déjà.");
        }
        accreditation.setId(null);
        return repository.save(accreditation);
    }

    @Override
    public List<Accreditation> listerTout() {
        return repository.findAll();
    }

    @Override
    public Accreditation trouverParId(Long id) {
        return repository.findById(id).orElseThrow(() -> ResourceNotFoundException.of(RESSOURCE, id));
    }

    @Override
    @Transactional
    public Accreditation modifier(Long id, Accreditation donnees) {
        Accreditation existante = trouverParId(id);
        valider(donnees);
        if (repository.existsByNomAndIdNot(donnees.getNom(), id)) {
            throw new ConflictException("Une accréditation avec le nom '" + donnees.getNom() + "' existe déjà.");
        }
        existante.setNom(donnees.getNom());
        existante.setDescription(donnees.getDescription());
        existante.setDateDebut(donnees.getDateDebut());
        existante.setDateFin(donnees.getDateFin());
        return repository.save(existante);
    }

    @Override
    @Transactional
    public void supprimer(Long id) {
        if (!repository.existsById(id)) {
            throw ResourceNotFoundException.of(RESSOURCE, id);
        }
        // Une violation de clé étrangère (filières rattachées) est traduite en 409 par le GlobalExceptionHandler.
        repository.deleteById(id);
        repository.flush();
    }

    @Override
    public List<Accreditation> trouverParNom(String nom) {
        return repository.findByNom(nom);
    }

    private void valider(Accreditation a) {
        if (estVide(a.getNom())) {
            throw new IllegalArgumentException("Le nom de l'accréditation est obligatoire");
        }
        if (estVide(a.getDescription())) {
            throw new IllegalArgumentException("La description de l'accréditation est obligatoire");
        }
        if (estVide(a.getDateDebut())) {
            throw new IllegalArgumentException("La date de début est obligatoire");
        }
        if (estVide(a.getDateFin())) {
            throw new IllegalArgumentException("La date de fin est obligatoire");
        }
        // Dates au format ISO (yyyy-MM-dd) : la comparaison lexicographique est valide.
        if (a.getDateDebut().compareTo(a.getDateFin()) > 0) {
            throw new IllegalArgumentException("La date de début ne peut pas être ultérieure à la date de fin");
        }
    }

    private boolean estVide(String valeur) {
        return valeur == null || valeur.trim().isEmpty();
    }
}
