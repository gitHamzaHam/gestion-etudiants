package projet.isga.gestion_enseignement.dto;

public class ModuleDTO {
    private Long id;
    private String nom;
    private int coefficient;
    private Long semestreId;
    private String semestreNom;
    private Long filiereId;
    private String filiereNom;
    private Long accreditationId;
    private String accreditationNom;
    private String accreditationDescription;
    private String accreditationDateDebut;
    private String accreditationDateFin;

    public ModuleDTO() {
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getNom() {
        return nom;
    }

    public void setNom(String nom) {
        this.nom = nom;
    }

    public int getCoefficient() {
        return coefficient;
    }

    public void setCoefficient(int coefficient) {
        this.coefficient = coefficient;
    }

    public Long getSemestreId() {
        return semestreId;
    }

    public void setSemestreId(Long semestreId) {
        this.semestreId = semestreId;
    }

    public String getSemestreNom() {
        return semestreNom;
    }

    public void setSemestreNom(String semestreNom) {
        this.semestreNom = semestreNom;
    }

    public Long getFiliereId() {
        return filiereId;
    }

    public void setFiliereId(Long filiereId) {
        this.filiereId = filiereId;
    }

    public String getFiliereNom() {
        return filiereNom;
    }

    public void setFiliereNom(String filiereNom) {
        this.filiereNom = filiereNom;
    }

    public Long getAccreditationId() {
        return accreditationId;
    }

    public void setAccreditationId(Long accreditationId) {
        this.accreditationId = accreditationId;
    }

    public String getAccreditationNom() {
        return accreditationNom;
    }

    public void setAccreditationNom(String accreditationNom) {
        this.accreditationNom = accreditationNom;
    }

    public String getAccreditationDescription() {
        return accreditationDescription;
    }

    public void setAccreditationDescription(String accreditationDescription) {
        this.accreditationDescription = accreditationDescription;
    }

    public String getAccreditationDateDebut() {
        return accreditationDateDebut;
    }

    public void setAccreditationDateDebut(String accreditationDateDebut) {
        this.accreditationDateDebut = accreditationDateDebut;
    }

    public String getAccreditationDateFin() {
        return accreditationDateFin;
    }

    public void setAccreditationDateFin(String accreditationDateFin) {
        this.accreditationDateFin = accreditationDateFin;
    }
}
