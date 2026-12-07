package projet.isga.gestions_etudiants.controllers;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;
import projet.isga.gestions_etudiants.entities.Semestre;
import projet.isga.gestions_etudiants.services.ISemestreService;

import java.net.URI;
import java.util.List;

@RestController
@RequestMapping("/api/semestres")
public class SemestreController {

    private final ISemestreService semestreService;

    public SemestreController(ISemestreService semestreService) {
        this.semestreService = semestreService;
    }

    /** 200 OK */
    @GetMapping
    public ResponseEntity<List<Semestre>> getAllSemestres() {
        return ResponseEntity.ok(semestreService.listerTout());
    }

    /** 200 OK | 404 Not Found */
    @GetMapping("/{id}")
    public ResponseEntity<Semestre> getSemestreById(@PathVariable Long id) {
        return ResponseEntity.ok(semestreService.trouverParId(id));
    }

    /** 200 OK (liste éventuellement vide) | 404 Not Found (filière inexistante) */
    @GetMapping("/filiere/{id}")
    public ResponseEntity<List<Semestre>> getSemestreByFiliere(@PathVariable Long id) {
        return ResponseEntity.ok(semestreService.trouverParFiliereId(id));
    }

    /** 200 OK (liste éventuellement vide) | 404 Not Found (filière inexistante) */
    @GetMapping("/recherche")
    public ResponseEntity<List<Semestre>> getSemestresByNomAndFiliere(@RequestParam String nom,
                                                                      @RequestParam Long idFiliere) {
        return ResponseEntity.ok(semestreService.trouverParNom(nom, idFiliere));
    }

    /** 201 Created + Location | 400 Bad Request | 404 Not Found (filière inexistante) | 409 Conflict */
    @PostMapping
    public ResponseEntity<Semestre> createSemestre(@RequestBody Semestre semestre) {
        Semestre cree = semestreService.ajouter(semestre);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}").buildAndExpand(cree.getId()).toUri();
        return ResponseEntity.created(location).body(cree);
    }

    /** 200 OK | 400 Bad Request | 404 Not Found | 409 Conflict */
    @PutMapping("/{id}")
    public ResponseEntity<Semestre> updateSemestre(@PathVariable Long id, @RequestBody Semestre semestre) {
        return ResponseEntity.ok(semestreService.modifier(id, semestre));
    }

    /** 204 No Content | 404 Not Found */
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteSemestre(@PathVariable Long id) {
        semestreService.supprimer(id);
        return ResponseEntity.noContent().build();
    }
}
