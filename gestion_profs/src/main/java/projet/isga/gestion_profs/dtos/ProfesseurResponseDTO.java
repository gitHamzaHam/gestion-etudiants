package projet.isga.gestion_profs.dtos;

import projet.isga.gestion_profs.entities.Professeur;
import projet.isga.gestion_profs.entities.TypeContrat;

public record ProfesseurResponseDTO(
        Long id,
        String nom,
        String prenom,
        String nomComplet,
        String email,
        String telephone,
        TypeContrat typeContrat
) {
    public static ProfesseurResponseDTO from(Professeur professeur) {
        String prenomVal = professeur.getPrenom() == null ? "" : professeur.getPrenom().trim();
        String nomVal = professeur.getNom() == null ? "" : professeur.getNom().trim();
        String nomComplet = (prenomVal + " " + nomVal).trim();
        return new ProfesseurResponseDTO(
                professeur.getId(),
                professeur.getNom(),
                professeur.getPrenom(),
                nomComplet,
                professeur.getEmail(),
                professeur.getTelephone(),
                professeur.getTypeContrat()
        );
    }
}
