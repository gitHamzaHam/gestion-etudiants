package projet.isga.gestion_enseignement.entities;


import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

@Entity
@Table(
        name = "affectation",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_affectation_professeur_module",
                columnNames = {"professeur_id", "module_id"}
        )
)
public class Affectation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @NotNull(message = "L'ID du professeur est obligatoire")
    @Column(name = "professeur_id", nullable = false)
    private Long professeurId;

    @NotNull(message = "L'ID du module est obligatoire")
    @Column(name = "module_id", nullable = false)
    private Long moduleId;

    @NotBlank(message = "L'année académique est obligatoire")
    private String anneeAcademique;

    @NotBlank(message = "Le type de cours est obligatoire")
    private String typeCours;

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Long getProfesseurId() {
        return professeurId;
    }

    public void setProfesseurId(Long professeurId) {
        this.professeurId = professeurId;
    }

    public Long getModuleId() {
        return moduleId;
    }

    public void setModuleId(Long moduleId) {
        this.moduleId = moduleId;
    }

    public String getAnneeAcademique() {
        return anneeAcademique;
    }

    public void setAnneeAcademique(String anneeAcademique) {
        this.anneeAcademique = anneeAcademique;
    }

    public String getTypeCours() {
        return typeCours;
    }

    public void setTypeCours(String typeCours) {
        this.typeCours = typeCours;
    }
}
