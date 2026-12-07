package projet.isga.gestion_enseignement.controllers;


import jakarta.validation.Valid;
import org.apache.coyote.Response;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import projet.isga.gestion_enseignement.dto.AffectationResponseDTO;
import projet.isga.gestion_enseignement.entities.Affectation;
import projet.isga.gestion_enseignement.services.IAffectationService;

import java.util.List;

@RestController
@RequestMapping("/api/affectations")
public class AffectationController {

    private final IAffectationService service;

    public AffectationController(IAffectationService service) {
        this.service = service;
    }


    @PostMapping
    public ResponseEntity<Affectation> creerAffectation(@Valid @RequestBody Affectation affectation) {
        Affectation nouvelleAffectation = service.creerAffectation(affectation);
        return ResponseEntity.ok(nouvelleAffectation);
    }

    @GetMapping
    public List<Affectation> afficherTout() {
        return service.afficherTout();
    }

    @PutMapping("/{id}")
    public ResponseEntity<Affectation> mettreAJourAffectation(@PathVariable Long id, @Valid @RequestBody Affectation affectation) {
        Affectation affectationMiseAJour = service.updateAffectation(id, affectation);
        return ResponseEntity.ok(affectationMiseAJour);
    }

    @GetMapping("/professeur/{professeurId}")
    public List<Affectation> trouverParProfesseur(@PathVariable Long professeurId) {
        return service.trouverParProfesseur(professeurId);


}
    @DeleteMapping("/{id}")
    public void supprimerAffectation(@PathVariable Long id) {
        service.supprimerAffectation(id);
    }

    @GetMapping({"/module/{moduleId}"})
    public List<Affectation> trouverParModule(@PathVariable Long moduleId) {
        return service.trouverParModule(moduleId);
    }

    @GetMapping("/{id}")
    public ResponseEntity<Affectation> trouverParId(@PathVariable Long id) {
        Affectation affectation = service.trouverParId(id);
        if (affectation != null) {
            return ResponseEntity.ok(affectation);
        } else {
            return ResponseEntity.notFound().build();
        }
    }
    
    @GetMapping("/{id}/complete")
    public ResponseEntity<AffectationResponseDTO> getAffectationComplete(@PathVariable Long id){
        AffectationResponseDTO affectationComplete = service.getAffectationComplete(id);
        return ResponseEntity.ok(affectationComplete);
    }

}

