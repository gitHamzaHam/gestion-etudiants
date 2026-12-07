package projet.isga.gestions_etudiants.entities;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.util.ArrayList;
import java.util.List;

@Entity
@Getter
@Setter
public class Accreditation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String nom;
    private String description;
    private String dateDebut;
    private String dateFin;

    // LAZY + chargement via @EntityGraph dans le repository (évite le N+1).
    // Lecture seule en JSON : les filières se créent via /api/filieres.
    @OneToMany(mappedBy = "accreditation", fetch = FetchType.LAZY)
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private List<Filiere> filieres = new ArrayList<>();
}
