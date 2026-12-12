package projet.isga.gestions_etudiants.dtos;

public record AffectationCreateRequestDTO(
        Long professeurId,
        Long moduleId,
        String anneeAcademique,
        String typeCours
) {
}
