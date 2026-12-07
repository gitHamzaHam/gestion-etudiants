package projet.isga.gestions_etudiants.services;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import projet.isga.gestions_etudiants.entities.Filiere;
import projet.isga.gestions_etudiants.exceptions.ConflictException;
import projet.isga.gestions_etudiants.exceptions.ResourceNotFoundException;
import projet.isga.gestions_etudiants.repositories.AccreditationRepository;
import projet.isga.gestions_etudiants.repositories.FiliereRepository;

import java.util.List;

@Service
@Transactional(readOnly = true)
public class FiliereService implements IFiliereService {

    private static final String RESSOURCE = "Filière";

    private final FiliereRepository repository;
    private final AccreditationRepository accreditationRepository;

    public FiliereService(FiliereRepository repository, AccreditationRepository accreditationRepository) {
        this.repository = repository;
        this.accreditationRepository = accreditationRepository;
    }

    @Override
    @Transactional
    public Filiere ajouter(Filiere filiere) {
        validerNom(filiere);
        Long idAccreditation = idAccreditation(filiere);
        verifierAccreditationExiste(idAccreditation);

        if (repository.existsByNomAndAccreditationId(filiere.getNom(), idAccreditation)) {
            throw new ConflictException("La filière '" + filiere.getNom() + "' existe déjà pour cette accréditation.");
        }
        filiere.setId(null);
        return repository.save(filiere);
    }

    @Override
    public List<Filiere> listerTout() {
        return repository.findAll();
    }

    @Override
    public Filiere trouverParId(Long id) {
        return repository.findById(id).orElseThrow(() -> ResourceNotFoundException.of(RESSOURCE, id));
    }

    @Override
    @Transactional
    public Filiere modifier(Long id, Filiere donnees) {
        Filiere existante = trouverParId(id);
        validerNom(donnees);

        // Rattachement : on garde l'actuel si le client n'en envoie pas.
        Long idAccreditation = donnees.getAccreditation() != null
                ? idAccreditation(donnees)
                : existante.getAccreditation().getId();
        verifierAccreditationExiste(idAccreditation);

        if (repository.existsByNomAndAccreditationIdAndIdNot(donnees.getNom(), idAccreditation, id)) {
            throw new ConflictException("La filière '" + donnees.getNom() + "' existe déjà pour cette accréditation.");
        }
        existante.setNom(donnees.getNom());
        if (donnees.getAccreditation() != null) {
            existante.setAccreditation(donnees.getAccreditation());
        }
        return repository.save(existante);
    }

    @Override
    @Transactional
    public void supprimer(Long id) {
        if (!repository.existsById(id)) {
            throw ResourceNotFoundException.of(RESSOURCE, id);
        }
        // Une violation de clé étrangère (semestres rattachés) est traduite en 409 par le GlobalExceptionHandler.
        repository.deleteById(id);
        repository.flush();
    }

    @Override
    public List<Filiere> trouverParAccreditation(Long idAccreditation) {
        verifierAccreditationExiste(idAccreditation);
        return repository.findByAccreditationId(idAccreditation);
    }

    @Override
    public List<Filiere> trouverParNom(String nom) {
        return repository.findByNom(nom);
    }

    private void validerNom(Filiere filiere) {
        if (filiere.getNom() == null || filiere.getNom().trim().isEmpty()) {
            throw new IllegalArgumentException("Le nom de la filière est obligatoire");
        }
    }

    private Long idAccreditation(Filiere filiere) {
        if (filiere.getAccreditation() == null || filiere.getAccreditation().getId() == null) {
            throw new IllegalArgumentException("La filière doit obligatoirement être rattachée à une accréditation");
        }
        return filiere.getAccreditation().getId();
    }

    private void verifierAccreditationExiste(Long idAccreditation) {
        if (!accreditationRepository.existsById(idAccreditation)) {
            throw ResourceNotFoundException.of("Accréditation", idAccreditation);
        }
    }
}
