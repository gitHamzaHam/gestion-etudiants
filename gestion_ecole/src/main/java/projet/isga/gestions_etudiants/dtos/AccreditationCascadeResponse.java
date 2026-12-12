package projet.isga.gestions_etudiants.dtos;

import java.util.List;

public record AccreditationCascadeResponse(
        Long id,
        String nom,
        String description,
        String dateDebut,
        String dateFin,
        int filieresCount,
        int semestresCount,
        int modulesCount,
        List<FiliereCascadeResponse> filieres
) {
    public record FiliereCascadeResponse(
            Long id,
            String nom,
            List<SemestreCascadeResponse> semestres
    ) {
    }

    public record SemestreCascadeResponse(
            Long id,
            String nom,
            List<ModuleCascadeResponse> modules
    ) {
    }

    public record ModuleCascadeResponse(
            Long id,
            String nom,
            int coefficient,
            Long professeurId
    ) {
        public ModuleCascadeResponse(Long id, String nom, int coefficient) {
            this(id, nom, coefficient, null);
        }
    }
}