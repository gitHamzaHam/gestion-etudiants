package projet.isga.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.jsonwebtoken.Claims;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import projet.isga.auth.services.JwtService;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AuthControllerIntegrationTest {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private JsonMapper jsonMapper;

	@Autowired
	private JwtService jwtService;

	@Autowired
	private AccessDeniedHandler accessDeniedHandler;

	@Test
	void loginWithValidAdminCredentialsReturnsJwtAndUserMetadata() throws Exception {
		String body = """
				{
				  "email": "admin@ecole.ma",
				  "password": "Admin123!"
				}
				""";

		MvcResult result = mockMvc.perform(post("/auth/login")
						.contentType(MediaType.APPLICATION_JSON)
						.content(body))
				.andExpect(status().isOk())
				.andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
				.andExpect(jsonPath("$.email").value("admin@ecole.ma"))
				.andExpect(jsonPath("$.fullName").value("Administrateur \u00c9cole"))
				.andExpect(jsonPath("$.role").value("ROLE_ADMIN"))
				.andExpect(jsonPath("$.token").isNotEmpty())
				.andReturn();

		JsonNode json = jsonMapper.readTree(result.getResponse().getContentAsString());
		String token = json.get("token").asString();
		Claims claims = jwtService.parseClaims(token);
		assertThat(claims.getSubject()).isEqualTo("admin@ecole.ma");
		assertThat(claims.get("email", String.class)).isEqualTo("admin@ecole.ma");
		assertThat(claims.get("fullName", String.class)).isEqualTo("Administrateur \u00c9cole");
		assertThat(claims.get("role", String.class)).isEqualTo("ROLE_ADMIN");
		assertThat(claims.get("provider", String.class)).isEqualTo("LOCAL");
	}

	@Test
	void loginWithValidGuestCredentialsReturnsJwtAndUserMetadata() throws Exception {
		String body = """
				{
				  "email": "invite@ecole.ma",
				  "password": "Invite123!"
				}
				""";

		MvcResult result = mockMvc.perform(post("/auth/login")
						.contentType(MediaType.APPLICATION_JSON)
						.content(body))
				.andExpect(status().isOk())
				.andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
				.andExpect(jsonPath("$.email").value("invite@ecole.ma"))
				.andExpect(jsonPath("$.fullName").value("Compte Invit\u00e9"))
				.andExpect(jsonPath("$.role").value("ROLE_GUEST"))
				.andExpect(jsonPath("$.token").isNotEmpty())
				.andReturn();

		JsonNode json = jsonMapper.readTree(result.getResponse().getContentAsString());
		String token = json.get("token").asString();
		Claims claims = jwtService.parseClaims(token);
		assertThat(claims.getSubject()).isEqualTo("invite@ecole.ma");
		assertThat(claims.get("email", String.class)).isEqualTo("invite@ecole.ma");
		assertThat(claims.get("fullName", String.class)).isEqualTo("Compte Invit\u00e9");
		assertThat(claims.get("role", String.class)).isEqualTo("ROLE_GUEST");
		assertThat(claims.get("provider", String.class)).isEqualTo("LOCAL");
	}

	@Test
	void loginWithInvalidPasswordReturns401ProblemDetail() throws Exception {
		String body = """
				{
				  "email": "admin@ecole.ma",
				  "password": "WrongPassword!"
				}
				""";

		mockMvc.perform(post("/auth/login")
						.contentType(MediaType.APPLICATION_JSON)
						.content(body))
				.andExpect(status().isUnauthorized())
				.andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
				.andExpect(jsonPath("$.status").value(401))
				.andExpect(jsonPath("$.title").isNotEmpty())
				.andExpect(jsonPath("$.detail").isNotEmpty());
	}

	@Test
	void loginWithInvalidPayloadReturns400ProblemDetail() throws Exception {
		String body = """
				{
				  "email": "not-an-email",
				  "password": ""
				}
				""";

		mockMvc.perform(post("/auth/login")
						.contentType(MediaType.APPLICATION_JSON)
						.content(body))
				.andExpect(status().isBadRequest())
				.andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
				.andExpect(jsonPath("$.status").value(400))
				.andExpect(jsonPath("$.title").isNotEmpty());
	}

	@Test
	void publicRegisterEndpointDoesNotExistAndIsUnauthorized() throws Exception {
		String body = """
				{
				  "email": "new@ecole.ma",
				  "password": "Password123!"
				}
				""";

		mockMvc.perform(post("/auth/register")
						.contentType(MediaType.APPLICATION_JSON)
						.content(body))
				.andExpect(status().isUnauthorized())
				.andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
				.andExpect(jsonPath("$.status").value(401));
	}

	@Test
	void oauth2AuthorizationEndpointIsNotPermitted() throws Exception {
		mockMvc.perform(get("/auth/oauth2/authorization/google"))
				.andExpect(status().isUnauthorized())
				.andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
				.andExpect(jsonPath("$.status").value(401));
	}

	@Test
	void accessDeniedHandlerReturns403ProblemDetail() throws Exception {
		MockHttpServletRequest request = new MockHttpServletRequest("GET", "/auth/admin");
		MockHttpServletResponse response = new MockHttpServletResponse();

		accessDeniedHandler.handle(request, response, new AccessDeniedException("Forbidden"));

		assertThat(response.getStatus()).isEqualTo(403);
		assertThat(response.getContentType()).startsWith(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
		JsonNode json = jsonMapper.readTree(response.getContentAsString());
		assertThat(json.get("status").asInt()).isEqualTo(403);
		assertThat(json.get("title").asString()).isEqualTo("Acc\u00e8s refus\u00e9");
		assertThat(json.get("detail").asString())
				.isEqualTo("Vous n'avez pas les permissions n\u00e9cessaires pour acc\u00e9der \u00e0 cette ressource.");
		assertThat(json.get("instance").asString()).isEqualTo("/auth/admin");
	}
}