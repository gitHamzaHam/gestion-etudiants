package projet.isga.gestion_enseignement.dto;

import jakarta.validation.constraints.NotNull;

public record AffectationRequestDTO(
        @NotNull(message = "L'ID du professeur est obligatoire")
        Long professeurId,

        @NotNull(message = "L'ID du module est obligatoire")
        Long moduleId,

        String anneeAcademique,
        String typeCours
) {
}
