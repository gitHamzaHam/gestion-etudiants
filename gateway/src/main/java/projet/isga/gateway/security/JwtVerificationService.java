package projet.isga.gateway.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import jakarta.annotation.PostConstruct;
import java.nio.charset.StandardCharsets;
import javax.crypto.SecretKey;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class JwtVerificationService {

	private final String secret;
	private SecretKey signingKey;

	public JwtVerificationService(@Value("${jwt.secret}") String secret) {
		this.secret = secret;
	}

	@PostConstruct
	void init() {
		byte[] keyBytes = secret.getBytes(StandardCharsets.UTF_8);
		if (keyBytes.length < 32) {
			throw new IllegalStateException("jwt.secret must be at least 32 bytes long");
		}
		this.signingKey = Keys.hmacShaKeyFor(keyBytes);
	}

	public Claims parseAndValidate(String token) {
		return Jwts.parser()
				.verifyWith(signingKey)
				.build()
				.parseSignedClaims(token)
				.getPayload();
	}
}