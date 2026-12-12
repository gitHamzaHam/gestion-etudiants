package projet.isga.gestion_enseignement.dto;

public record ModuleProfesseurDTO(
        Long moduleId,
        Long professeurId,
        String professeurNomComplet,
        String typeContrat
) {
}
