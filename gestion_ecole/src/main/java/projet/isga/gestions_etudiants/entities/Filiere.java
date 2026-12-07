package projet.isga.gestions_etudiants.entities;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Entity
@Getter
@Setter
public class Filiere {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String nom;

    // Accepté en entrée ({"accreditation": {"id": 1}}), jamais renvoyé en sortie.
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "accreditation_id")
    @JsonProperty(access = JsonProperty.Access.WRITE_ONLY)
    private Accreditation accreditation;
}
