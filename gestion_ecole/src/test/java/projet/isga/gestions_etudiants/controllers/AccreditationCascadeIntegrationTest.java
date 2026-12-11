package projet.isga.gestions_etudiants.controllers;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import projet.isga.gestions_etudiants.entities.Accreditation;
import projet.isga.gestions_etudiants.repositories.AccreditationRepository;
import projet.isga.gestions_etudiants.repositories.FiliereRepository;
import projet.isga.gestions_etudiants.repositories.ModuleRepository;
import projet.isga.gestions_etudiants.repositories.SemestreRepository;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.matchesPattern;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AccreditationCascadeIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private AccreditationRepository accreditationRepository;

    @Autowired
    private FiliereRepository filiereRepository;

    @Autowired
    private SemestreRepository semestreRepository;

    @Autowired
    private ModuleRepository moduleRepository;

    @BeforeEach
    void cleanDatabase() {
        moduleRepository.deleteAll();
        semestreRepository.deleteAll();
        filiereRepository.deleteAll();
        accreditationRepository.deleteAll();
    }

    @Test
    void shouldCreateAccreditationCascadeAtomically() throws Exception {
        String payload = """
                {
                  "nom": "  Accréditation 2026-2029  ",
                  "description": "  Cycle Ingénieur  ",
                  "dateDebut": "2026-09-01",
                  "dateFin": "2029-07-31",
                  "filieres": [
                    {
                      "nom": "Génie Logiciel",
                      "semestres": [
                        {
                          "nom": "S1",
                          "modules": [
                            { "nom": "Algorithmique", "coefficient": 3 },
                            { "nom": "Bases de données", "coefficient": 2 }
                          ]
                        },
                        {
                          "nom": "S2",
                          "modules": [
                            { "nom": "Architecture Microservices", "coefficient": 4 }
                          ]
                        }
                      ]
                    },
                    {
                      "nom": "Data Science",
                      "semestres": [
                        {
                          "nom": "S1",
                          "modules": [
                            { "nom": "Statistiques", "coefficient": 3 }
                          ]
                        }
                      ]
                    }
                  ]
                }
                """;

        mockMvc.perform(post("/api/accreditations/cascade")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andExpect(header().string("Location", matchesPattern(".*/api/accreditations/\\d+$")))
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.nom").value("Accréditation 2026-2029"))
                .andExpect(jsonPath("$.description").value("Cycle Ingénieur"))
                .andExpect(jsonPath("$.dateDebut").value("2026-09-01"))
                .andExpect(jsonPath("$.dateFin").value("2029-07-31"))
                .andExpect(jsonPath("$.filieresCount").value(2))
                .andExpect(jsonPath("$.semestresCount").value(3))
                .andExpect(jsonPath("$.modulesCount").value(4))
                .andExpect(jsonPath("$.filieres[0].id").isNumber())
                .andExpect(jsonPath("$.filieres[0].nom").value("Génie Logiciel"))
                .andExpect(jsonPath("$.filieres[0].semestres[0].id").isNumber())
                .andExpect(jsonPath("$.filieres[0].semestres[0].modules[0].id").isNumber())
                .andExpect(jsonPath("$.filieres[0].semestres[0].modules[0].coefficient").value(3));

        assertThat(accreditationRepository.count()).isEqualTo(1);
        assertThat(filiereRepository.count()).isEqualTo(2);
        assertThat(semestreRepository.count()).isEqualTo(3);
        assertThat(moduleRepository.count()).isEqualTo(4);
    }

    @Test
    void shouldReturn400WhenBeanValidationFails() throws Exception {
        String payload = """
                {
                  "nom": "   ",
                  "description": "Cycle Ingénieur",
                  "dateDebut": "2026-09-01",
                  "dateFin": "2029-07-31",
                  "filieres": [
                    {
                      "nom": "Génie Logiciel",
                      "semestres": [
                        {
                          "nom": "S1",
                          "modules": [
                            { "nom": "Algorithmique", "coefficient": 0 }
                          ]
                        }
                      ]
                    }
                  ]
                }
                """;

        mockMvc.perform(post("/api/accreditations/cascade")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.errors.nom").exists())
                .andExpect(jsonPath("$.errors['filieres[0].semestres[0].modules[0].coefficient']").exists());

        assertThat(accreditationRepository.count()).isZero();
        assertThat(filiereRepository.count()).isZero();
        assertThat(semestreRepository.count()).isZero();
        assertThat(moduleRepository.count()).isZero();
    }

    @Test
    void shouldReturn400WhenDateDebutIsAfterDateFin() throws Exception {
        String payload = """
                {
                  "nom": "Accréditation Dates Invalides",
                  "description": "Test dates",
                  "dateDebut": "2029-09-01",
                  "dateFin": "2026-07-31",
                  "filieres": [
                    {
                      "nom": "Génie Logiciel",
                      "semestres": []
                    }
                  ]
                }
                """;

        mockMvc.perform(post("/api/accreditations/cascade")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.detail").value("La date de début ne peut pas être ultérieure à la date de fin"));

        assertThat(accreditationRepository.count()).isZero();
        assertThat(filiereRepository.count()).isZero();
        assertThat(semestreRepository.count()).isZero();
        assertThat(moduleRepository.count()).isZero();
    }

    @Test
    void shouldReturn409WhenAccreditationAlreadyExistsInDatabase() throws Exception {
        Accreditation existing = new Accreditation();
        existing.setNom("Accréditation Existante");
        existing.setDescription("Déjà en base");
        existing.setDateDebut("2025-09-01");
        existing.setDateFin("2028-07-31");
        accreditationRepository.save(existing);

        String payload = """
                {
                  "nom": "Accréditation Existante",
                  "description": "Nouvelle tentative",
                  "dateDebut": "2026-09-01",
                  "dateFin": "2029-07-31",
                  "filieres": [
                    {
                      "nom": "Génie Logiciel",
                      "semestres": [
                        {
                          "nom": "S1",
                          "modules": [
                            { "nom": "Java", "coefficient": 2 }
                          ]
                        }
                      ]
                    }
                  ]
                }
                """;

        mockMvc.perform(post("/api/accreditations/cascade")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isConflict())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(409));

        assertThat(accreditationRepository.count()).isEqualTo(1);
        assertThat(filiereRepository.count()).isZero();
        assertThat(semestreRepository.count()).isZero();
        assertThat(moduleRepository.count()).isZero();
    }

    @Test
    void shouldRollbackCompletelyWhenDuplicateModuleInSemestre() throws Exception {
        String payload = """
                {
                  "nom": "Accréditation Rollback Module",
                  "description": "Test rollback module dupliqué",
                  "dateDebut": "2026-09-01",
                  "dateFin": "2029-07-31",
                  "filieres": [
                    {
                      "nom": "Génie Logiciel",
                      "semestres": [
                        {
                          "nom": "S1",
                          "modules": [
                            { "nom": "Algorithmique", "coefficient": 3 },
                            { "nom": "  algorithmique  ", "coefficient": 2 }
                          ]
                        }
                      ]
                    }
                  ]
                }
                """;

        mockMvc.perform(post("/api/accreditations/cascade")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isConflict())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(409));

        assertThat(accreditationRepository.count()).isZero();
        assertThat(filiereRepository.count()).isZero();
        assertThat(semestreRepository.count()).isZero();
        assertThat(moduleRepository.count()).isZero();
    }

    @Test
    void shouldRollbackCompletelyWhenDuplicateSemestreInFiliere() throws Exception {
        String payload = """
                {
                  "nom": "Accréditation Rollback Semestre",
                  "description": "Test rollback semestre dupliqué",
                  "dateDebut": "2026-09-01",
                  "dateFin": "2029-07-31",
                  "filieres": [
                    {
                      "nom": "Génie Logiciel",
                      "semestres": [
                        {
                          "nom": "S1",
                          "modules": [
                            { "nom": "Algorithmique", "coefficient": 3 }
                          ]
                        },
                        {
                          "nom": " s1 ",
                          "modules": [
                            { "nom": "Réseau", "coefficient": 2 }
                          ]
                        }
                      ]
                    }
                  ]
                }
                """;

        mockMvc.perform(post("/api/accreditations/cascade")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isConflict())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(409));

        assertThat(accreditationRepository.count()).isZero();
        assertThat(filiereRepository.count()).isZero();
        assertThat(semestreRepository.count()).isZero();
        assertThat(moduleRepository.count()).isZero();
    }

    @Test
    void shouldRollbackCompletelyWhenModuleTriggersSqlDataIntegrityViolation() throws Exception {
        String tooLongModuleName = "M".repeat(300);
        String payload = """
                {
                  "nom": "Accréditation Rollback SQL",
                  "description": "Test rollback DataIntegrityViolationException",
                  "dateDebut": "2026-09-01",
                  "dateFin": "2029-07-31",
                  "filieres": [
                    {
                      "nom": "Génie Logiciel",
                      "semestres": [
                        {
                          "nom": "S1",
                          "modules": [
                            { "nom": "Module Valide", "coefficient": 2 },
                            { "nom": "%s", "coefficient": 3 }
                          ]
                        }
                      ]
                    }
                  ]
                }
                """.formatted(tooLongModuleName);

        mockMvc.perform(post("/api/accreditations/cascade")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isConflict())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(409));

        assertThat(accreditationRepository.count()).isZero();
        assertThat(filiereRepository.count()).isZero();
        assertThat(semestreRepository.count()).isZero();
        assertThat(moduleRepository.count()).isZero();
    }

    @Test
    void shouldCheckAccreditationExistenceWithTrimAndCaseInsensitivity() throws Exception {
        Accreditation existing = new Accreditation();
        existing.setNom("Accréditation 2026-2029");
        existing.setDescription("Cycle Ingénieur");
        existing.setDateDebut("2026-09-01");
        existing.setDateFin("2029-07-31");
        accreditationRepository.save(existing);

        mockMvc.perform(get("/api/accreditations/exists")
                        .param("nom", "Accréditation 2026-2029"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.exists").value(true));

        mockMvc.perform(get("/api/accreditations/exists")
                        .param("nom", "  accréditation 2026-2029  "))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.exists").value(true));

        mockMvc.perform(get("/api/accreditations/exists")
                        .param("nom", "Inexistante"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.exists").value(false));

        mockMvc.perform(get("/api/accreditations/exists")
                        .param("nom", "   "))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.exists").value(false));

        mockMvc.perform(get("/api/accreditations/exists"))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(400));
    }

    @Test
    void shouldReturn400WhenCascadeModuleCoefficientExceeds8() throws Exception {
        String payload = """
                {
                  "nom": "Accréditation Coef Trop Grand",
                  "description": "Cycle Ingénieur",
                  "dateDebut": "2026-09-01",
                  "dateFin": "2029-07-31",
                  "filieres": [
                    {
                      "nom": "Génie Logiciel",
                      "semestres": [
                        {
                          "nom": "S1",
                          "modules": [
                            { "nom": "Algorithmique", "coefficient": 9 }
                          ]
                        }
                      ]
                    }
                  ]
                }
                """;

        mockMvc.perform(post("/api/accreditations/cascade")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.errors['filieres[0].semestres[0].modules[0].coefficient']")
                        .value("Le coefficient ne peut pas dépasser 8"));

        assertThat(accreditationRepository.count()).isZero();
        assertThat(filiereRepository.count()).isZero();
        assertThat(semestreRepository.count()).isZero();
        assertThat(moduleRepository.count()).isZero();
    }

    @Test
    void shouldCreateAccreditationCascadeWhenModuleCoefficientIs8() throws Exception {
        String payload = """
                {
                  "nom": "Accréditation Coef Max 8",
                  "description": "Cycle Ingénieur",
                  "dateDebut": "2026-09-01",
                  "dateFin": "2029-07-31",
                  "filieres": [
                    {
                      "nom": "Génie Logiciel",
                      "semestres": [
                        {
                          "nom": "S1",
                          "modules": [
                            { "nom": "Projet Intégré", "coefficient": 8 }
                          ]
                        }
                      ]
                    }
                  ]
                }
                """;

        mockMvc.perform(post("/api/accreditations/cascade")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.filieres[0].semestres[0].modules[0].coefficient").value(8));

        assertThat(accreditationRepository.count()).isEqualTo(1);
        assertThat(filiereRepository.count()).isEqualTo(1);
        assertThat(semestreRepository.count()).isEqualTo(1);
        assertThat(moduleRepository.count()).isEqualTo(1);
    }

    @Test
    void shouldReturn409WhenAccreditationExistsWithDifferentCase() throws Exception {
        Accreditation existing = new Accreditation();
        existing.setNom("Accréditation Existante");
        existing.setDescription("Déjà en base");
        existing.setDateDebut("2025-09-01");
        existing.setDateFin("2028-07-31");
        accreditationRepository.save(existing);

        String payload = """
                {
                  "nom": "accréditation existante",
                  "description": "Doublon casse",
                  "dateDebut": "2026-09-01",
                  "dateFin": "2029-07-31",
                  "filieres": []
                }
                """;

        mockMvc.perform(post("/api/accreditations/cascade")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isConflict())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(409));

        assertThat(accreditationRepository.count()).isEqualTo(1);
    }
}