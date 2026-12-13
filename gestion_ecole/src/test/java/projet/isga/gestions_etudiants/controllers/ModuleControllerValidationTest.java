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
import projet.isga.gestions_etudiants.entities.Filiere;
import projet.isga.gestions_etudiants.entities.Module;
import projet.isga.gestions_etudiants.entities.Semestre;
import projet.isga.gestions_etudiants.repositories.AccreditationRepository;
import projet.isga.gestions_etudiants.repositories.FiliereRepository;
import projet.isga.gestions_etudiants.repositories.ModuleRepository;
import projet.isga.gestions_etudiants.repositories.SemestreRepository;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ModuleControllerValidationTest {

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

    private Semestre semestre;

    @BeforeEach
    void setUp() {
        moduleRepository.deleteAll();
        semestreRepository.deleteAll();
        filiereRepository.deleteAll();
        accreditationRepository.deleteAll();

        Accreditation accreditation = new Accreditation();
        accreditation.setNom("Accréditation Test");
        accreditation.setDescription("Cycle Ingénieur");
        accreditation.setDateDebut("2026-09-01");
        accreditation.setDateFin("2029-07-31");
        accreditation = accreditationRepository.save(accreditation);

        Filiere filiere = new Filiere();
        filiere.setNom("Génie Logiciel");
        filiere.setAccreditation(accreditation);
        filiere = filiereRepository.save(filiere);

        Semestre s = new Semestre();
        s.setNom("S1");
        s.setFiliere(filiere);
        semestre = semestreRepository.save(s);
    }

    @Test
    void shouldCreateModuleWhenCoefficientIs8() throws Exception {
        String payload = """
                {
                  "nom": "Architecture Microservices",
                  "coefficient": 8,
                  "semestre": { "id": %d }
                }
                """.formatted(semestre.getId());

        mockMvc.perform(post("/api/modules")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.nom").value("Architecture Microservices"))
                .andExpect(jsonPath("$.coefficient").value(8));

        assertThat(moduleRepository.count()).isEqualTo(1);
    }

    @Test
    void shouldReturn400WhenCreateModuleWithCoefficientGreaterThan8() throws Exception {
        String payload = """
                {
                  "nom": "Architecture Microservices",
                  "coefficient": 9,
                  "semestre": { "id": %d }
                }
                """.formatted(semestre.getId());

        mockMvc.perform(post("/api/modules")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.errors.coefficient").value("Le coefficient ne peut pas dépasser 8"));

        assertThat(moduleRepository.count()).isZero();
    }

    @Test
    void shouldReturn400WhenCreateModuleWithCoefficient0() throws Exception {
        String payload = """
                {
                  "nom": "Architecture Microservices",
                  "coefficient": 0,
                  "semestre": { "id": %d }
                }
                """.formatted(semestre.getId());

        mockMvc.perform(post("/api/modules")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.errors.coefficient")
                        .value("Le coefficient du module doit être strictement positif"));

        assertThat(moduleRepository.count()).isZero();
    }

    @Test
    void shouldReturn400WhenUpdateModuleWithCoefficientGreaterThan8AndKeepOriginalCoefficient() throws Exception {
        Module existing = new Module();
        existing.setNom("Algorithmique");
        existing.setCoefficient(3);
        existing.setSemestre(semestre);
        existing = moduleRepository.save(existing);

        String payload = """
                {
                  "nom": "Algorithmique Avancée",
                  "coefficient": 9,
                  "semestre": { "id": %d }
                }
                """.formatted(semestre.getId());

        mockMvc.perform(put("/api/modules/" + existing.getId())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.errors.coefficient").value("Le coefficient ne peut pas dépasser 8"));

        Module reloaded = moduleRepository.findById(existing.getId()).orElseThrow();
        assertThat(reloaded.getCoefficient()).isEqualTo(3);
    }

    @Test
    void shouldUpdateModuleWhenCoefficientIs8() throws Exception {
        Module existing = new Module();
        existing.setNom("Algorithmique");
        existing.setCoefficient(3);
        existing.setSemestre(semestre);
        existing = moduleRepository.save(existing);

        String payload = """
                {
                  "nom": "Algorithmique Avancée",
                  "coefficient": 8,
                  "semestre": { "id": %d }
                }
                """.formatted(semestre.getId());

        mockMvc.perform(put("/api/modules/" + existing.getId())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(existing.getId()))
                .andExpect(jsonPath("$.nom").value("Algorithmique Avancée"))
                .andExpect(jsonPath("$.coefficient").value(8));

        Module reloaded = moduleRepository.findById(existing.getId()).orElseThrow();
        assertThat(reloaded.getCoefficient()).isEqualTo(8);
    }
}
