package projet.isga.gestions_etudiants.dtos;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.util.List;

public record SemestreCascadeRequest(
        @NotBlank(message = "Le nom du semestre est obligatoire")
        String nom,

        @Valid
        List<@NotNull(message = "Un module ne peut pas être nul") @Valid ModuleCascadeRequest> modules
) {
}