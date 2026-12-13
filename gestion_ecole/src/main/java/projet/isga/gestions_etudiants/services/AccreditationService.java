package projet.isga.gestions_etudiants.services;

import com.ecole.common.exception.ConflictException;
import com.ecole.common.exception.ResourceNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import projet.isga.gestions_etudiants.dtos.AccreditationCascadeRequest;
import projet.isga.gestions_etudiants.dtos.AccreditationCascadeResponse;
import projet.isga.gestions_etudiants.dtos.AccreditationCascadeResponse.FiliereCascadeResponse;
import projet.isga.gestions_etudiants.dtos.AccreditationCascadeResponse.ModuleCascadeResponse;
import projet.isga.gestions_etudiants.dtos.AccreditationCascadeResponse.SemestreCascadeResponse;
import projet.isga.gestions_etudiants.dtos.AffectationCreateRequestDTO;
import projet.isga.gestions_etudiants.dtos.FiliereCascadeRequest;
import projet.isga.gestions_etudiants.dtos.ModuleCascadeRequest;
import projet.isga.gestions_etudiants.dtos.SemestreCascadeRequest;
import projet.isga.gestions_etudiants.entities.Accreditation;
import projet.isga.gestions_etudiants.entities.Filiere;
import projet.isga.gestions_etudiants.entities.Module;
import projet.isga.gestions_etudiants.entities.Semestre;
import projet.isga.gestions_etudiants.repositories.AccreditationRepository;
import projet.isga.gestions_etudiants.repositories.FiliereRepository;
import projet.isga.gestions_etudiants.repositories.ModuleRepository;
import projet.isga.gestions_etudiants.repositories.SemestreRepository;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
@Transactional(readOnly = true)
public class AccreditationService implements IAccreditationService {

    private static final String RESSOURCE = "Accréditation";

    private final AccreditationRepository repository;
    private final FiliereRepository filiereRepository;
    private final SemestreRepository semestreRepository;
    private final ModuleRepository moduleRepository;
    private final EnseignementGatewayService enseignementGatewayService;

    public AccreditationService(AccreditationRepository repository,
                                FiliereRepository filiereRepository,
                                SemestreRepository semestreRepository,
                                ModuleRepository moduleRepository,
                                EnseignementGatewayService enseignementGatewayService) {
        this.repository = repository;
        this.filiereRepository = filiereRepository;
        this.semestreRepository = semestreRepository;
        this.moduleRepository = moduleRepository;
        this.enseignementGatewayService = enseignementGatewayService;
    }

    @Override
    @Transactional
    public Accreditation ajouter(Accreditation accreditation) {
        valider(accreditation);
        String nom = accreditation.getNom().trim();
        if (repository.existsByNomIgnoreCase(nom)) {
            throw new ConflictException("Une accréditation avec le nom '" + nom + "' existe déjà.");
        }
        accreditation.setId(null);
        accreditation.setNom(nom);
        return repository.save(accreditation);
    }

