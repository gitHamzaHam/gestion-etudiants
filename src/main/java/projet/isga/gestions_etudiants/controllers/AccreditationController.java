package projet.isga.gestions_etudiants.controllers;


import org.springframework.web.bind.annotation.*;
import projet.isga.gestions_etudiants.entities.Accreditation;
import projet.isga.gestions_etudiants.services.AccreditationService;
import projet.isga.gestions_etudiants.services.IAccreditationService;

import java.util.List;

@RestController
@RequestMapping("/api/accreditations")
public class AccreditationController {

    private final IAccreditationService accreditationService;
    public AccreditationController(IAccreditationService accreditationService) {
        this.accreditationService = accreditationService;
    }

    @GetMapping
    public List<Accreditation> getAccreditations() {
        return accreditationService.listerTout();
    }

    @GetMapping("/{id}")
    public Accreditation getAccreditationById(@PathVariable Long id) {
        return accreditationService.trouverParId(id);
    }
    @GetMapping("/{recherche}")
    public List<Accreditation> getAccreditationsByNom(@PathVariable String nom) {
        return accreditationService.trouverParNom(nom);


    }
    @PostMapping
    public Accreditation createAccreditation(@RequestBody Accreditation accreditation) {
        return accreditationService.ajouter(accreditation);
    }

    // PUT : http://localhost:8080/api/accreditations/1
    @PutMapping("/{id}")
    public Accreditation updateAccreditation(@PathVariable Long id, @RequestBody Accreditation accreditation) {
        accreditation.setId(id);
        return accreditationService.modifier(accreditation);
    }

    // DELETE : http://localhost:8080/api/accreditations/1
    @DeleteMapping("/{id}")
    public void deleteAccreditation(@PathVariable Long id) {
        accreditationService.supprimer(id);
    }

}
