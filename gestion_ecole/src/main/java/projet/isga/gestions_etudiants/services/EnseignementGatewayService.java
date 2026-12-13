package projet.isga.gestions_etudiants.services;

import com.ecole.common.exception.BadRequestException;
import com.ecole.common.exception.ConflictException;
import com.ecole.common.exception.ResourceNotFoundException;
import feign.FeignException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import projet.isga.gestions_etudiants.clients.EnseignementRestClient;
import projet.isga.gestions_etudiants.dtos.AffectationCreateRequestDTO;
import projet.isga.gestions_etudiants.dtos.ModuleProfesseurDTO;

import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@Slf4j
public class EnseignementGatewayService {

    private final EnseignementRestClient enseignementRestClient;

    public EnseignementGatewayService(EnseignementRestClient enseignementRestClient) {
        this.enseignementRestClient = enseignementRestClient;
    }

    public void creerAffectation(Long professeurId, Long moduleId) {
        if (professeurId == null || moduleId == null) {
            return;
        }
        try {
            enseignementRestClient.creerAffectation(
                    new AffectationCreateRequestDTO(professeurId, moduleId, null, null));
        } catch (FeignException ex) {
            throw translateWriteException(ex, professeurId, moduleId);
        }
    }

    public void creerAffectationsBatch(List<AffectationCreateRequestDTO> requests) {
        if (requests == null || requests.isEmpty()) {
            return;
        }
        try {
            enseignementRestClient.creerEnBatch(requests);
        } catch (FeignException ex) {
            throw translateWriteException(ex, null, null);
        }
    }

    public void assignerProfesseur(Long professeurId, Long moduleId) {
        if (professeurId == null || moduleId == null) {
            return;
        }
        try {
            enseignementRestClient.assignerProfesseurAuModule(
                    new AffectationCreateRequestDTO(professeurId, moduleId, null, null));
        } catch (FeignException ex) {
            throw translateWriteException(ex, professeurId, moduleId);
        }
    }

    public Map<Long, ModuleProfesseurDTO> trouverProfesseursParModules(List<Long> moduleIds) {
        if (moduleIds == null || moduleIds.isEmpty()) {
            return Map.of();
        }
        List<Long> uniqueIds = moduleIds.stream()
                .filter(Objects::nonNull)
                .distinct()
                .toList();
        if (uniqueIds.isEmpty()) {
            return Map.of();
        }
        try {
            List<ModuleProfesseurDTO> results = enseignementRestClient.trouverProfesseursParModules(uniqueIds);
            if (results == null || results.isEmpty()) {
                return Map.of();
            }
            return results.stream()
                    .filter(dto -> dto.moduleId() != null)
                    .collect(Collectors.toMap(
                            ModuleProfesseurDTO::moduleId,
                            Function.identity(),
                            (first, second) -> first
                    ));
        } catch (Exception ex) {
            log.warn("Impossible d'enrichir les modules via gestion-enseignement pour les IDs {} : {}",
                    uniqueIds, ex.getMessage());
            return Map.of();
        }
    }

    private RuntimeException translateWriteException(FeignException ex, Long professeurId, Long moduleId) {
        if (ex instanceof FeignException.NotFound) {
            String msg = professeurId != null
                    ? "Professeur introuvable avec l'ID : " + professeurId
                    : "Ressource introuvable lors de l'affectation dans gestion-enseignement.";
            return new ResourceNotFoundException(msg, ex);
        }
        if (ex instanceof FeignException.Conflict) {
            String msg = (professeurId != null && moduleId != null)
                    ? "Le professeur " + professeurId + " est déjà affecté au module " + moduleId
                    : "Conflit lors de l'affectation dans gestion-enseignement.";
            return new ConflictException(msg, ex);
        }
        if (ex instanceof FeignException.BadRequest) {
            return new BadRequestException("Données d'affectation invalides pour gestion-enseignement.", ex);
        }
        return new IllegalStateException(
                "Erreur lors de la communication avec gestion-enseignement (HTTP " + ex.status() + ")", ex);
    }
}
