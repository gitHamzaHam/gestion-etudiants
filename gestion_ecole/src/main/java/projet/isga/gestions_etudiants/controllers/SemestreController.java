package projet.isga.gestions_etudiants.controllers;

import org.springframework.web.bind.annotation.*;
import projet.isga.gestions_etudiants.entities.Semestre;
import projet.isga.gestions_etudiants.services.ISemestreService;

import java.util.List;

@RestController
@RequestMapping("/api/semestres")

public class SemestreController {

    private final ISemestreService semestreService;

    public SemestreController(ISemestreService semestreService) {
        this.semestreService = semestreService;
    }

    @GetMapping
    public List<Semestre> getAllSemestres() {
        return semestreService.listerTout();
    }

    @GetMapping("/{id}")
    public Semestre getSemestreById(@PathVariable Long id) {
        return semestreService.trouverParId(id);
    }

    @GetMapping("/nom/{nom}/filiere/{idFiliere}")
    public List<Semestre> getSemestresByNomAndFiliere(@PathVariable String nom, @PathVariable Long idFiliere) {
        return semestreService.trouverParNom(nom, idFiliere);
    }

    @PostMapping
    public Semestre createSemestre(@RequestBody Semestre semestre) {
        return semestreService.ajouter(semestre);
    }

    @PutMapping("/{id}")
    public Semestre updateSemestre(@PathVariable Long id, @RequestBody Semestre semestre) {
        semestre.setId(id);
        return semestreService.modifier(semestre);
    }

    @DeleteMapping("/{id}")
    public void deleteSemestre(@PathVariable Long id) {
        semestreService.supprimer(id);
    }
    @GetMapping("/filiere/{id}")
    public List<Semestre> getSemestreByFiliere(@PathVariable Long id) {
        return semestreService.trouverParFiliereId(id);
    }

}
