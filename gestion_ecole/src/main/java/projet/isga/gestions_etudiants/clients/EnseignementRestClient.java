package projet.isga.gestions_etudiants.clients;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import projet.isga.gestions_etudiants.dtos.AffectationCreateRequestDTO;
import projet.isga.gestions_etudiants.dtos.AffectationDTO;
import projet.isga.gestions_etudiants.dtos.ModuleProfesseurDTO;

import java.util.List;

@FeignClient(name = "gestion-enseignement")
public interface EnseignementRestClient {

    @PostMapping("/api/enseignements")
    AffectationDTO creerAffectation(@RequestBody AffectationCreateRequestDTO request);

    @PostMapping("/api/enseignements/batch")
    List<AffectationDTO> creerEnBatch(@RequestBody List<AffectationCreateRequestDTO> requests);

    @PutMapping("/api/enseignements/assign")
    AffectationDTO assignerProfesseurAuModule(@RequestBody AffectationCreateRequestDTO request);

    @PostMapping("/api/enseignements/by-modules")
    List<ModuleProfesseurDTO> trouverProfesseursParModules(@RequestBody List<Long> moduleIds);
}
