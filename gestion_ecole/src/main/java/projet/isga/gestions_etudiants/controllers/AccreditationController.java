package projet.isga.gestions_etudiants.controllers;

import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;
import projet.isga.gestions_etudiants.dtos.AccreditationCascadeRequest;
import projet.isga.gestions_etudiants.dtos.AccreditationCascadeResponse;
import projet.isga.gestions_etudiants.dtos.ExistsResponse;
import projet.isga.gestions_etudiants.entities.Accreditation;
import projet.isga.gestions_etudiants.services.IAccreditationService;

import java.net.URI;
import java.util.List;

@RestController
@RequestMapping("/api/accreditations")
public class AccreditationController {

    private final IAccreditationService accreditationService;

    public AccreditationController(IAccreditationService accreditationService) {
        this.accreditationService = accreditationService;
    }

    /** 200 OK */
    @GetMapping
    public ResponseEntity<List<Accreditation>> getAccreditations() {
        return ResponseEntity.ok(accreditationService.listerTout());
    }

    /** 200 OK | 404 Not Found */
    @GetMapping("/{id}")
    public ResponseEntity<Accreditation> getAccreditationById(@PathVariable Long id) {
        return ResponseEntity.ok(accreditationService.trouverParId(id));
    }

    /** 200 OK (liste éventuellement vide) | 400 Bad Request si "nom" est absent */
    @GetMapping("/recherche")
    public ResponseEntity<List<Accreditation>> getAccreditationsByNom(@RequestParam String nom) {
        return ResponseEntity.ok(accreditationService.trouverParNom(nom));
    }

    /** 200 OK | 400 Bad Request si "nom" est absent */
    @GetMapping("/exists")
    public ResponseEntity<ExistsResponse> existsByNom(@RequestParam String nom) {
        return ResponseEntity.ok(new ExistsResponse(accreditationService.existsByNom(nom)));
    }

    /** 201 Created + Location | 400 Bad Request | 409 Conflict (nom déjà utilisé) */
    @PostMapping
    public ResponseEntity<Accreditation> createAccreditation(@RequestBody Accreditation accreditation) {
        Accreditation creee = accreditationService.ajouter(accreditation);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}").buildAndExpand(creee.getId()).toUri();
        return ResponseEntity.created(location).body(creee);
    }

    /** 201 Created + Location | 400 Bad Request | 409 Conflict */
    @PostMapping("/cascade")
    public ResponseEntity<AccreditationCascadeResponse> createAccreditationCascade(
            @Valid @RequestBody AccreditationCascadeRequest request) {
        AccreditationCascadeResponse created = accreditationService.createCascade(request);
        URI location = ServletUriComponentsBuilder.fromCurrentContextPath()
                .path("/api/accreditations/{id}")
                .buildAndExpand(created.id())
                .toUri();
        return ResponseEntity.created(location).body(created);
    }

    /** 200 OK | 400 Bad Request | 404 Not Found | 409 Conflict */
    @PutMapping("/{id}")
    public ResponseEntity<Accreditation> updateAccreditation(@PathVariable Long id,
                                                             @RequestBody Accreditation accreditation) {
        return ResponseEntity.ok(accreditationService.modifier(id, accreditation));
    }

    /** 204 No Content | 404 Not Found | 409 Conflict (filières rattachées) */
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteAccreditation(@PathVariable Long id) {
        accreditationService.supprimer(id);
        return ResponseEntity.noContent().build();
    }
}