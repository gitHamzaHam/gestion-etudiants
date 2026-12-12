package projet.isga.gestions_etudiants.dtos;

public record AffectationDTO(
        Long id,
        Long professeurId,
        Long moduleId,
        String anneeAcademique,
        String typeCours
) {
}
