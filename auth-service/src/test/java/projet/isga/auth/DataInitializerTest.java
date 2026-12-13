package projet.isga.auth;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import projet.isga.auth.entities.AppUser;
import projet.isga.auth.entities.AuthProvider;
import projet.isga.auth.entities.Role;
import projet.isga.auth.repositories.AppUserRepository;

@SpringBootTest
@ActiveProfiles("test")
class DataInitializerTest {

	@Autowired
	private AppUserRepository appUserRepository;

	@Autowired
	private PasswordEncoder passwordEncoder;

	@Autowired
	private CommandLineRunner initDefaultUsers;

	@Test
	void seedsDefaultAdminAndGuestUsersAndIsIdempotent() throws Exception {
		AppUser admin = appUserRepository.findByEmail("admin@ecole.ma").orElseThrow();
		assertThat(admin.getRole()).isEqualTo(Role.ROLE_ADMIN);
		assertThat(admin.getProvider()).isEqualTo(AuthProvider.LOCAL);
		assertThat(passwordEncoder.matches("Admin123!", admin.getPassword())).isTrue();

		AppUser guest = appUserRepository.findByEmail("invite@ecole.ma").orElseThrow();
		assertThat(guest.getRole()).isEqualTo(Role.ROLE_GUEST);
		assertThat(guest.getProvider()).isEqualTo(AuthProvider.LOCAL);
		assertThat(passwordEncoder.matches("Invite123!", guest.getPassword())).isTrue();

		long countBefore = appUserRepository.count();
		initDefaultUsers.run();
		assertThat(appUserRepository.count()).isEqualTo(countBefore);
	}
}