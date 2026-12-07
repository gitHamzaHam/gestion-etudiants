package projet.isga.gestion_enseignement.clients;


import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import projet.isga.gestion_enseignement.dto.ModuleDTO;

@FeignClient(name = "gestion-ecole" )
public interface ModuleRestClient {
    @GetMapping("/api/modules/{id}")
    ModuleDTO getModuleById(@PathVariable("id") Long id);
}
