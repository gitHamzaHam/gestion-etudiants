package projet.isga.gestions_etudiants.services;

import com.ecole.common.exception.ConflictException;
import com.ecole.common.exception.ResourceNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import projet.isga.gestions_etudiants.dtos.ModuleProfesseurDTO;
import projet.isga.gestions_etudiants.dtos.ModuleRequestDTO;
import projet.isga.gestions_etudiants.dtos.ModuleResponseDTO;
import projet.isga.gestions_etudiants.entities.Module;
import projet.isga.gestions_etudiants.entities.Semestre;
import projet.isga.gestions_etudiants.repositories.FiliereRepository;
import projet.isga.gestions_etudiants.repositories.ModuleRepository;
import projet.isga.gestions_etudiants.repositories.SemestreRepository;

import java.util.List;
import java.util.Map;
import java.util.Objects;

@Service
@Transactional(readOnly = true)
public class ModuleService implements IModuleService {

    private static final String RESSOURCE = "Module";

    private final ModuleRepository repository;
    private final SemestreRepository semestreRepository;
    private final FiliereRepository filiereRepository;
    private final EnseignementGatewayService enseignementGatewayService;

    public ModuleService(ModuleRepository repository,
                         SemestreRepository semestreRepository,
                         FiliereRepository filiereRepository,
                         EnseignementGatewayService enseignementGatewayService) {
        this.repository = repository;
        this.semestreRepository = semestreRepository;
        this.filiereRepository = filiereRepository;
        this.enseignementGatewayService = enseignementGatewayService;
    }

    @Override
    @Transactional
    public ModuleResponseDTO creer(ModuleRequestDTO request) {
        String nom = request.nom().trim();
        Long idSemestre = request.resolveSemestreId();
        if (idSemestre == null) {
            throw new IllegalArgumentException("Le module doit obligatoirement être rattaché à un semestre");
        }
        Semestre semestre = semestreRepository.findById(idSemestre)
                .orElseThrow(() -> ResourceNotFoundException.of("Semestre", idSemestre));

        if (repository.existsByNomAndSemestreId(nom, idSemestre)) {
            throw new ConflictException("Le module '" + nom + "' existe déjà pour ce semestre.");
        }

        Module module = new Module();
        module.setNom(nom);
        module.setCoefficient(request.coefficient());
        module.setSemestre(semestre);
        Module saved = repository.saveAndFlush(module);

        if (request.professeurId() != null) {
            enseignementGatewayService.creerAffectation(request.professeurId(), saved.getId());
            return enrichSingle(saved);
        }
        return ModuleResponseDTO.from(saved, null);
    }

    @Override
    @Transactional
    public ModuleResponseDTO modifier(Long id, ModuleRequestDTO request) {
        Module existant = trouverParId(id);
        String nom = request.nom().trim();

        Long requestedSemestreId = request.resolveSemestreId();
        Semestre targetSemestre = existant.getSemestre();
        if (requestedSemestreId != null) {
            targetSemestre = semestreRepository.findById(requestedSemestreId)
                    .orElseThrow(() -> ResourceNotFoundException.of("Semestre", requestedSemestreId));
        }
        Long targetSemestreId = targetSemestre.getId();

        if (repository.existsByNomAndSemestreIdAndIdNot(nom, targetSemestreId, id)) {
            throw new ConflictException("Le module '" + nom + "' existe déjà pour ce semestre.");
        }

        existant.setNom(nom);
        existant.setCoefficient(request.coefficient());
        existant.setSemestre(targetSemestre);
        Module saved = repository.saveAndFlush(existant);

        if (request.professeurId() != null) {
            enseignementGatewayService.assignerProfesseur(request.professeurId(), saved.getId());
        }
        return enrichSingle(saved);
    }

    @Override
    public List<ModuleResponseDTO> listerToutEnrichi() {
        return enrichList(repository.findAll());
    }

    @Override
    public ModuleResponseDTO trouverParIdEnrichi(Long id) {
        return enrichSingle(trouverParId(id));
    }

    @Override
    public List<ModuleResponseDTO> rechercherEnrichi(String nom, Long semestreId) {
        String trimmedNom = (nom == null || nom.isBlank()) ? null : nom.trim();
        List<Module> modules;
        if (trimmedNom != null && semestreId != null) {
            verifierSemestreExiste(semestreId);
            modules = repository.findByNomContainingIgnoreCaseAndSemestreId(trimmedNom, semestreId);
        } else if (trimmedNom != null) {
            modules = repository.findByNomContainingIgnoreCase(trimmedNom);
        } else if (semestreId != null) {
            verifierSemestreExiste(semestreId);
            modules = repository.findBySemestreId(semestreId);
        } else {
            modules = repository.findAll();
        }
        return enrichList(modules);
    }

    @Override
    public List<ModuleResponseDTO> trouverParSemestreEnrichi(Long idSemestre) {
        verifierSemestreExiste(idSemestre);
        return enrichList(repository.findBySemestreId(idSemestre));
    }

    @Override
    public List<ModuleResponseDTO> trouverParFiliereEnrichi(Long idFiliere) {
        if (!filiereRepository.existsById(idFiliere)) {
            throw ResourceNotFoundException.of("Filière", idFiliere);
        }
        return enrichList(repository.findByFiliereId(idFiliere));
    }

    @Override
    public List<ModuleResponseDTO> trouverParIdsPourParcours(List<Long> ids) {
        if (ids == null || ids.isEmpty()) {
            return List.of();
        }
        List<Long> uniqueIds = ids.stream()
                .filter(Objects::nonNull)
                .distinct()
                .toList();
        if (uniqueIds.isEmpty()) {
            return List.of();
        }
        return repository.findByIdIn(uniqueIds).stream()
                .map(module -> ModuleResponseDTO.from(module, null))
                .toList();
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

    private ModuleResponseDTO enrichSingle(Module module) {
        Map<Long, ModuleProfesseurDTO> profMap =
                enseignementGatewayService.trouverProfesseursParModules(List.of(module.getId()));
        return ModuleResponseDTO.from(module, profMap.get(module.getId()));
    }

    private List<ModuleResponseDTO> enrichList(List<Module> modules) {
        if (modules == null || modules.isEmpty()) {
            return List.of();
        }
        List<Long> moduleIds = modules.stream()
                .map(Module::getId)
                .filter(Objects::nonNull)
                .toList();
        Map<Long, ModuleProfesseurDTO> profMap =
                enseignementGatewayService.trouverProfesseursParModules(moduleIds);
        return modules.stream()
                .map(module -> ModuleResponseDTO.from(module, profMap.get(module.getId())))
                .toList();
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
