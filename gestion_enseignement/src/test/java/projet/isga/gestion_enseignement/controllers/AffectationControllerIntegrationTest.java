package projet.isga.gestion_enseignement.controllers;

import feign.FeignException;
import feign.Request;
import feign.RequestTemplate;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import projet.isga.gestion_enseignement.clients.ModuleRestClient;
import projet.isga.gestion_enseignement.clients.ProfesseurRestClient;
import projet.isga.gestion_enseignement.dto.ModuleDTO;
import projet.isga.gestion_enseignement.dto.ProfesseurDTO;
import projet.isga.gestion_enseignement.entities.Affectation;
import projet.isga.gestion_enseignement.repositories.AffectationRepository;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.hasSize;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AffectationControllerIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private AffectationRepository affectationRepository;

    @MockitoBean
    private ProfesseurRestClient profClient;

    @MockitoBean
    private ModuleRestClient moduleClient;

    @BeforeEach
    void setUp() {
        affectationRepository.deleteAll();
    }

    @Test
    void shouldAllowSameProfessorOnMultipleModulesAndRejectDuplicatePair() throws Exception {
        ProfesseurDTO prof = buildProf(10L, "Karim", "Alami", "PERMANENT");
        when(profClient.getProfesseurById(10L)).thenReturn(prof);

        mockMvc.perform(post("/api/enseignements")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"professeurId": 10, "moduleId": 101}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.professeurId").value(10))
                .andExpect(jsonPath("$.moduleId").value(101))
                .andExpect(jsonPath("$.typeCours").value("CM"));

        mockMvc.perform(post("/api/enseignements")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"professeurId": 10, "moduleId": 102, "anneeAcademique": "2026-2027", "typeCours": "TD"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.moduleId").value(102))
                .andExpect(jsonPath("$.typeCours").value("TD"));

        mockMvc.perform(post("/api/enseignements")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"professeurId": 10, "moduleId": 101}
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.title").value("Conflit"));
    }

    @Test
    void shouldReturnNotFoundWhenProfessorDoesNotExist() throws Exception {
        Request request = Request.create(Request.HttpMethod.GET, "/api/professeurs/999",
                Map.of(), null, StandardCharsets.UTF_8, new RequestTemplate());
        when(profClient.getProfesseurById(999L))
                .thenThrow(new FeignException.NotFound("Not found", request, null, null));

        mockMvc.perform(post("/api/enseignements")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"professeurId": 999, "moduleId": 101}
                                """))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.title").value("Ressource introuvable"));
    }

    @Test
    void shouldReturnProfessorsByModulesInSingleBatchCall() throws Exception {
        Affectation a1 = new Affectation();
        a1.setProfesseurId(10L);
        a1.setModuleId(101L);
        a1.setAnneeAcademique("2026-2027");
        a1.setTypeCours("CM");
        affectationRepository.save(a1);

        Affectation a2 = new Affectation();
        a2.setProfesseurId(20L);
        a2.setModuleId(102L);
        a2.setAnneeAcademique("2026-2027");
        a2.setTypeCours("TP");
        affectationRepository.save(a2);

        when(profClient.getProfesseursByIds(anyList())).thenReturn(List.of(
                buildProf(10L, "Karim", "Alami", "PERMANENT"),
                buildProf(20L, "Salma", "Tazi", "TEMPORAIRE")
        ));

        mockMvc.perform(post("/api/enseignements/by-modules")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("[101, 102, 999]"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[*].moduleId", containsInAnyOrder(101, 102)))
                .andExpect(jsonPath("$[*].professeurNomComplet", containsInAnyOrder("Karim Alami", "Salma Tazi")))
                .andExpect(jsonPath("$[*].typeContrat", containsInAnyOrder("PERMANENT", "TEMPORAIRE")));

        verify(profClient, times(1)).getProfesseursByIds(anyList());
    }

    @Test
    void shouldReturnParcoursProfesseurWithDeduplicatedHierarchy() throws Exception {
        ProfesseurDTO prof = buildProf(10L, "Karim", "Alami", "PERMANENT");
        when(profClient.getProfesseurById(10L)).thenReturn(prof);

        Affectation a1 = new Affectation();
        a1.setProfesseurId(10L);
        a1.setModuleId(101L);
        a1.setAnneeAcademique("2026-2027");
        a1.setTypeCours("CM");
        affectationRepository.save(a1);

        Affectation a2 = new Affectation();
        a2.setProfesseurId(10L);
        a2.setModuleId(102L);
        a2.setAnneeAcademique("2026-2027");
        a2.setTypeCours("TD");
        affectationRepository.save(a2);

        when(moduleClient.getModulesByIds(anyList())).thenReturn(List.of(
                buildModule(101L, "Java Avancé", 3, 1L, "S1", 5L, "Génie Logiciel", 9L, "Accréditation 2026"),
                buildModule(102L, "Architecture Microservices", 4, 1L, "S1", 5L, "Génie Logiciel", 9L, "Accréditation 2026")
        ));

        mockMvc.perform(get("/api/enseignements/professeur/{professeurId}/parcours", 10L))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.professeurId").value(10))
                .andExpect(jsonPath("$.professeurNomComplet").value("Karim Alami"))
                .andExpect(jsonPath("$.typeContrat").value("PERMANENT"))
                .andExpect(jsonPath("$.modules", hasSize(2)))
                .andExpect(jsonPath("$.semestres", hasSize(1)))
                .andExpect(jsonPath("$.filieres", hasSize(1)))
                .andExpect(jsonPath("$.accreditations", hasSize(1)));

        verify(moduleClient, times(1)).getModulesByIds(anyList());
    }

    @Test
    void shouldAssignAndCreateBatchAndDelete() throws Exception {
        when(profClient.getProfesseursByIds(anyList())).thenReturn(List.of(
                buildProf(10L, "Karim", "Alami", "PERMANENT"),
                buildProf(20L, "Salma", "Tazi", "TEMPORAIRE")
        ));
        when(profClient.getProfesseurById(20L)).thenReturn(buildProf(20L, "Salma", "Tazi", "TEMPORAIRE"));

        mockMvc.perform(post("/api/enseignements/batch")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                [
                                  {"professeurId": 10, "moduleId": 101},
                                  {"professeurId": 20, "moduleId": 102}
                                ]
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$", hasSize(2)));

        mockMvc.perform(put("/api/enseignements/assign")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"professeurId": 20, "moduleId": 101}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.professeurId").value(20))
                .andExpect(jsonPath("$.moduleId").value(101));

        List<Affectation> mod101 = affectationRepository.findByModuleId(101L);
        assertThat(mod101).hasSize(1);
        assertThat(mod101.getFirst().getProfesseurId()).isEqualTo(20L);

        Long toDelete = mod101.getFirst().getId();
        mockMvc.perform(delete("/api/enseignements/{id}", toDelete))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/affectations/{id}", toDelete))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
    }

    private ProfesseurDTO buildProf(Long id, String prenom, String nom, String typeContrat) {
        ProfesseurDTO dto = new ProfesseurDTO();
        dto.setId(id);
        dto.setPrenom(prenom);
        dto.setNom(nom);
        dto.setNomComplet(prenom + " " + nom);
        dto.setEmail(prenom.toLowerCase() + "@isga.ma");
        dto.setTelephone("0612345678");
        dto.setTypeContrat(typeContrat);
        return dto;
    }

    private ModuleDTO buildModule(
            Long id,
            String nom,
            int coeff,
            Long semId,
            String semNom,
            Long filId,
            String filNom,
            Long accId,
            String accNom) {
        ModuleDTO dto = new ModuleDTO();
        dto.setId(id);
        dto.setNom(nom);
        dto.setCoefficient(coeff);
        dto.setSemestreId(semId);
        dto.setSemestreNom(semNom);
        dto.setFiliereId(filId);
        dto.setFiliereNom(filNom);
        dto.setAccreditationId(accId);
        dto.setAccreditationNom(accNom);
        dto.setAccreditationDescription("Cycle Ingénieur");
        dto.setAccreditationDateDebut("2026-09-01");
        dto.setAccreditationDateFin("2029-07-31");
        return dto;
    }
}
