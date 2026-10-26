package projet.isga.gestions_etudiants.controllers;

import org.springframework.web.bind.annotation.*;
import projet.isga.gestions_etudiants.entities.Filiere;
import projet.isga.gestions_etudiants.services.IFiliereService;

import java.util.List;

@RestController
@RequestMapping("/api/filieres")
public class FiliereController {


    private final IFiliereService filiereService;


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

    @GetMapping("/nom/{nom}")
    public List<Filiere> getFilieresByNom(@PathVariable String nom) {
        return filiereService.trouverParNom(nom);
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
        return filiereService.trouverParAccreditation(id);
    }
}