package projet.isga.gestions_etudiants.dtos;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.util.List;

public record FiliereCascadeRequest(
        @NotBlank(message = "Le nom de la filière est obligatoire")
        String nom,

        @Valid
        List<@NotNull(message = "Un semestre ne peut pas être nul") @Valid SemestreCascadeRequest> semestres
) {
}