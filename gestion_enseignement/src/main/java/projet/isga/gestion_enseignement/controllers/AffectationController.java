package projet.isga.gestion_enseignement.controllers;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import projet.isga.gestion_enseignement.dto.AffectationRequestDTO;
import projet.isga.gestion_enseignement.dto.AffectationResponseDTO;
import projet.isga.gestion_enseignement.dto.ModuleProfesseurDTO;
import projet.isga.gestion_enseignement.dto.ProfesseurParcoursResponseDTO;
import projet.isga.gestion_enseignement.entities.Affectation;
import projet.isga.gestion_enseignement.services.IAffectationService;

import java.net.URI;
import java.util.List;

@RestController
@RequestMapping({"/api/affectations", "/api/enseignements"})
public class AffectationController {

    private final IAffectationService service;

    public AffectationController(IAffectationService service) {
        this.service = service;
    }

    @PostMapping
    public ResponseEntity<Affectation> creerAffectation(@Valid @RequestBody AffectationRequestDTO request) {
        Affectation created = service.creerAffectation(request);
        return ResponseEntity.created(URI.create("/api/enseignements/" + created.getId())).body(created);
    }

    @PostMapping("/batch")
    public ResponseEntity<List<Affectation>> creerEnBatch(
            @Valid @RequestBody List<@Valid AffectationRequestDTO> requests) {
        List<Affectation> created = service.creerEnBatch(requests);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PutMapping("/assign")
    public ResponseEntity<Affectation> assignerProfesseurAuModule(@Valid @RequestBody AffectationRequestDTO request) {
        return ResponseEntity.ok(service.assignerProfesseurAuModule(request));
    }

    @PostMapping("/by-modules")
    public List<ModuleProfesseurDTO> trouverProfesseursParModules(
            @RequestBody(required = false) List<Long> moduleIds) {
        return service.trouverProfesseursParModules(moduleIds);
    }

    @GetMapping("/professeur/{professeurId}/parcours")
    public ProfesseurParcoursResponseDTO getParcoursProfesseur(@PathVariable Long professeurId) {
        return service.getParcoursProfesseur(professeurId);
    }

    @GetMapping
    public List<Affectation> afficherTout() {
        return service.afficherTout();
    }

    @GetMapping("/{id}")
    public Affectation trouverParId(@PathVariable Long id) {
        return service.trouverParId(id);
    }

    @PutMapping("/{id}")
    public Affectation mettreAJourAffectation(
            @PathVariable Long id,
            @Valid @RequestBody AffectationRequestDTO request) {
        return service.updateAffectation(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void supprimerAffectation(@PathVariable Long id) {
        service.supprimerAffectation(id);
    }

    @GetMapping("/professeur/{professeurId}")
    public List<Affectation> trouverParProfesseur(@PathVariable Long professeurId) {
        return service.trouverParProfesseur(professeurId);
    }

    @GetMapping("/module/{moduleId}")
    public List<Affectation> trouverParModule(@PathVariable Long moduleId) {
        return service.trouverParModule(moduleId);
    }

    @GetMapping("/{id}/complete")
    public AffectationResponseDTO getAffectationComplete(@PathVariable Long id) {
        return service.getAffectationComplete(id);
    }
}

