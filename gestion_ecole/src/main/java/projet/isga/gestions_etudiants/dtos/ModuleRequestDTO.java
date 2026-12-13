package projet.isga.gestions_etudiants.dtos;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record ModuleRequestDTO(
        @NotBlank(message = "Le nom du module est obligatoire")
        String nom,

        @NotNull(message = "Le coefficient du module est obligatoire")
        @Positive(message = "Le coefficient du module doit être strictement positif")
        @Max(value = 8, message = "Le coefficient ne peut pas dépasser 8")
        Integer coefficient,

        IdRef semestre,
        Long semestreId,
        Long professeurId
) {
    public record IdRef(Long id) {
    }

    public Long resolveSemestreId() {
        if (semestreId != null) {
            return semestreId;
        }
        return semestre != null ? semestre.id() : null;
    }
}
