package projet.isga.auth.services;

import java.util.Locale;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import projet.isga.auth.dtos.AuthResponse;
import projet.isga.auth.dtos.LoginRequest;
import projet.isga.auth.entities.AppUser;
import projet.isga.auth.repositories.AppUserRepository;

@Service
public class AuthService {

	private final AuthenticationManager authenticationManager;
	private final AppUserRepository appUserRepository;
	private final JwtService jwtService;

	public AuthService(
			AuthenticationManager authenticationManager,
			AppUserRepository appUserRepository,
			JwtService jwtService
	) {
		this.authenticationManager = authenticationManager;
		this.appUserRepository = appUserRepository;
		this.jwtService = jwtService;
	}

	public AuthResponse login(LoginRequest request) {
		String normalizedEmail = request.email().trim().toLowerCase(Locale.ROOT);
		authenticationManager.authenticate(
				UsernamePasswordAuthenticationToken.unauthenticated(normalizedEmail, request.password())
		);

		AppUser user = appUserRepository.findByEmail(normalizedEmail)
				.orElseThrow(() -> new UsernameNotFoundException("Identifiants invalides"));

		String token = jwtService.generateToken(user);
		return new AuthResponse(
				token,
				user.getEmail(),
				user.getFullName(),
				user.getRole().name()
		);
	}
}