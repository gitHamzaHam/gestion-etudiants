package projet.isga.gestions_etudiants.entities;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Positive;
import lombok.Getter;
import lombok.Setter;

@Entity
@Getter
@Setter
public class Module {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String nom;

    @Positive(message = "Le coefficient du module doit être strictement positif")
    @Max(value = 8, message = "Le coefficient ne peut pas dépasser 8")
    private int coefficient;

    // Accepté en entrée ({"semestre": {"id": 1}}), jamais renvoyé en sortie.
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "semestre_id")
    @JsonProperty(access = JsonProperty.Access.WRITE_ONLY)
    private Semestre semestre;
}
