package projet.isga.gestion_enseignement.services;

import com.ecole.common.exception.ConflictException;
import com.ecole.common.exception.ResourceNotFoundException;
import feign.FeignException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import projet.isga.gestion_enseignement.clients.ModuleRestClient;
import projet.isga.gestion_enseignement.clients.ProfesseurRestClient;
import projet.isga.gestion_enseignement.dto.AffectationRequestDTO;
import projet.isga.gestion_enseignement.dto.AffectationResponseDTO;
import projet.isga.gestion_enseignement.dto.ModuleDTO;
import projet.isga.gestion_enseignement.dto.ModuleProfesseurDTO;
import projet.isga.gestion_enseignement.dto.ProfesseurDTO;
import projet.isga.gestion_enseignement.dto.ProfesseurParcoursResponseDTO;
import projet.isga.gestion_enseignement.dto.ProfesseurParcoursResponseDTO.AccreditationParcoursDTO;
import projet.isga.gestion_enseignement.dto.ProfesseurParcoursResponseDTO.FiliereParcoursDTO;
import projet.isga.gestion_enseignement.dto.ProfesseurParcoursResponseDTO.ModuleParcoursItemDTO;
import projet.isga.gestion_enseignement.dto.ProfesseurParcoursResponseDTO.SemestreParcoursDTO;
import projet.isga.gestion_enseignement.entities.Affectation;
import projet.isga.gestion_enseignement.repositories.AffectationRepository;

import java.time.Year;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@Transactional(readOnly = true)
public class AffectationServiceImpl implements IAffectationService {

    private static final String DEFAULT_TYPE_COURS = "CM";

    private final AffectationRepository repository;
    private final ModuleRestClient moduleClient;
    private final ProfesseurRestClient profClient;

    public AffectationServiceImpl(
            AffectationRepository repository,
            ModuleRestClient moduleClient,
            ProfesseurRestClient profClient) {
        this.repository = repository;
        this.moduleClient = moduleClient;
        this.profClient = profClient;
    }

    @Override
    @Transactional
    public Affectation creerAffectation(AffectationRequestDTO request) {
        fetchProfesseurOrThrow(request.professeurId());
        if (repository.existsByProfesseurIdAndModuleId(request.professeurId(), request.moduleId())) {
            throw new ConflictException(
                    "Le professeur " + request.professeurId() + " est déjà affecté au module " + request.moduleId());
        }
        Affectation affectation = buildAffectation(request);
        return repository.save(affectation);
    }

    @Override
    @Transactional
    public List<Affectation> creerEnBatch(List<AffectationRequestDTO> requests) {
        if (requests == null || requests.isEmpty()) {
            return List.of();
        }

        List<Long> profIds = requests.stream()
                .map(AffectationRequestDTO::professeurId)
                .filter(Objects::nonNull)
                .distinct()
                .toList();

        List<ProfesseurDTO> foundProfs = profClient.getProfesseursByIds(profIds);
        Set<Long> foundProfIds = foundProfs == null
                ? Set.of()
                : foundProfs.stream().map(ProfesseurDTO::getId).filter(Objects::nonNull).collect(Collectors.toSet());
        for (Long profId : profIds) {
            if (!foundProfIds.contains(profId)) {
                throw ResourceNotFoundException.of("Professeur", profId);
            }
        }

        Set<String> seenPairs = new HashSet<>();
        List<Affectation> toSave = new ArrayList<>(requests.size());
        for (AffectationRequestDTO req : requests) {
            String key = req.professeurId() + ":" + req.moduleId();
            if (!seenPairs.add(key)
                    || repository.existsByProfesseurIdAndModuleId(req.professeurId(), req.moduleId())) {
                throw new ConflictException(
                        "Le professeur " + req.professeurId() + " est déjà affecté au module " + req.moduleId());
            }
            toSave.add(buildAffectation(req));
        }
        return repository.saveAll(toSave);
    }

    @Override
    @Transactional
    public Affectation assignerProfesseurAuModule(AffectationRequestDTO request) {
        fetchProfesseurOrThrow(request.professeurId());
        repository.deleteByModuleIdAndProfesseurIdNot(request.moduleId(), request.professeurId());

        return repository.findByProfesseurIdAndModuleId(request.professeurId(), request.moduleId())
                .map(existing -> {
                    if (request.anneeAcademique() != null && !request.anneeAcademique().isBlank()) {
                        existing.setAnneeAcademique(request.anneeAcademique().trim());
                    }
                    if (request.typeCours() != null && !request.typeCours().isBlank()) {
                        existing.setTypeCours(request.typeCours().trim());
                    }
                    return repository.save(existing);
                })
                .orElseGet(() -> repository.save(buildAffectation(request)));
    }

