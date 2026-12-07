package projet.isga.gestion_enseignement.services;



import org.springframework.stereotype.Service;
import projet.isga.gestion_enseignement.clients.ModuleRestClient;
import projet.isga.gestion_enseignement.dto.AffectationResponseDTO;

import projet.isga.gestion_enseignement.dto.ModuleDTO;
import projet.isga.gestion_enseignement.dto.ProfesseurDTO;
import projet.isga.gestion_enseignement.repositories.AffectationRepository;
import projet.isga.gestion_enseignement.entities.Affectation;
import projet.isga.gestion_enseignement.clients.ProfesseurRestClient;



import java.util.List;

@Service
public class AffectationServiceImpl implements IAffectationService {

    private final AffectationRepository repository;
    private final ModuleRestClient moduleClient;
    private final ProfesseurRestClient profClient;


    public AffectationServiceImpl(AffectationRepository repository, ModuleRestClient moduleClient,
                                  ProfesseurRestClient profClient) {
        this.repository = repository;
        this.moduleClient = moduleClient;
        this.profClient = profClient;

    }

    @Override

    public Affectation creerAffectation(Affectation affectation) {

        return repository.save(affectation);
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
    public Affectation updateAffectation(Long id, Affectation affectation) {

        Affectation existante = repository.findById(id)
                .orElseThrow(() -> new RuntimeException("Affectation introuvable avec l'ID : " + id));


        existante.setProfesseurId(affectation.getProfesseurId());
        existante.setModuleId(affectation.getModuleId());
        existante.setAnneeAcademique(affectation.getAnneeAcademique());
        existante.setTypeCours(affectation.getTypeCours());


        return repository.save(existante);
    }

    @Override
    public Affectation trouverParId(Long id) {

        return repository.findById(id).orElse(null);
    }

    @Override
    public void supprimerAffectation(Long id) {
        repository.deleteById(id);
    }

    @Override
    public AffectationResponseDTO getAffectationComplete(Long id) {

        Affectation affectation = repository.findById(id)
                .orElseThrow(() -> new RuntimeException("Affectation introuvable"));


        AffectationResponseDTO responseDTO = new AffectationResponseDTO();
        responseDTO.setId(affectation.getId());
        responseDTO.setAnneeAcademique(affectation.getAnneeAcademique());
        responseDTO.setTypeCours(affectation.getTypeCours());

        ProfesseurDTO profDTO = profClient.getProfesseurById(affectation.getProfesseurId());
        responseDTO.setProfesseur(profDTO);

        ModuleDTO moduleDTO = moduleClient.getModuleById(affectation.getModuleId());
        responseDTO.setModule(moduleDTO);

        return responseDTO;
    }
}


