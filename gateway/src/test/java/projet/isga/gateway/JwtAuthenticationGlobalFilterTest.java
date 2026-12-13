package projet.isga.gateway;

import static org.assertj.core.api.Assertions.assertThat;

import com.sun.net.httpserver.HttpServer;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import javax.crypto.SecretKey;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.reactive.server.WebTestClient;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
class JwtAuthenticationGlobalFilterTest {

	private static final String TEST_SECRET = "dev-isga-microservices-jwt-secret-key-at-least-32-bytes-long-2026";
	private static final SecretKey SIGNING_KEY = Keys.hmacShaKeyFor(TEST_SECRET.getBytes(StandardCharsets.UTF_8));

	private static HttpServer mockDownstream;
	private static int mockPort;

	@LocalServerPort
	private int port;

	private WebTestClient webTestClient;

	@BeforeAll
	static void startMockDownstream() throws IOException {
		mockDownstream = HttpServer.create(new InetSocketAddress(0), 0);
		mockDownstream.createContext("/", exchange -> {
			byte[] payload = exchange.getRequestURI().toString().getBytes(StandardCharsets.UTF_8);
			exchange.getResponseHeaders().add("Content-Type", "text/plain");
			exchange.sendResponseHeaders(200, payload.length);
			try (OutputStream os = exchange.getResponseBody()) {
				os.write(payload);
			}
		});
		mockDownstream.start();
		mockPort = mockDownstream.getAddress().getPort();
	}

	@AfterAll
	static void stopMockDownstream() {
		if (mockDownstream != null) {
			mockDownstream.stop(0);
		}
	}

	@DynamicPropertySource
	static void registerMockRoutes(DynamicPropertyRegistry registry) {
		String mockBaseUrl = "http://localhost:" + mockPort;
		String prefix = "spring.cloud.gateway.server.webflux.routes";

		registry.add(prefix + "[0].id", () -> "auth-route");
		registry.add(prefix + "[0].uri", () -> mockBaseUrl);
		registry.add(prefix + "[0].predicates[0]", () -> "Path=/auth/login");

		registry.add(prefix + "[1].id", () -> "ecole-route");
		registry.add(prefix + "[1].uri", () -> mockBaseUrl);
		registry.add(prefix + "[1].predicates[0]", () -> "Path=/gestion-ecole/**");
		registry.add(prefix + "[1].filters[0]", () -> "StripPrefix=1");

		registry.add(prefix + "[2].id", () -> "profs-route");
		registry.add(prefix + "[2].uri", () -> mockBaseUrl);
		registry.add(prefix + "[2].predicates[0]", () -> "Path=/gestion-profs/**");
		registry.add(prefix + "[2].filters[0]", () -> "StripPrefix=1");

		registry.add(prefix + "[3].id", () -> "affect-route");
		registry.add(prefix + "[3].uri", () -> mockBaseUrl);
		registry.add(prefix + "[3].predicates[0]", () -> "Path=/gestion-enseignement/**");
		registry.add(prefix + "[3].filters[0]", () -> "StripPrefix=1");
	}

	@BeforeEach
	void setUpClient() {
		this.webTestClient = WebTestClient.bindToServer()
				.baseUrl("http://localhost:" + port)
				.build();
	}

	private String createJwt(String role, Instant expiration) {
		return Jwts.builder()
				.subject("user@ecole.ma")
				.claim("email", "user@ecole.ma")
				.claim("fullName", "Test User")
				.claim("role", role)
				.issuedAt(Date.from(Instant.now()))
				.expiration(Date.from(expiration))
				.signWith(SIGNING_KEY)
				.compact();
	}

