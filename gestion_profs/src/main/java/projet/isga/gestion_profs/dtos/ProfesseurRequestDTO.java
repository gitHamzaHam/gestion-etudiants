package projet.isga.gestion_profs.dtos;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import projet.isga.gestion_profs.entities.TypeContrat;

public record ProfesseurRequestDTO(
        @NotBlank(message = "Le nom du professeur est obligatoire")
        String nom,

        @NotBlank(message = "Le prénom du professeur est obligatoire")
        String prenom,

        @NotBlank(message = "L'email du professeur est obligatoire")
        @Email(message = "L'email du professeur doit être valide")
        String email,

        @NotBlank(message = "Le numéro de téléphone du professeur est obligatoire")
        String telephone,

        @NotNull(message = "Le type de contrat est obligatoire")
        TypeContrat typeContrat
) {
}
