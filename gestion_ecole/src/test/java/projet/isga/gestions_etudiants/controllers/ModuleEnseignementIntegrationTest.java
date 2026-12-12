package projet.isga.gestions_etudiants.controllers;

import feign.FeignException;
import feign.Request;
import feign.RequestTemplate;
import jakarta.persistence.EntityManagerFactory;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import projet.isga.gestions_etudiants.clients.EnseignementRestClient;
import projet.isga.gestions_etudiants.dtos.AffectationCreateRequestDTO;
import projet.isga.gestions_etudiants.dtos.AffectationDTO;
import projet.isga.gestions_etudiants.dtos.ModuleProfesseurDTO;
import projet.isga.gestions_etudiants.entities.Accreditation;
import projet.isga.gestions_etudiants.entities.Filiere;
import projet.isga.gestions_etudiants.entities.Module;
import projet.isga.gestions_etudiants.entities.Semestre;
import projet.isga.gestions_etudiants.repositories.AccreditationRepository;
import projet.isga.gestions_etudiants.repositories.FiliereRepository;
import projet.isga.gestions_etudiants.repositories.ModuleRepository;
import projet.isga.gestions_etudiants.repositories.SemestreRepository;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = "spring.jpa.properties.hibernate.generate_statistics=true")
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ModuleEnseignementIntegrationTest {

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

    @Autowired
    private EntityManagerFactory entityManagerFactory;

    @MockitoBean
    private EnseignementRestClient enseignementRestClient;

    private Accreditation accreditation;
    private Filiere filiere;
    private Semestre semestre;

    @BeforeEach
    void setUp() {
        moduleRepository.deleteAll();
        semestreRepository.deleteAll();
        filiereRepository.deleteAll();
        accreditationRepository.deleteAll();

        accreditation = new Accreditation();
        accreditation.setNom("Accréditation 2026");
        accreditation.setDescription("Cycle Ingénieur");
        accreditation.setDateDebut("2026-09-01");
        accreditation.setDateFin("2029-07-31");
        accreditation = accreditationRepository.save(accreditation);

        filiere = new Filiere();
        filiere.setNom("Génie Logiciel");
        filiere.setAccreditation(accreditation);
        filiere = filiereRepository.save(filiere);

        semestre = new Semestre();
        semestre.setNom("S1");
        semestre.setFiliere(filiere);
        semestre = semestreRepository.save(semestre);
    }

    @Test
    void shouldCreateModuleWithOptionalProfessorAssignmentAndWithoutProfessor() throws Exception {
        when(enseignementRestClient.creerAffectation(any(AffectationCreateRequestDTO.class)))
                .thenAnswer(inv -> {
                    AffectationCreateRequestDTO req = inv.getArgument(0);
                    return new AffectationDTO(1L, req.professeurId(), req.moduleId(), "2026-2027", "CM");
                });
        when(enseignementRestClient.trouverProfesseursParModules(anyList()))
                .thenAnswer(inv -> {
                    List<Long> ids = inv.getArgument(0);
                    return List.of(new ModuleProfesseurDTO(ids.getFirst(), 10L, "Karim Alami", "PERMANENT"));
                });

        mockMvc.perform(post("/api/modules")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "nom": "Microservices",
                                  "coefficient": 4,
                                  "semestreId": %d,
                                  "professeurId": 10
                                }
                                """.formatted(semestre.getId())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.nom").value("Microservices"))
                .andExpect(jsonPath("$.semestreNom").value("S1"))
                .andExpect(jsonPath("$.filiereNom").value("Génie Logiciel"))
                .andExpect(jsonPath("$.accreditationNom").value("Accréditation 2026"))
                .andExpect(jsonPath("$.professeurId").value(10))
                .andExpect(jsonPath("$.professeurNomComplet").value("Karim Alami"))
                .andExpect(jsonPath("$.professeurTypeContrat").value("PERMANENT"));

        verify(enseignementRestClient, times(1)).creerAffectation(any(AffectationCreateRequestDTO.class));

        mockMvc.perform(post("/api/modules")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "nom": "Base de Données",
                                  "coefficient": 3,
                                  "semestre": {"id": %d}
                                }
                                """.formatted(semestre.getId())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.nom").value("Base de Données"))
                .andExpect(jsonPath("$.professeurId").value(nullValue()))
                .andExpect(jsonPath("$.professeurNomComplet").value(nullValue()));

        verify(enseignementRestClient, times(1)).creerAffectation(any(AffectationCreateRequestDTO.class));
    }

    @Test
    void shouldUpdateModuleAndAssignProfessor() throws Exception {
        Module existing = new Module();
        existing.setNom("Algo");
        existing.setCoefficient(3);
        existing.setSemestre(semestre);
        existing = moduleRepository.save(existing);

        when(enseignementRestClient.assignerProfesseurAuModule(any(AffectationCreateRequestDTO.class)))
                .thenReturn(new AffectationDTO(2L, 20L, existing.getId(), "2026-2027", "CM"));
        when(enseignementRestClient.trouverProfesseursParModules(List.of(existing.getId())))
                .thenReturn(List.of(new ModuleProfesseurDTO(existing.getId(), 20L, "Salma Tazi", "TEMPORAIRE")));

        mockMvc.perform(put("/api/modules/{id}", existing.getId())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "nom": "Algo Avancé",
                                  "coefficient": 5,
                                  "semestreId": %d,
                                  "professeurId": 20
                                }
                                """.formatted(semestre.getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nom").value("Algo Avancé"))
                .andExpect(jsonPath("$.professeurId").value(20))
                .andExpect(jsonPath("$.professeurNomComplet").value("Salma Tazi"))
                .andExpect(jsonPath("$.professeurTypeContrat").value("TEMPORAIRE"));

        verify(enseignementRestClient, times(1)).assignerProfesseurAuModule(any(AffectationCreateRequestDTO.class));
    }

    @Test
    void shouldBatchHydrateModulesWithoutNPlusOneSqlOrHttp() throws Exception {
        Module m1 = new Module();
        m1.setNom("Java");
        m1.setCoefficient(4);
        m1.setSemestre(semestre);
        m1 = moduleRepository.save(m1);

        Module m2 = new Module();
        m2.setNom("Spring Boot");
        m2.setCoefficient(5);
        m2.setSemestre(semestre);
        m2 = moduleRepository.save(m2);

        Module m3 = new Module();
        m3.setNom("DevOps");
        m3.setCoefficient(3);
        m3.setSemestre(semestre);
        m3 = moduleRepository.save(m3);

        when(enseignementRestClient.trouverProfesseursParModules(anyList()))
                .thenReturn(List.of(
                        new ModuleProfesseurDTO(m1.getId(), 10L, "Karim Alami", "PERMANENT"),
                        new ModuleProfesseurDTO(m2.getId(), 20L, "Salma Tazi", "TEMPORAIRE")
                ));

        Statistics stats = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
        stats.clear();

        mockMvc.perform(get("/api/modules"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(3)))
                .andExpect(jsonPath("$[0].professeurNomComplet").value("Karim Alami"))
                .andExpect(jsonPath("$[1].professeurNomComplet").value("Salma Tazi"))
                .andExpect(jsonPath("$[2].professeurNomComplet").value(nullValue()));

        assertThat(stats.getPrepareStatementCount()).isEqualTo(1L);
        verify(enseignementRestClient, times(1)).trouverProfesseursParModules(anyList());

        mockMvc.perform(get("/api/modules/recherche").param("nom", "spring"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].nom").value("Spring Boot"))
                .andExpect(jsonPath("$[0].professeurNomComplet").value("Salma Tazi"));

        mockMvc.perform(post("/api/modules/by-ids")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("[" + m1.getId() + "," + m2.getId() + "]"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].accreditationNom").value("Accréditation 2026"));
    }

    @Test
    void shouldDegradeGracefullyWhenEnseignementServiceFailsOnRead() throws Exception {
        Module m1 = new Module();
        m1.setNom("Réseau");
        m1.setCoefficient(3);
        m1.setSemestre(semestre);
        moduleRepository.save(m1);

        Request req = Request.create(Request.HttpMethod.POST, "/api/enseignements/by-modules",
                Map.of(), null, StandardCharsets.UTF_8, new RequestTemplate());
        when(enseignementRestClient.trouverProfesseursParModules(anyList()))
                .thenThrow(new FeignException.ServiceUnavailable("Unavailable", req, null, null));

        mockMvc.perform(get("/api/modules"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].nom").value("Réseau"))
                .andExpect(jsonPath("$[0].professeurId").value(nullValue()))
                .andExpect(jsonPath("$[0].professeurNomComplet").value(nullValue()));
    }

    @Test
    void shouldCreateCascadeWithOptionalProfessorAssignmentsInSingleBatch() throws Exception {
        when(enseignementRestClient.creerEnBatch(anyList())).thenReturn(List.of());

        String payload = """
                {
                  "nom": "Accréditation Cascade Prof",
                  "description": "Cycle Ingénieur",
                  "dateDebut": "2026-09-01",
                  "dateFin": "2029-07-31",
                  "filieres": [
                    {
                      "nom": "IA & Data",
                      "semestres": [
                        {
                          "nom": "S1",
                          "modules": [
                            { "nom": "Machine Learning", "coefficient": 4, "professeurId": 10 },
                            { "nom": "Python", "coefficient": 2 }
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
                .andExpect(jsonPath("$.modulesCount").value(2))
                .andExpect(jsonPath("$.filieres[0].semestres[0].modules[0].professeurId").value(10))
                .andExpect(jsonPath("$.filieres[0].semestres[0].modules[1].professeurId").value(nullValue()));

        verify(enseignementRestClient, times(1)).creerEnBatch(anyList());
        verify(enseignementRestClient, never()).creerAffectation(any());
    }
}
