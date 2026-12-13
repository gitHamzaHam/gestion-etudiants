package projet.isga.gestions_etudiants.dtos;

public record ModuleProfesseurDTO(
        Long moduleId,
        Long professeurId,
        String professeurNomComplet,
        String typeContrat
) {
}
