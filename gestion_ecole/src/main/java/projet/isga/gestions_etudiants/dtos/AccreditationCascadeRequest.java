package projet.isga.gestions_etudiants.dtos;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;
import java.util.List;

public record AccreditationCascadeRequest(
        @NotBlank(message = "Le nom de l'accréditation est obligatoire")
        String nom,

        @NotBlank(message = "La description de l'accréditation est obligatoire")
        String description,

        @NotNull(message = "La date de début est obligatoire")
        LocalDate dateDebut,

        @NotNull(message = "La date de fin est obligatoire")
        LocalDate dateFin,

        @Valid
        List<@NotNull(message = "Une filière ne peut pas être nulle") @Valid FiliereCascadeRequest> filieres
) {
}