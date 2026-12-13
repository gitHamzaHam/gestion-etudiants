package projet.isga.gestion_enseignement.dto;

import java.util.List;

public record ProfesseurParcoursResponseDTO(
        Long professeurId,
        String professeurNomComplet,
        String typeContrat,
        List<ModuleParcoursItemDTO> modules,
        List<SemestreParcoursDTO> semestres,
        List<FiliereParcoursDTO> filieres,
        List<AccreditationParcoursDTO> accreditations
) {
    public record ModuleParcoursItemDTO(
            Long id,
            String nom,
            int coefficient,
            Long semestreId,
            String semestreNom,
            Long filiereId,
            String filiereNom,
            Long accreditationId,
            String accreditationNom,
            String anneeAcademique,
            String typeCours
    ) {
    }

    public record SemestreParcoursDTO(
            Long id,
            String nom,
            Long filiereId,
            String filiereNom
    ) {
    }

    public record FiliereParcoursDTO(
            Long id,
            String nom,
            Long accreditationId,
            String accreditationNom
    ) {
    }

    public record AccreditationParcoursDTO(
            Long id,
            String nom,
            String description,
            String dateDebut,
            String dateFin
    ) {
    }
}
