package projet.isga.gestions_etudiants.controllers;


import org.springframework.web.bind.annotation.*;
import projet.isga.gestions_etudiants.entities.Module;

import projet.isga.gestions_etudiants.entities.Semestre;
import projet.isga.gestions_etudiants.services.IModuleService;



import java.util.List;

@RestController
@RequestMapping("/api/modules")
public class ModuleController {
    private final IModuleService service;

    public ModuleController(IModuleService service){
        this.service = service;
    }
    @GetMapping
    public List<Module> getAllModules() {
        return service.listerTout();
    }

    @GetMapping("/{id}")
    public Module getModuleById(@PathVariable Long id) {

        return service.trouverParId(id);
    }
    @GetMapping("/semestre/{SemestreId}")
    public List<Module> getModulesBySemestre(@PathVariable Long semestreId) {
        return service.trouverParSemestre(semestreId);
    }

    @GetMapping("/filiere/{filiereId}")
    public List<Module> getModulesByFiliere(@PathVariable Long filiereId) {
        return service.trouverParFiliere(filiereId);
    }

    @PostMapping
    public Module createModule(@RequestBody Module module) {
        return service.ajouter(module);
    }

    @PutMapping("/{id}")
    public Module updateModule(@PathVariable Long id, @RequestBody Module module) {
        module.setId(id);
        return service.modifier(module);
    }

}
