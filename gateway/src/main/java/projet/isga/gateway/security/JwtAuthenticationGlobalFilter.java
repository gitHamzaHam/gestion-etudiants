package projet.isga.gateway.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import java.net.URI;
import java.util.List;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.core.io.buffer.DataBuffer;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.server.reactive.ServerHttpResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;
import tools.jackson.databind.json.JsonMapper;

@Component
public class JwtAuthenticationGlobalFilter implements GlobalFilter, Ordered {

	private static final List<String> PROTECTED_PREFIXES = List.of(
			"/gestion-ecole",
			"/gestion-profs",
			"/gestion-enseignement"
	);
	private static final String BEARER_PREFIX = "Bearer ";

	private final JwtVerificationService jwtVerificationService;
	private final JsonMapper jsonMapper;

	public JwtAuthenticationGlobalFilter(
			JwtVerificationService jwtVerificationService,
			JsonMapper jsonMapper
	) {
		this.jwtVerificationService = jwtVerificationService;
		this.jsonMapper = jsonMapper;
	}

	@Override
	public int getOrder() {
		return Ordered.HIGHEST_PRECEDENCE + 10;
	}

	@Override
	public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
		if (HttpMethod.OPTIONS.equals(exchange.getRequest().getMethod())) {
			return chain.filter(exchange);
		}

		String path = exchange.getRequest().getURI().getPath();
		if (!isProtectedPath(path)) {
			return chain.filter(exchange);
		}

		String authHeader = exchange.getRequest().getHeaders().getFirst(HttpHeaders.AUTHORIZATION);
		if (authHeader == null || !authHeader.startsWith(BEARER_PREFIX)) {
			return writeProblemDetail(
					exchange,
					HttpStatus.UNAUTHORIZED,
					"Authentification requise",
					"Jeton Bearer manquant ou mal formé.",
					path
			);
		}

		String token = authHeader.substring(BEARER_PREFIX.length()).trim();
		if (token.isEmpty()) {
			return writeProblemDetail(
					exchange,
					HttpStatus.UNAUTHORIZED,
					"Authentification requise",
					"Jeton Bearer vide.",
					path
			);
		}

		Claims claims;
		try {
			claims = jwtVerificationService.parseAndValidate(token);
		} catch (JwtException | IllegalArgumentException ex) {
			return writeProblemDetail(
					exchange,
					HttpStatus.UNAUTHORIZED,
					"Jeton invalide",
					"Le jeton JWT est invalide ou expiré.",
					path
			);
		}

		String role = claims.get("role", String.class);
		if (!"ROLE_ADMIN".equals(role)) {
			return writeProblemDetail(
					exchange,
					HttpStatus.FORBIDDEN,
					"Accès refusé",
					"Privilèges ROLE_ADMIN requis pour accéder à cette ressource.",
					path
			);
		}

		return chain.filter(exchange);
	}

	private boolean isProtectedPath(String path) {
		if (path == null) {
			return false;
		}
		for (String prefix : PROTECTED_PREFIXES) {
			if (path.equals(prefix) || path.startsWith(prefix + "/")) {
				return true;
			}
		}
		return false;
	}

	private Mono<Void> writeProblemDetail(
			ServerWebExchange exchange,
			HttpStatus status,
			String title,
			String detail,
			String path
	) {
		ProblemDetail pd = ProblemDetail.forStatusAndDetail(status, detail);
		pd.setTitle(title);
		pd.setInstance(URI.create(path));

		ServerHttpResponse response = exchange.getResponse();
		response.setStatusCode(status);
		response.getHeaders().setContentType(MediaType.APPLICATION_PROBLEM_JSON);

		byte[] bytes = jsonMapper.writeValueAsBytes(pd);
		DataBuffer buffer = response.bufferFactory().wrap(bytes);
		return response.writeWith(Mono.just(buffer));
	}
}