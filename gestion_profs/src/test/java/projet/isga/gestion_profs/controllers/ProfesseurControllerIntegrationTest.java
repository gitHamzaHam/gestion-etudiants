package projet.isga.gestion_profs.controllers;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import projet.isga.gestion_profs.entities.Professeur;
import projet.isga.gestion_profs.entities.TypeContrat;
import projet.isga.gestion_profs.repositories.ProfesseurRepository;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ProfesseurControllerIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ProfesseurRepository professeurRepository;

    @BeforeEach
    void setUp() {
        professeurRepository.deleteAll();
    }

    @Test
    void shouldCreateReadUpdateAndDeleteProfesseur() throws Exception {
        String createPayload = """
                {
                  "nom": "  Alami  ",
                  "prenom": "  Karim  ",
                  "email": "karim.alami@isga.ma",
                  "telephone": "0612345678",
                  "typeContrat": "PERMANENT"
                }
                """;

        mockMvc.perform(post("/api/professeurs")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createPayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.nom").value("Alami"))
                .andExpect(jsonPath("$.prenom").value("Karim"))
                .andExpect(jsonPath("$.nomComplet").value("Karim Alami"))
                .andExpect(jsonPath("$.typeContrat").value("PERMANENT"));

        Professeur saved = professeurRepository.findAll().getFirst();

        mockMvc.perform(get("/api/professeurs/{id}", saved.getId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nomComplet").value("Karim Alami"))
                .andExpect(jsonPath("$.typeContrat").value("PERMANENT"));

        mockMvc.perform(get("/api/professeurs/nom/{nom}", "alami"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].id").value(saved.getId()));

        String updatePayload = """
                {
                  "nom": "Alami",
                  "prenom": "Karim",
                  "email": "karim.alami@isga.ma",
                  "telephone": "0699887766",
                  "typeContrat": "TEMPORAIRE"
                }
                """;

        mockMvc.perform(put("/api/professeurs/{id}", saved.getId())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(updatePayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.telephone").value("0699887766"))
                .andExpect(jsonPath("$.typeContrat").value("TEMPORAIRE"));

        mockMvc.perform(delete("/api/professeurs/{id}", saved.getId()))
                .andExpect(status().isNoContent());

        assertThat(professeurRepository.count()).isZero();
    }

    @Test
    void shouldRejectMissingTypeContratWithProblemDetail() throws Exception {
        String invalidPayload = """
                {
                  "nom": "Bennani",
                  "prenom": "Sara",
                  "email": "sara.bennani@isga.ma",
                  "telephone": "0611223344"
                }
                """;

        mockMvc.perform(post("/api/professeurs")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(invalidPayload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.errors.typeContrat").exists());
    }

    @Test
    void shouldReturnConflictOnDuplicateEmail() throws Exception {
        Professeur existing = new Professeur();
        existing.setNom("El Fassi");
        existing.setPrenom("Nadia");
        existing.setEmail("nadia.elfassi@isga.ma");
        existing.setTelephone("0600112233");
        existing.setTypeContrat(TypeContrat.PERMANENT);
        professeurRepository.save(existing);

        String duplicatePayload = """
                {
                  "nom": "Autre",
                  "prenom": "Test",
                  "email": "NADIA.ELFASSI@ISGA.MA",
                  "telephone": "0655443322",
                  "typeContrat": "TEMPORAIRE"
                }
                """;

        mockMvc.perform(post("/api/professeurs")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(duplicatePayload))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.title").value("Conflit"));
    }

    @Test
    void shouldReturnNotFoundForUnknownProfesseurId() throws Exception {
        mockMvc.perform(get("/api/professeurs/{id}", 9999L))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.title").value("Ressource introuvable"));
    }

    @Test
    void shouldReturnProfesseursByIdsBatch() throws Exception {
        Professeur p1 = new Professeur();
        p1.setNom("Idrissi");
        p1.setPrenom("Omar");
        p1.setEmail("omar.idrissi@isga.ma");
        p1.setTelephone("0611111111");
        p1.setTypeContrat(TypeContrat.PERMANENT);
        p1 = professeurRepository.save(p1);

        Professeur p2 = new Professeur();
        p2.setNom("Tazi");
        p2.setPrenom("Salma");
        p2.setEmail("salma.tazi@isga.ma");
        p2.setTelephone("0622222222");
        p2.setTypeContrat(TypeContrat.TEMPORAIRE);
        p2 = professeurRepository.save(p2);

        mockMvc.perform(post("/api/professeurs/by-ids")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("[" + p1.getId() + "," + p2.getId() + "," + p1.getId() + "]"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[*].nomComplet", containsInAnyOrder("Omar Idrissi", "Salma Tazi")))
                .andExpect(jsonPath("$[*].typeContrat", containsInAnyOrder("PERMANENT", "TEMPORAIRE")));

        mockMvc.perform(post("/api/professeurs/by-ids")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("[]"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));
    }
}
