package projet.isga.gestions_etudiants.controllers;

import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;
import projet.isga.gestions_etudiants.dtos.ModuleRequestDTO;
import projet.isga.gestions_etudiants.dtos.ModuleResponseDTO;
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
    public ResponseEntity<List<ModuleResponseDTO>> getAllModules() {
        return ResponseEntity.ok(service.listerToutEnrichi());
    }

    /** 200 OK | 404 Not Found */
    @GetMapping("/{id}")
    public ResponseEntity<ModuleResponseDTO> getModuleById(@PathVariable Long id) {
        return ResponseEntity.ok(service.trouverParIdEnrichi(id));
    }

    /** 200 OK */
    @GetMapping("/recherche")
    public ResponseEntity<List<ModuleResponseDTO>> searchModules(
            @RequestParam(required = false) String nom,
            @RequestParam(required = false) Long semestreId) {
        return ResponseEntity.ok(service.rechercherEnrichi(nom, semestreId));
    }

    /** 200 OK (liste éventuellement vide) | 404 Not Found (semestre inexistant) */
    @GetMapping("/semestre/{semestreId}")
    public ResponseEntity<List<ModuleResponseDTO>> getModulesBySemestre(@PathVariable Long semestreId) {
        return ResponseEntity.ok(service.trouverParSemestreEnrichi(semestreId));
    }

    /** 200 OK (liste éventuellement vide) | 404 Not Found (filière inexistante) */
    @GetMapping("/filiere/{filiereId}")
    public ResponseEntity<List<ModuleResponseDTO>> getModulesByFiliere(@PathVariable Long filiereId) {
        return ResponseEntity.ok(service.trouverParFiliereEnrichi(filiereId));
    }

    /** 200 OK */
    @PostMapping("/by-ids")
    public ResponseEntity<List<ModuleResponseDTO>> getModulesByIds(@RequestBody(required = false) List<Long> ids) {
        return ResponseEntity.ok(service.trouverParIdsPourParcours(ids));
    }

    /** 201 Created + Location | 400 Bad Request | 404 Not Found | 409 Conflict */
    @PostMapping
    public ResponseEntity<ModuleResponseDTO> createModule(@Valid @RequestBody ModuleRequestDTO request) {
        ModuleResponseDTO cree = service.creer(request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}").buildAndExpand(cree.id()).toUri();
        return ResponseEntity.created(location).body(cree);
    }

    /** 200 OK | 400 Bad Request | 404 Not Found | 409 Conflict */
    @PutMapping("/{id}")
    public ResponseEntity<ModuleResponseDTO> updateModule(
            @PathVariable Long id,
            @Valid @RequestBody ModuleRequestDTO request) {
        return ResponseEntity.ok(service.modifier(id, request));
    }

    /** 204 No Content | 404 Not Found */
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteModule(@PathVariable Long id) {
        service.supprimer(id);
        return ResponseEntity.noContent().build();
    }
}
