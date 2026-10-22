package projet.isga.gestion_profs.controllers;


import org.springframework.web.bind.annotation.*;
import projet.isga.gestion_profs.entities.Professeur;
import projet.isga.gestion_profs.services.IProfesseurService;

import java.util.List;

@RestController
@RequestMapping("/api/professeurs")
public class ProfesseurController {

    private final IProfesseurService professeurService;

    public ProfesseurController(IProfesseurService professeurService) { this.professeurService = professeurService; }


    @GetMapping
    public List<Professeur> getAllProfesseurs() {
        return professeurService.listerTout();
    }

    @GetMapping("/{id}")

    public Professeur getProfesseurById(@PathVariable Long id) {
        return professeurService.trouverParId(id);
    }

    @GetMapping("/nom/{nom}")
    public List<Professeur> getProfesseursByNom(@PathVariable String nom) {
        return professeurService.trouverParNom(nom);
    }

    @GetMapping("/module/{idModule}")
    public List<Professeur> getProfesseursByModuleId(@PathVariable Long idModule) {
        return professeurService.trouverParModuleId(idModule);
    }

    @PostMapping
    public Professeur createProfesseur(@RequestBody Professeur professeur) {
        return professeurService.ajouter(professeur);
    }

    @PutMapping("/{id}")
    public Professeur updateProfesseur(@PathVariable Long id, @RequestBody Professeur professeur) {
        professeur.setId(id);
        return professeurService.modifier(professeur);

    }

    @DeleteMapping("/{id}")
    public void deleteProfesseur(@PathVariable Long id) {
        professeurService.supprimer(id);
    }

}