    @Override
    @Transactional
    public AccreditationCascadeResponse createCascade(AccreditationCascadeRequest request) {
        if (request.dateDebut().isAfter(request.dateFin())) {
            throw new IllegalArgumentException("La date de début ne peut pas être ultérieure à la date de fin");
        }

        String nom = request.nom().trim();
        String description = request.description().trim();

        if (repository.existsByNomIgnoreCase(nom)) {
            throw new ConflictException("Une accréditation avec le nom '" + nom + "' existe déjà.");
        }

        Accreditation accreditation = new Accreditation();
        accreditation.setNom(nom);
        accreditation.setDescription(description);
        accreditation.setDateDebut(request.dateDebut().toString());
        accreditation.setDateFin(request.dateFin().toString());
        Accreditation savedAccreditation = repository.save(accreditation);

        List<FiliereCascadeRequest> filiereRequests = request.filieres() != null ? request.filieres() : List.of();
        Set<String> filiereNames = new HashSet<>();
        List<FiliereCascadeResponse> filiereResponses = new ArrayList<>();
        List<AffectationCreateRequestDTO> pendingAffectations = new ArrayList<>();

        int filieresCount = 0;
        int semestresCount = 0;
        int modulesCount = 0;

        for (FiliereCascadeRequest filiereReq : filiereRequests) {
            String filiereNom = filiereReq.nom().trim();
            if (!filiereNames.add(filiereNom.toLowerCase(Locale.ROOT))) {
                throw new ConflictException("La filière '" + filiereNom + "' existe déjà pour cette accréditation.");
            }

            Filiere filiere = new Filiere();
            filiere.setNom(filiereNom);
            filiere.setAccreditation(savedAccreditation);
            Filiere savedFiliere = filiereRepository.save(filiere);
            filieresCount++;

            List<SemestreCascadeRequest> semestreRequests = filiereReq.semestres() != null ? filiereReq.semestres() : List.of();
            Set<String> semestreNames = new HashSet<>();
            List<SemestreCascadeResponse> semestreResponses = new ArrayList<>();

            for (SemestreCascadeRequest semestreReq : semestreRequests) {
                String semestreNom = semestreReq.nom().trim();
                if (!semestreNames.add(semestreNom.toLowerCase(Locale.ROOT))) {
                    throw new ConflictException("Le semestre '" + semestreNom + "' existe déjà pour cette filière.");
                }

                Semestre semestre = new Semestre();
                semestre.setNom(semestreNom);
                semestre.setFiliere(savedFiliere);
                Semestre savedSemestre = semestreRepository.save(semestre);
                semestresCount++;

                List<ModuleCascadeRequest> moduleRequests = semestreReq.modules() != null ? semestreReq.modules() : List.of();
                Set<String> moduleNames = new HashSet<>();
                List<ModuleCascadeResponse> moduleResponses = new ArrayList<>();

                for (ModuleCascadeRequest moduleReq : moduleRequests) {
                    String moduleNom = moduleReq.nom().trim();
                    if (!moduleNames.add(moduleNom.toLowerCase(Locale.ROOT))) {
                        throw new ConflictException("Le module '" + moduleNom + "' existe déjà pour ce semestre.");
                    }

                    Module module = new Module();
                    module.setNom(moduleNom);
                    module.setCoefficient(moduleReq.coefficient());
                    module.setSemestre(savedSemestre);
                    Module savedModule = moduleRepository.save(module);
                    modulesCount++;

                    if (moduleReq.professeurId() != null) {
                        pendingAffectations.add(new AffectationCreateRequestDTO(
                                moduleReq.professeurId(),
                                savedModule.getId(),
                                null,
                                null
                        ));
                    }

                    moduleResponses.add(new ModuleCascadeResponse(
                            savedModule.getId(),
                            savedModule.getNom(),
                            savedModule.getCoefficient(),
                            moduleReq.professeurId()
                    ));
                }

                semestreResponses.add(new SemestreCascadeResponse(
                        savedSemestre.getId(),
                        savedSemestre.getNom(),
                        moduleResponses
                ));
            }

            filiereResponses.add(new FiliereCascadeResponse(
                    savedFiliere.getId(),
                    savedFiliere.getNom(),
                    semestreResponses
            ));
        }

        if (!pendingAffectations.isEmpty()) {
            moduleRepository.flush();
            enseignementGatewayService.creerAffectationsBatch(pendingAffectations);
        }

        return new AccreditationCascadeResponse(
                savedAccreditation.getId(),
                savedAccreditation.getNom(),
                savedAccreditation.getDescription(),
                savedAccreditation.getDateDebut(),
                savedAccreditation.getDateFin(),
                filieresCount,
                semestresCount,
                modulesCount,
                filiereResponses
        );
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
        String nom = donnees.getNom().trim();
        if (repository.existsByNomIgnoreCaseAndIdNot(nom, id)) {
            throw new ConflictException("Une accréditation avec le nom '" + nom + "' existe déjà.");
        }
        existante.setNom(nom);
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

    @Override
    public boolean existsByNom(String nom) {
        if (estVide(nom)) {
            return false;
        }
        return repository.existsByNomIgnoreCase(nom.trim());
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