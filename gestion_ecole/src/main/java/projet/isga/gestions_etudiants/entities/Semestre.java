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
public class Semestre {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String nom;

    // Accepté en entrée ({"filiere": {"id": 1}}), jamais renvoyé en sortie.
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "filiere_id")
    @JsonProperty(access = JsonProperty.Access.WRITE_ONLY)
    private Filiere filiere;

    // Chargé via @EntityGraph dans le repository (évite le N+1).
    // Lecture seule en JSON : les modules se créent via /api/modules.
    @OneToMany(mappedBy = "semestre", cascade = CascadeType.ALL)
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private List<Module> modules = new ArrayList<>();
}
