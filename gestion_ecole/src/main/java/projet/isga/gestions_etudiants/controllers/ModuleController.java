package projet.isga.gestions_etudiants.controllers;

import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;
import projet.isga.gestions_etudiants.entities.Module;
import projet.isga.gestions_etudiants.services.IModuleService;

import java.net.URI;
import java.util.List;

@RestController
@RequestMapping("/api/modules")
public class ModuleController {

    private final IModuleService service;

    public ModuleController(IModuleService service) {
        this.service = service;
    }

    /** 200 OK */
    @GetMapping
    public ResponseEntity<List<Module>> getAllModules() {
        return ResponseEntity.ok(service.listerTout());
    }

    /** 200 OK | 404 Not Found */
    @GetMapping("/{id}")
    public ResponseEntity<Module> getModuleById(@PathVariable Long id) {
        return ResponseEntity.ok(service.trouverParId(id));
    }

    /** 200 OK (liste éventuellement vide) | 404 Not Found (semestre inexistant) */
    @GetMapping("/semestre/{semestreId}")
    public ResponseEntity<List<Module>> getModulesBySemestre(@PathVariable Long semestreId) {
        return ResponseEntity.ok(service.trouverParSemestre(semestreId));
    }

    /** 200 OK (liste éventuellement vide) | 404 Not Found (filière inexistante) */
    @GetMapping("/filiere/{filiereId}")
    public ResponseEntity<List<Module>> getModulesByFiliere(@PathVariable Long filiereId) {
        return ResponseEntity.ok(service.trouverParFiliere(filiereId));
    }

    /** 201 Created + Location | 400 Bad Request | 404 Not Found (semestre inexistant) | 409 Conflict */
    @PostMapping
    public ResponseEntity<Module> createModule(@Valid @RequestBody Module module) {
        Module cree = service.ajouter(module);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}").buildAndExpand(cree.getId()).toUri();
        return ResponseEntity.created(location).body(cree);
    }

    /** 200 OK | 400 Bad Request | 404 Not Found | 409 Conflict */
    @PutMapping("/{id}")
    public ResponseEntity<Module> updateModule(@PathVariable Long id, @Valid @RequestBody Module module) {
        return ResponseEntity.ok(service.modifier(id, module));
    }

    /** 204 No Content | 404 Not Found */
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteModule(@PathVariable Long id) {
        service.supprimer(id);
        return ResponseEntity.noContent().build();
    }
}
