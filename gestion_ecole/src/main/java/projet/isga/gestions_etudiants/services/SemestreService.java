package projet.isga.gestions_etudiants.services;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import projet.isga.gestions_etudiants.entities.Semestre;
import projet.isga.gestions_etudiants.exceptions.ConflictException;
import projet.isga.gestions_etudiants.exceptions.ResourceNotFoundException;
import projet.isga.gestions_etudiants.repositories.FiliereRepository;
import projet.isga.gestions_etudiants.repositories.SemestreRepository;

import java.util.List;

@Service
@Transactional(readOnly = true)
public class SemestreService implements ISemestreService {

    private static final String RESSOURCE = "Semestre";

    private final SemestreRepository repository;
    private final FiliereRepository filiereRepository;

    public SemestreService(SemestreRepository repository, FiliereRepository filiereRepository) {
        this.repository = repository;
        this.filiereRepository = filiereRepository;
    }

    @Override
    @Transactional
    public Semestre ajouter(Semestre semestre) {
        validerNom(semestre);
        Long idFiliere = idFiliere(semestre);
        verifierFiliereExiste(idFiliere);

        if (repository.existsByNomAndFiliereId(semestre.getNom(), idFiliere)) {
            throw new ConflictException("Le semestre '" + semestre.getNom() + "' existe déjà pour cette filière.");
        }
        semestre.setId(null);
        return repository.save(semestre);
    }

    @Override
    public List<Semestre> listerTout() {
        return repository.findAll();
    }

    @Override
    public Semestre trouverParId(Long id) {
        return repository.findById(id).orElseThrow(() -> ResourceNotFoundException.of(RESSOURCE, id));
    }

    @Override
    @Transactional
    public Semestre modifier(Long id, Semestre donnees) {
        Semestre existant = trouverParId(id);
        validerNom(donnees);

        // Rattachement : on garde l'actuel si le client n'en envoie pas.
        Long idFiliere = donnees.getFiliere() != null
                ? idFiliere(donnees)
                : existant.getFiliere().getId();
        verifierFiliereExiste(idFiliere);

        if (repository.existsByNomAndFiliereIdAndIdNot(donnees.getNom(), idFiliere, id)) {
            throw new ConflictException("Le semestre '" + donnees.getNom() + "' existe déjà pour cette filière.");
        }
        existant.setNom(donnees.getNom());
        if (donnees.getFiliere() != null) {
            existant.setFiliere(donnees.getFiliere());
        }
        return repository.save(existant);
    }

    @Override
    @Transactional
    public void supprimer(Long id) {
        // Les modules du semestre sont supprimés en cascade.
        repository.delete(trouverParId(id));
    }

    @Override
    public List<Semestre> trouverParFiliereId(Long idFiliere) {
        verifierFiliereExiste(idFiliere);
        return repository.findByFiliereId(idFiliere);
    }

    @Override
    public List<Semestre> trouverParNom(String nom, Long idFiliere) {
        verifierFiliereExiste(idFiliere);
        return repository.findByNomAndFiliereId(nom, idFiliere);
    }

    private void validerNom(Semestre semestre) {
        if (semestre.getNom() == null || semestre.getNom().trim().isEmpty()) {
            throw new IllegalArgumentException("Le nom du semestre est obligatoire");
        }
    }

    private Long idFiliere(Semestre semestre) {
        if (semestre.getFiliere() == null || semestre.getFiliere().getId() == null) {
            throw new IllegalArgumentException("Le semestre doit obligatoirement être rattaché à une filière");
        }
        return semestre.getFiliere().getId();
    }

    private void verifierFiliereExiste(Long idFiliere) {
        if (!filiereRepository.existsById(idFiliere)) {
            throw ResourceNotFoundException.of("Filière", idFiliere);
        }
    }
}