    @Override
    public List<Affectation> afficherTout() {
        return repository.findAll();
    }

    @Override
    public List<Affectation> trouverParProfesseur(Long professeurId) {
        return repository.findByProfesseurId(professeurId);
    }

    @Override
    public List<Affectation> trouverParModule(Long moduleId) {
        return repository.findByModuleId(moduleId);
    }

    @Override
    @Transactional
    public Affectation updateAffectation(Long id, AffectationRequestDTO request) {
        Affectation existante = repository.findById(id)
                .orElseThrow(() -> ResourceNotFoundException.of("Affectation", id));

        fetchProfesseurOrThrow(request.professeurId());
        if (repository.existsByProfesseurIdAndModuleIdAndIdNot(request.professeurId(), request.moduleId(), id)) {
            throw new ConflictException(
                    "Le professeur " + request.professeurId() + " est déjà affecté au module " + request.moduleId());
        }

        existante.setProfesseurId(request.professeurId());
        existante.setModuleId(request.moduleId());
        existante.setAnneeAcademique(resolveAnneeAcademique(request.anneeAcademique()));
        existante.setTypeCours(resolveTypeCours(request.typeCours()));
        return repository.save(existante);
    }

    @Override
    public Affectation trouverParId(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> ResourceNotFoundException.of("Affectation", id));
    }

    @Override
    @Transactional
    public void supprimerAffectation(Long id) {
        if (!repository.existsById(id)) {
            throw ResourceNotFoundException.of("Affectation", id);
        }
        repository.deleteById(id);
    }

    @Override
    public AffectationResponseDTO getAffectationComplete(Long id) {
        Affectation affectation = repository.findById(id)
                .orElseThrow(() -> ResourceNotFoundException.of("Affectation", id));

        AffectationResponseDTO responseDTO = new AffectationResponseDTO();
        responseDTO.setId(affectation.getId());
        responseDTO.setAnneeAcademique(affectation.getAnneeAcademique());
        responseDTO.setTypeCours(affectation.getTypeCours());
        responseDTO.setProfesseur(fetchProfesseurOrThrow(affectation.getProfesseurId()));
        responseDTO.setModule(fetchModuleOrThrow(affectation.getModuleId()));
        return responseDTO;
    }

    @Override
    public List<ModuleProfesseurDTO> trouverProfesseursParModules(List<Long> moduleIds) {
        if (moduleIds == null || moduleIds.isEmpty()) {
            return List.of();
        }
        List<Long> uniqueModuleIds = moduleIds.stream()
                .filter(Objects::nonNull)
                .distinct()
                .toList();
        if (uniqueModuleIds.isEmpty()) {
            return List.of();
        }

        List<Affectation> affectations = repository.findByModuleIdIn(uniqueModuleIds);
        if (affectations.isEmpty()) {
            return List.of();
        }

        List<Long> profIds = affectations.stream()
                .map(Affectation::getProfesseurId)
                .filter(Objects::nonNull)
                .distinct()
                .toList();

        List<ProfesseurDTO> profs = profIds.isEmpty() ? List.of() : profClient.getProfesseursByIds(profIds);
        Map<Long, ProfesseurDTO> profsById = profs == null
                ? Map.of()
                : profs.stream()
                        .filter(p -> p.getId() != null)
                        .collect(Collectors.toMap(ProfesseurDTO::getId, Function.identity(), (a, b) -> a));

        Map<Long, ModuleProfesseurDTO> byModuleId = new LinkedHashMap<>();
        for (Affectation affectation : affectations) {
            if (!byModuleId.containsKey(affectation.getModuleId())) {
                ProfesseurDTO prof = profsById.get(affectation.getProfesseurId());
                byModuleId.put(
                        affectation.getModuleId(),
                        new ModuleProfesseurDTO(
                                affectation.getModuleId(),
                                affectation.getProfesseurId(),
                                prof != null ? prof.getNomComplet() : null,
                                prof != null ? prof.getTypeContrat() : null
                        )
                );
            }
        }
        return new ArrayList<>(byModuleId.values());
    }

    @Override
    public ProfesseurParcoursResponseDTO getParcoursProfesseur(Long professeurId) {
        ProfesseurDTO prof = fetchProfesseurOrThrow(professeurId);
        List<Affectation> affectations = repository.findByProfesseurId(professeurId);

        if (affectations.isEmpty()) {
            return new ProfesseurParcoursResponseDTO(
                    prof.getId(),
                    prof.getNomComplet(),
                    prof.getTypeContrat(),
                    List.of(),
                    List.of(),
                    List.of(),
                    List.of()
            );
        }

        List<Long> moduleIds = affectations.stream()
                .map(Affectation::getModuleId)
                .filter(Objects::nonNull)
                .distinct()
                .toList();

        List<ModuleDTO> remoteModules = moduleIds.isEmpty() ? List.of() : moduleClient.getModulesByIds(moduleIds);
        Map<Long, ModuleDTO> modulesById = remoteModules == null
                ? Map.of()
                : remoteModules.stream()
                        .filter(m -> m.getId() != null)
                        .collect(Collectors.toMap(ModuleDTO::getId, Function.identity(), (a, b) -> a));

        List<ModuleParcoursItemDTO> moduleItems = new ArrayList<>();
        Map<Long, SemestreParcoursDTO> semestresMap = new LinkedHashMap<>();
        Map<Long, FiliereParcoursDTO> filieresMap = new LinkedHashMap<>();
        Map<Long, AccreditationParcoursDTO> accreditationsMap = new LinkedHashMap<>();

        for (Affectation affectation : affectations) {
            ModuleDTO mod = modulesById.get(affectation.getModuleId());
            if (mod == null) {
                continue;
            }
            moduleItems.add(new ModuleParcoursItemDTO(
                    mod.getId(),
                    mod.getNom(),
                    mod.getCoefficient(),
                    mod.getSemestreId(),
                    mod.getSemestreNom(),
                    mod.getFiliereId(),
                    mod.getFiliereNom(),
                    mod.getAccreditationId(),
                    mod.getAccreditationNom(),
                    affectation.getAnneeAcademique(),
                    affectation.getTypeCours()
            ));

            if (mod.getSemestreId() != null && !semestresMap.containsKey(mod.getSemestreId())) {
                semestresMap.put(mod.getSemestreId(), new SemestreParcoursDTO(
                        mod.getSemestreId(),
                        mod.getSemestreNom(),
                        mod.getFiliereId(),
                        mod.getFiliereNom()
                ));
            }
            if (mod.getFiliereId() != null && !filieresMap.containsKey(mod.getFiliereId())) {
                filieresMap.put(mod.getFiliereId(), new FiliereParcoursDTO(
                        mod.getFiliereId(),
                        mod.getFiliereNom(),
                        mod.getAccreditationId(),
                        mod.getAccreditationNom()
                ));
            }
            if (mod.getAccreditationId() != null && !accreditationsMap.containsKey(mod.getAccreditationId())) {
                accreditationsMap.put(mod.getAccreditationId(), new AccreditationParcoursDTO(
                        mod.getAccreditationId(),
                        mod.getAccreditationNom(),
                        mod.getAccreditationDescription(),
                        mod.getAccreditationDateDebut(),
                        mod.getAccreditationDateFin()
                ));
            }
        }

        return new ProfesseurParcoursResponseDTO(
                prof.getId(),
                prof.getNomComplet(),
                prof.getTypeContrat(),
                moduleItems,
                new ArrayList<>(semestresMap.values()),
                new ArrayList<>(filieresMap.values()),
                new ArrayList<>(accreditationsMap.values())
        );
    }

    private ProfesseurDTO fetchProfesseurOrThrow(Long professeurId) {
        try {
            ProfesseurDTO prof = profClient.getProfesseurById(professeurId);
            if (prof == null) {
                throw ResourceNotFoundException.of("Professeur", professeurId);
            }
            return prof;
        } catch (FeignException.NotFound ex) {
            throw ResourceNotFoundException.of("Professeur", professeurId);
        }
    }

    private ModuleDTO fetchModuleOrThrow(Long moduleId) {
        try {
            ModuleDTO module = moduleClient.getModuleById(moduleId);
            if (module == null) {
                throw ResourceNotFoundException.of("Module", moduleId);
            }
            return module;
        } catch (FeignException.NotFound ex) {
            throw ResourceNotFoundException.of("Module", moduleId);
        }
    }

    private Affectation buildAffectation(AffectationRequestDTO request) {
        Affectation affectation = new Affectation();
        affectation.setProfesseurId(request.professeurId());
        affectation.setModuleId(request.moduleId());
        affectation.setAnneeAcademique(resolveAnneeAcademique(request.anneeAcademique()));
        affectation.setTypeCours(resolveTypeCours(request.typeCours()));
        return affectation;
    }

    private String resolveAnneeAcademique(String value) {
        if (value != null && !value.isBlank()) {
            return value.trim();
        }
        int year = Year.now().getValue();
        return year + "-" + (year + 1);
    }

    private String resolveTypeCours(String value) {
        return (value != null && !value.isBlank()) ? value.trim() : DEFAULT_TYPE_COURS;
    }
}


