package projet.isga.auth.configs;

import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;
import projet.isga.auth.entities.AppUser;
import projet.isga.auth.entities.AuthProvider;
import projet.isga.auth.entities.Role;
import projet.isga.auth.repositories.AppUserRepository;

@Configuration
public class DataInitializer {

	@Bean
	CommandLineRunner initDefaultUsers(AppUserRepository appUserRepository, PasswordEncoder passwordEncoder) {
		return args -> {
			seedUserIfAbsent(
					appUserRepository,
					passwordEncoder,
					"admin@ecole.ma",
					"Administrateur \u00c9cole",
					"Admin123!",
					Role.ROLE_ADMIN
			);
			seedUserIfAbsent(
					appUserRepository,
					passwordEncoder,
					"invite@ecole.ma",
					"Compte Invit\u00e9",
					"Invite123!",
					Role.ROLE_GUEST
			);
		};
	}

	private void seedUserIfAbsent(
			AppUserRepository appUserRepository,
			PasswordEncoder passwordEncoder,
			String email,
			String fullName,
			String rawPassword,
			Role role
	) {
		if (!appUserRepository.existsByEmail(email)) {
			AppUser user = AppUser.builder()
					.email(email)
					.fullName(fullName)
					.password(passwordEncoder.encode(rawPassword))
					.provider(AuthProvider.LOCAL)
					.role(role)
					.build();
			appUserRepository.save(user);
		}
	}
}