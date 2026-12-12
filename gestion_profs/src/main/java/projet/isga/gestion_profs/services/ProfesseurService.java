package projet.isga.gestion_profs.services;

import com.ecole.common.exception.ConflictException;
import com.ecole.common.exception.ResourceNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import projet.isga.gestion_profs.dtos.ProfesseurRequestDTO;
import projet.isga.gestion_profs.dtos.ProfesseurResponseDTO;
import projet.isga.gestion_profs.entities.Professeur;
import projet.isga.gestion_profs.repositories.ProfesseurRepository;

import java.util.List;
import java.util.Objects;

@Service
@Transactional(readOnly = true)
public class ProfesseurService implements IProfesseurService {

    private final ProfesseurRepository repository;

    public ProfesseurService(ProfesseurRepository repository) {
        this.repository = repository;
    }

    @Override
    @Transactional
    public ProfesseurResponseDTO ajouter(ProfesseurRequestDTO request) {
        String email = request.email().trim();
        if (repository.existsByEmailIgnoreCase(email)) {
            throw new ConflictException("Un professeur avec cet email existe déjà : " + email);
        }
        Professeur professeur = new Professeur();
        applyFields(professeur, request, email);
        return ProfesseurResponseDTO.from(repository.save(professeur));
    }

    @Override
    public List<ProfesseurResponseDTO> listerTout() {
        return repository.findAll().stream()
                .map(ProfesseurResponseDTO::from)
                .toList();
    }

    @Override
    public ProfesseurResponseDTO trouverParId(Long id) {
        return repository.findById(id)
                .map(ProfesseurResponseDTO::from)
                .orElseThrow(() -> ResourceNotFoundException.of("Professeur", id));
    }

    @Override
    @Transactional
    public ProfesseurResponseDTO modifier(Long id, ProfesseurRequestDTO request) {
        Professeur existing = repository.findById(id)
                .orElseThrow(() -> ResourceNotFoundException.of("Professeur", id));
        String email = request.email().trim();
        if (repository.existsByEmailIgnoreCaseAndIdNot(email, id)) {
            throw new ConflictException("Un professeur avec cet email existe déjà : " + email);
        }
        applyFields(existing, request, email);
        return ProfesseurResponseDTO.from(repository.save(existing));
    }

    @Override
    @Transactional
    public void supprimer(Long id) {
        if (!repository.existsById(id)) {
            throw ResourceNotFoundException.of("Professeur", id);
        }
        repository.deleteById(id);
    }

    @Override
    public List<ProfesseurResponseDTO> trouverParNom(String nom) {
        if (nom == null || nom.isBlank()) {
            return List.of();
        }
        return repository.findByNomIgnoreCase(nom.trim()).stream()
                .map(ProfesseurResponseDTO::from)
                .toList();
    }

    @Override
    public List<ProfesseurResponseDTO> trouverParIds(List<Long> ids) {
        if (ids == null || ids.isEmpty()) {
            return List.of();
        }
        List<Long> uniqueIds = ids.stream()
                .filter(Objects::nonNull)
                .distinct()
                .toList();
        if (uniqueIds.isEmpty()) {
            return List.of();
        }
        return repository.findAllById(uniqueIds).stream()
                .map(ProfesseurResponseDTO::from)
                .toList();
    }

    private void applyFields(Professeur professeur, ProfesseurRequestDTO request, String trimmedEmail) {
        professeur.setNom(request.nom().trim());
        professeur.setPrenom(request.prenom().trim());
        professeur.setEmail(trimmedEmail);
        professeur.setTelephone(request.telephone().trim());
        professeur.setTypeContrat(request.typeContrat());
    }
}
