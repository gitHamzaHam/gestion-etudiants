package projet.isga.gestion_enseignement.clients;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import projet.isga.gestion_enseignement.dto.ProfesseurDTO;

import java.util.List;

@FeignClient(name = "gestion-profs")
public interface ProfesseurRestClient {

    @GetMapping("/api/professeurs/{id}")
    ProfesseurDTO getProfesseurById(@PathVariable("id") Long id);

    @PostMapping("/api/professeurs/by-ids")
    List<ProfesseurDTO> getProfesseursByIds(@RequestBody List<Long> ids);
}
