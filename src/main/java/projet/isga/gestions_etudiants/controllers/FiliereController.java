package projet.isga.gestions_etudiants.controllers;

import org.springframework.web.bind.annotation.*;
import projet.isga.gestions_etudiants.entities.Filiere;
import projet.isga.gestions_etudiants.services.IFiliereService; // <-- CHANGEMENT : Import de l'interface spécifique

import java.util.List;

@RestController
@RequestMapping("/api/filieres")
public class FiliereController {

    // <-- CHANGEMENT : On utilise IFiliereService au lieu de IService
    private final IFiliereService filiereService;

    // <-- CHANGEMENT : On injecte IFiliereService
    public FiliereController(IFiliereService filiereService) {
        this.filiereService = filiereService;
    }

    @GetMapping
    public List<Filiere> getFilieres() {
        return filiereService.listerTout();
    }

    @GetMapping("/{id}")
    public Filiere getFiliereById(@PathVariable Long id) {
        return filiereService.trouverParId(id);
    }

    @PostMapping
    public Filiere createFiliere(@RequestBody Filiere filiere) {
        return filiereService.ajouter(filiere);
    }

    @PutMapping("/{id}")
    public Filiere updateFiliere(@PathVariable Long id, @RequestBody Filiere filiere) {
        filiere.setId(id);
        return filiereService.modifier(filiere);
    }

    @DeleteMapping("/{id}")
    public void deleteFiliere(@PathVariable Long id) {
        filiereService.supprimer(id);
    }

    @GetMapping("/accreditation/{id}")
    public List<Filiere> getFilieresByAccreditation(@PathVariable Long id) {
        // Maintenant, cette ligne fonctionne parfaitement !
        return filiereService.trouverParAccreditation(id);
    }
}