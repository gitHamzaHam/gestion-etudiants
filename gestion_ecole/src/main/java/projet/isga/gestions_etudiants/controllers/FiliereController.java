package projet.isga.gestions_etudiants.controllers;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;
import projet.isga.gestions_etudiants.entities.Filiere;
import projet.isga.gestions_etudiants.services.IFiliereService;

import java.net.URI;
import java.util.List;

@RestController
@RequestMapping("/api/filieres")
public class FiliereController {

    private final IFiliereService filiereService;

    public FiliereController(IFiliereService filiereService) {
        this.filiereService = filiereService;
    }

    /** 200 OK */
    @GetMapping
    public ResponseEntity<List<Filiere>> getFilieres() {
        return ResponseEntity.ok(filiereService.listerTout());
    }

    /** 200 OK | 404 Not Found */
    @GetMapping("/{id}")
    public ResponseEntity<Filiere> getFiliereById(@PathVariable Long id) {
        return ResponseEntity.ok(filiereService.trouverParId(id));
    }

    /** 200 OK (liste éventuellement vide) | 400 Bad Request si "nom" est absent */
    @GetMapping("/recherche")
    public ResponseEntity<List<Filiere>> getFilieresByNom(@RequestParam String nom) {
        return ResponseEntity.ok(filiereService.trouverParNom(nom));
    }

    /** 200 OK (liste éventuellement vide) | 404 Not Found (accréditation inexistante) */
    @GetMapping("/accreditation/{id}")
    public ResponseEntity<List<Filiere>> getFilieresByAccreditation(@PathVariable Long id) {
        return ResponseEntity.ok(filiereService.trouverParAccreditation(id));
    }

    /** 201 Created + Location | 400 Bad Request | 404 Not Found (accréditation inexistante) | 409 Conflict */
    @PostMapping
    public ResponseEntity<Filiere> createFiliere(@RequestBody Filiere filiere) {
        Filiere creee = filiereService.ajouter(filiere);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}").buildAndExpand(creee.getId()).toUri();
        return ResponseEntity.created(location).body(creee);
    }

    /** 200 OK | 400 Bad Request | 404 Not Found | 409 Conflict */
    @PutMapping("/{id}")
    public ResponseEntity<Filiere> updateFiliere(@PathVariable Long id, @RequestBody Filiere filiere) {
        return ResponseEntity.ok(filiereService.modifier(id, filiere));
    }

    /** 204 No Content | 404 Not Found | 409 Conflict (semestres rattachés) */
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteFiliere(@PathVariable Long id) {
        filiereService.supprimer(id);
        return ResponseEntity.noContent().build();
    }
}