	@Test
	void missingAuthorizationHeaderReturns401ProblemDetail() {
		webTestClient.get()
				.uri("/gestion-ecole/etudiants")
				.exchange()
				.expectStatus().isUnauthorized()
				.expectHeader().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON)
				.expectBody()
				.jsonPath("$.status").isEqualTo(401)
				.jsonPath("$.title").isNotEmpty()
				.jsonPath("$.detail").isNotEmpty();
	}

	@Test
	void malformedAuthorizationHeaderReturns401ProblemDetail() {
		webTestClient.get()
				.uri("/gestion-profs/profs")
				.header(HttpHeaders.AUTHORIZATION, "Basic dXNlcjpwYXNz")
				.exchange()
				.expectStatus().isUnauthorized()
				.expectHeader().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON)
				.expectBody()
				.jsonPath("$.status").isEqualTo(401);
	}

	@Test
	void invalidSignatureTokenReturns401ProblemDetail() {
		SecretKey wrongKey = Keys.hmacShaKeyFor(
				"another-secret-key-that-is-completely-different-32-bytes".getBytes(StandardCharsets.UTF_8)
		);
		String invalidToken = Jwts.builder()
				.subject("admin@ecole.ma")
				.claim("role", "ROLE_ADMIN")
				.issuedAt(Date.from(Instant.now()))
				.expiration(Date.from(Instant.now().plusSeconds(3600)))
				.signWith(wrongKey)
				.compact();

		webTestClient.get()
				.uri("/gestion-enseignement/affectations")
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + invalidToken)
				.exchange()
				.expectStatus().isUnauthorized()
				.expectHeader().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON)
				.expectBody()
				.jsonPath("$.status").isEqualTo(401);
	}

	@Test
	void expiredTokenReturns401ProblemDetail() {
		String expiredToken = createJwt("ROLE_ADMIN", Instant.now().minusSeconds(60));

		webTestClient.get()
				.uri("/gestion-ecole/etudiants")
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + expiredToken)
				.exchange()
				.expectStatus().isUnauthorized()
				.expectHeader().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON)
				.expectBody()
				.jsonPath("$.status").isEqualTo(401);
	}

	@Test
	void guestRoleTokenReturns403ProblemDetailAcrossAllBusinessRoutes() {
		String guestToken = createJwt("ROLE_GUEST", Instant.now().plusSeconds(3600));

		for (String path : new String[] {
				"/gestion-ecole/etudiants",
				"/gestion-profs/profs",
				"/gestion-enseignement/affectations"
		}) {
			webTestClient.get()
					.uri(path)
					.header(HttpHeaders.AUTHORIZATION, "Bearer " + guestToken)
					.exchange()
					.expectStatus().isForbidden()
					.expectHeader().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON)
					.expectBody()
					.jsonPath("$.status").isEqualTo(403)
					.jsonPath("$.title").isNotEmpty()
					.jsonPath("$.detail").isNotEmpty();
		}
	}

	@Test
	void adminRoleTokenForwardsToProtectedBusinessRoutes() {
		String adminToken = createJwt("ROLE_ADMIN", Instant.now().plusSeconds(3600));

		webTestClient.get()
				.uri("/gestion-ecole/etudiants")
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
				.exchange()
				.expectStatus().isOk()
				.expectBody(String.class)
				.value(body -> assertThat(body).isEqualTo("/etudiants"));

		webTestClient.get()
				.uri("/gestion-profs/profs")
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
				.exchange()
				.expectStatus().isOk()
				.expectBody(String.class)
				.value(body -> assertThat(body).isEqualTo("/profs"));

		webTestClient.get()
				.uri("/gestion-enseignement/affectations")
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
				.exchange()
				.expectStatus().isOk()
				.expectBody(String.class)
				.value(body -> assertThat(body).isEqualTo("/affectations"));
	}

	@Test
	void authLoginRouteIsPublicAndOAuth2RoutesAreNotExposed() {
		webTestClient.post()
				.uri("/auth/login")
				.exchange()
				.expectStatus().isOk()
				.expectBody(String.class)
				.value(body -> assertThat(body).isEqualTo("/auth/login"));

		webTestClient.get()
				.uri("/auth/oauth2/authorization/google")
				.exchange()
				.expectStatus().isNotFound();

		webTestClient.get()
				.uri("/auth/login/oauth2/code/google")
				.exchange()
				.expectStatus().isNotFound();
	}

	@Test
	void optionsCorsPreflightBypassesJwtCheck() {
		webTestClient.options()
				.uri("/gestion-ecole/etudiants")
				.header("Origin", "http://localhost:5173")
				.header("Access-Control-Request-Method", "GET")
				.header("Access-Control-Request-Headers", "Authorization")
				.exchange()
				.expectStatus().isOk()
				.expectHeader().valueEquals("Access-Control-Allow-Origin", "http://localhost:5173");

		webTestClient.options()
				.uri("/gestion-profs/api/professeurs/by-ids")
				.header("Origin", "http://localhost:5173")
				.header("Access-Control-Request-Method", "POST")
				.header("Access-Control-Request-Headers", "Authorization,Content-Type")
				.exchange()
				.expectStatus().isOk()
				.expectHeader().valueEquals("Access-Control-Allow-Origin", "http://localhost:5173");

		webTestClient.options()
				.uri("/gestion-enseignement/api/enseignements/by-modules")
				.header("Origin", "http://localhost:5173")
				.header("Access-Control-Request-Method", "POST")
				.header("Access-Control-Request-Headers", "Authorization,Content-Type")
				.exchange()
				.expectStatus().isOk()
				.expectHeader().valueEquals("Access-Control-Allow-Origin", "http://localhost:5173");
	}

	@Test
	void adminRoleTokenForwardsNewBatchAndParcoursRoutesWithStripPrefix() {
		String adminToken = createJwt("ROLE_ADMIN", Instant.now().plusSeconds(3600));

		webTestClient.post()
				.uri("/gestion-profs/api/professeurs/by-ids")
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
				.contentType(MediaType.APPLICATION_JSON)
				.bodyValue("[1, 2]")
				.exchange()
				.expectStatus().isOk()
				.expectBody(String.class)
				.value(body -> assertThat(body).isEqualTo("/api/professeurs/by-ids"));

		webTestClient.post()
				.uri("/gestion-enseignement/api/enseignements/by-modules")
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
				.contentType(MediaType.APPLICATION_JSON)
				.bodyValue("[10, 20]")
				.exchange()
				.expectStatus().isOk()
				.expectBody(String.class)
				.value(body -> assertThat(body).isEqualTo("/api/enseignements/by-modules"));

		webTestClient.get()
				.uri("/gestion-enseignement/api/enseignements/professeur/1/parcours")
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
				.exchange()
				.expectStatus().isOk()
				.expectBody(String.class)
				.value(body -> assertThat(body).isEqualTo("/api/enseignements/professeur/1/parcours"));
	}

	@Test
	void newBatchAndParcoursRoutesEnforceJwtAndRoleAdmin() {
		String guestToken = createJwt("ROLE_GUEST", Instant.now().plusSeconds(3600));

		webTestClient.post()
				.uri("/gestion-profs/api/professeurs/by-ids")
				.exchange()
				.expectStatus().isUnauthorized()
				.expectHeader().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON)
				.expectBody()
				.jsonPath("$.status").isEqualTo(401);

		webTestClient.post()
				.uri("/gestion-enseignement/api/enseignements/by-modules")
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + guestToken)
				.exchange()
				.expectStatus().isForbidden()
				.expectHeader().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON)
				.expectBody()
				.jsonPath("$.status").isEqualTo(403);

		webTestClient.get()
				.uri("/gestion-enseignement/api/enseignements/professeur/1/parcours")
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + guestToken)
				.exchange()
				.expectStatus().isForbidden()
				.expectHeader().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON)
				.expectBody()
				.jsonPath("$.status").isEqualTo(403);
	}
}