package projet.isga.gestion_enseignement.clients;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import projet.isga.gestion_enseignement.dto.ModuleDTO;

import java.util.List;

@FeignClient(name = "gestion-ecole")
public interface ModuleRestClient {

    @GetMapping("/api/modules/{id}")
    ModuleDTO getModuleById(@PathVariable("id") Long id);

    @PostMapping("/api/modules/by-ids")
    List<ModuleDTO> getModulesByIds(@RequestBody List<Long> moduleIds);
}
