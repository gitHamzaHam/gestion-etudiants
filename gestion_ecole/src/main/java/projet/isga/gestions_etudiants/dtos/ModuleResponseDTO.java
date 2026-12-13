package projet.isga.gestions_etudiants.dtos;

import projet.isga.gestions_etudiants.entities.Accreditation;
import projet.isga.gestions_etudiants.entities.Filiere;
import projet.isga.gestions_etudiants.entities.Module;
import projet.isga.gestions_etudiants.entities.Semestre;

public record ModuleResponseDTO(
        Long id,
        String nom,
        int coefficient,
        Long semestreId,
        String semestreNom,
        Long filiereId,
        String filiereNom,
        Long accreditationId,
        String accreditationNom,
        String accreditationDescription,
        String accreditationDateDebut,
        String accreditationDateFin,
        Long professeurId,
        String professeurNomComplet,
        String professeurTypeContrat
) {
    public static ModuleResponseDTO from(Module module, ModuleProfesseurDTO prof) {
        Semestre semestre = module.getSemestre();
        Filiere filiere = semestre != null ? semestre.getFiliere() : null;
        Accreditation accreditation = filiere != null ? filiere.getAccreditation() : null;

        return new ModuleResponseDTO(
                module.getId(),
                module.getNom(),
                module.getCoefficient(),
                semestre != null ? semestre.getId() : null,
                semestre != null ? semestre.getNom() : null,
                filiere != null ? filiere.getId() : null,
                filiere != null ? filiere.getNom() : null,
                accreditation != null ? accreditation.getId() : null,
                accreditation != null ? accreditation.getNom() : null,
                accreditation != null ? accreditation.getDescription() : null,
                accreditation != null ? accreditation.getDateDebut() : null,
                accreditation != null ? accreditation.getDateFin() : null,
                prof != null ? prof.professeurId() : null,
                prof != null ? prof.professeurNomComplet() : null,
                prof != null ? prof.typeContrat() : null
        );
    }
}
