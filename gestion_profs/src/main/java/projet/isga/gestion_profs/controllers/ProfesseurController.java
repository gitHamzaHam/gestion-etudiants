package projet.isga.gestion_profs.controllers;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import projet.isga.gestion_profs.dtos.ProfesseurRequestDTO;
import projet.isga.gestion_profs.dtos.ProfesseurResponseDTO;
import projet.isga.gestion_profs.services.IProfesseurService;

import java.net.URI;
import java.util.List;

@RestController
@RequestMapping("/api/professeurs")
public class ProfesseurController {

    private final IProfesseurService professeurService;

    public ProfesseurController(IProfesseurService professeurService) {
        this.professeurService = professeurService;
    }

    @GetMapping
    public List<ProfesseurResponseDTO> getAllProfesseurs() {
        return professeurService.listerTout();
    }

    @GetMapping("/{id}")
    public ProfesseurResponseDTO getProfesseurById(@PathVariable Long id) {
        return professeurService.trouverParId(id);
    }

    @GetMapping("/nom/{nom}")
    public List<ProfesseurResponseDTO> getProfesseursByNom(@PathVariable String nom) {
        return professeurService.trouverParNom(nom);
    }

    @PostMapping("/by-ids")
    public List<ProfesseurResponseDTO> getProfesseursByIds(@RequestBody(required = false) List<Long> ids) {
        return professeurService.trouverParIds(ids);
    }

    @PostMapping
    public ResponseEntity<ProfesseurResponseDTO> createProfesseur(@Valid @RequestBody ProfesseurRequestDTO request) {
        ProfesseurResponseDTO created = professeurService.ajouter(request);
        return ResponseEntity.created(URI.create("/api/professeurs/" + created.id())).body(created);
    }

    @PutMapping("/{id}")
    public ProfesseurResponseDTO updateProfesseur(
            @PathVariable Long id,
            @Valid @RequestBody ProfesseurRequestDTO request) {
        return professeurService.modifier(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteProfesseur(@PathVariable Long id) {
        professeurService.supprimer(id);
    }
}




