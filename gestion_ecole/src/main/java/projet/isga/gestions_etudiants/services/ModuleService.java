package projet.isga.gestions_etudiants.services;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import projet.isga.gestions_etudiants.entities.Module;
import com.ecole.common.exception.ConflictException;
import com.ecole.common.exception.ResourceNotFoundException;
import projet.isga.gestions_etudiants.repositories.FiliereRepository;
import projet.isga.gestions_etudiants.repositories.ModuleRepository;
import projet.isga.gestions_etudiants.repositories.SemestreRepository;

import java.util.List;

@Service
@Transactional(readOnly = true)
public class ModuleService implements IModuleService {

    private static final String RESSOURCE = "Module";

    private final ModuleRepository repository;
    private final SemestreRepository semestreRepository;
    private final FiliereRepository filiereRepository;

    public ModuleService(ModuleRepository repository,
                         SemestreRepository semestreRepository,
                         FiliereRepository filiereRepository) {
        this.repository = repository;
        this.semestreRepository = semestreRepository;
        this.filiereRepository = filiereRepository;
    }

    @Override
    @Transactional
    public Module ajouter(Module module) {
        validerNom(module);
        validerCoefficient(module.getCoefficient());
        Long idSemestre = idSemestre(module);
        verifierSemestreExiste(idSemestre);

        if (repository.existsByNomAndSemestreId(module.getNom(), idSemestre)) {
            throw new ConflictException("Le module '" + module.getNom() + "' existe déjà pour ce semestre.");
        }
        module.setId(null);
        return repository.save(module);
    }

    @Override
    public List<Module> listerTout() {
        return repository.findAll();
    }

    @Override
    public Module trouverParId(Long id) {
        return repository.findById(id).orElseThrow(() -> ResourceNotFoundException.of(RESSOURCE, id));
    }

    @Override
    @Transactional
    public Module modifier(Long id, Module donnees) {
        Module existant = trouverParId(id);
        validerNom(donnees);
        validerCoefficient(donnees.getCoefficient());

        // Rattachement : on garde l'actuel si le client n'en envoie pas.
        Long idSemestre = donnees.getSemestre() != null
                ? idSemestre(donnees)
                : existant.getSemestre().getId();
        verifierSemestreExiste(idSemestre);

        if (repository.existsByNomAndSemestreIdAndIdNot(donnees.getNom(), idSemestre, id)) {
            throw new ConflictException("Le module '" + donnees.getNom() + "' existe déjà pour ce semestre.");
        }
        existant.setNom(donnees.getNom());
        existant.setCoefficient(donnees.getCoefficient());
        if (donnees.getSemestre() != null) {
            existant.setSemestre(donnees.getSemestre());
        }
        return repository.save(existant);
    }

    @Override
    @Transactional
    public void supprimer(Long id) {
        if (!repository.existsById(id)) {
            throw ResourceNotFoundException.of(RESSOURCE, id);
        }
        repository.deleteById(id);
    }

    @Override
    public List<Module> trouverParNom(String nom) {
        return repository.findByNom(nom);
    }

    @Override
    public List<Module> trouverParSemestre(Long idSemestre) {
        verifierSemestreExiste(idSemestre);
        return repository.findBySemestreId(idSemestre);
    }

    @Override
    public List<Module> trouverParFiliere(Long idFiliere) {
        if (!filiereRepository.existsById(idFiliere)) {
            throw ResourceNotFoundException.of("Filière", idFiliere);
        }
        return repository.findByFiliereId(idFiliere);
    }

    private void validerNom(Module module) {
        if (module.getNom() == null || module.getNom().trim().isEmpty()) {
            throw new IllegalArgumentException("Le nom du module est obligatoire");
        }
    }

    private void validerCoefficient(int coefficient) {
        if (coefficient <= 0) {
            throw new IllegalArgumentException("Le coefficient du module doit être strictement positif");
        }
        if (coefficient > 8) {
            throw new IllegalArgumentException("Le coefficient ne peut pas dépasser 8");
        }
    }

    private Long idSemestre(Module module) {
        if (module.getSemestre() == null || module.getSemestre().getId() == null) {
            throw new IllegalArgumentException("Le module doit obligatoirement être rattaché à un semestre");
        }
        return module.getSemestre().getId();
    }

    private void verifierSemestreExiste(Long idSemestre) {
        if (!semestreRepository.existsById(idSemestre)) {
            throw ResourceNotFoundException.of("Semestre", idSemestre);
        }
    }
}
