package projet.isga.gestion_enseignement.clients;


import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import projet.isga.gestion_enseignement.dto.ProfesseurDTO;


@FeignClient(name = "gestion-profs")
public interface ProfesseurRestClient {
    @GetMapping("/api/professeurs/{id}")
    ProfesseurDTO getProfesseurById(@PathVariable("id") Long id);
}
